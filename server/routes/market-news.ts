import { RequestHandler } from "express";

type NewsArticle = {
  id: string;
  title: string;
  url: string;
  source?: string;
  publishedAt?: string;
};

type NewsResponse = {
  articlesByQuery: Record<string, NewsArticle[]>;
  message?: string;
};

const normalizeUrl = (url: string) => url.trim();

const uniqueByUrl = (articles: NewsArticle[]) => {
  const seen = new Set<string>();
  return articles.filter((article) => {
    const key = normalizeUrl(article.url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

function buildGdeltQuery(query: string) {
  return query
    // Normalize unicode dashes to spaces (GDELT rejects some unicode chars)
    .replace(/[\u2010-\u2015\u2212]/g, " ")
    .replace(/[?:"'()]/g, "")
    .replace(/\bwill\b/gi, "")
    .replace(/\bthe\b/gi, "")
    .replace(/\bwin\b/gi, "")
    .replace(/\bbet\b/gi, "")
    .replace(/\d{4}/g, "")
    // Remove remaining non-word symbols except spaces
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchGdeltNews(query: string, limit: number): Promise<NewsArticle[]> {
  try {
    const cleanedQuery = buildGdeltQuery(query);
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(
      cleanedQuery || query,
    )}&mode=ArtList&maxrecords=${limit}&format=json`;

    const response = await fetch(url);
    if (!response.ok) {
      console.warn("[market-news] GDELT error", response.status, response.statusText);
      return [];
    }

    const rawText = await response.text();
    let data: any;
    try {
      data = JSON.parse(rawText);
    } catch (error) {
      console.warn("[market-news] GDELT returned non-JSON", {
        query,
        cleanedQuery: cleanedQuery || query,
        preview: rawText.slice(0, 200),
      });
      return [];
    }
    const articles = Array.isArray(data?.articles) ? data.articles : [];
    console.log("[market-news] GDELT articles", {
      query,
      cleanedQuery: cleanedQuery || query,
      count: articles.length,
      status: data?.status,
      info: data?.info,
    });

    if (articles.length === 0 && cleanedQuery && cleanedQuery !== query) {
      console.log("[market-news] GDELT returned 0 results, using raw query");
      return fetchGdeltNews(query, limit);
    }

    return articles
      .map((item: any, idx: number) => ({
        id: `gdelt-${idx}-${Date.now()}`,
        title: item.title || "Untitled",
        url: item.url,
        source: item.sourceCommonName || item.sourceCountry,
        publishedAt: item.seendate,
      }))
      .filter((item: NewsArticle) => Boolean(item.url));
  } catch (error) {
    console.warn(
      "[market-news] GDELT fetch failed",
      error instanceof Error ? error.message : String(error),
    );
    return [];
  }
}

export const handleMarketNews: RequestHandler = async (req, res) => {
  try {
    const { queries, limit = 10 } = req.body || {};
    const normalizedQueries = Array.isArray(queries)
      ? queries.filter((query) => typeof query === "string" && query.trim().length > 0)
      : [];
    if (normalizedQueries.length === 0) {
      return res.status(400).json({ error: "queries must be a non-empty array" });
    }

    const response: NewsResponse & { queries?: string[]; articles?: NewsArticle[] } = {
      articlesByQuery: {},
      queries: normalizedQueries,
    };

    await Promise.all(
      normalizedQueries.map(async (query: string) => {
        try {
          const gdeltArticles = await fetchGdeltNews(query, limit);
          const combined = uniqueByUrl(gdeltArticles).slice(0, limit);
          response.articlesByQuery[query] = combined;
          console.log("[market-news] Combined articles", {
            query,
            gdelt: gdeltArticles.length,
            combined: combined.length,
          });
        } catch (error) {
          console.warn(
            "[market-news] Failed to process query",
            query,
            error instanceof Error ? error.message : String(error),
          );
          response.articlesByQuery[query] = [];
        }
      }),
    );

    if (normalizedQueries.length === 1) {
      response.articles = response.articlesByQuery[normalizedQueries[0]] || [];
    }

    return res.json(response);
  } catch (error) {
    return res.status(500).json({
      error: "Failed to fetch market news",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

