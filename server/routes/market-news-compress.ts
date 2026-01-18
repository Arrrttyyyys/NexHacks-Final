import { RequestHandler } from "express";
import * as cheerio from "cheerio";

const TOKEN_COMPANY_API_URL =
  process.env.TOKEN_COMPANY_API_URL || "https://api.thetokencompany.com/v1";
const TOKEN_COMPANY_API_KEY = process.env.TOKEN_COMPANY_API_KEY;

type NewsArticleInput = {
  id: string;
  title: string;
  url: string;
  source?: string;
  publishedAt?: string;
};

type CompressedArticle = NewsArticleInput & {
  fullContent?: string;
  compressedContent: string;
};

type CompressionMetrics = {
  tokensBefore: number;
  tokensAfter: number;
  saved: number;
  // Effectiveness metrics
  compressionRatio: number; // tokensAfter / tokensBefore
  effectiveness: "Excellent" | "Good" | "Moderate" | "Low";
  // Cost benefits (estimated based on typical LLM pricing)
  costSavingsPercent: number;
  estimatedCostBefore: number; // in USD (using $0.01 per 1K input tokens)
  estimatedCostAfter: number; // in USD
  costSavingsUSD: number;
  // Context window benefits
  contextWindowBefore: number; // How many articles fit in 128K context
  contextWindowAfter: number; // How many compressed articles fit
  contextCapacityIncrease: number; // Percentage increase in capacity
  // Performance/Latency estimates (fewer tokens = faster processing)
  estimatedLatencyReduction: number; // Percentage reduction
  throughputIncrease: number; // Percentage increase in articles processed per time unit
};

async function fetchArticleContent(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return "";
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    $("script, style, nav, header, footer, aside, .ad, .advertisement, .sidebar").remove();

    const articleSelectors = [
      "article",
      '[role="article"]',
      ".article-content",
      ".article-body",
      ".post-content",
      ".entry-content",
      ".content",
      "main",
      ".story-body",
      ".article-text",
    ];

    let articleText = "";

    for (const selector of articleSelectors) {
      const $article = $(selector).first();
      if ($article.length > 0) {
        articleText = $article.text();
        if (articleText.length > 500) {
          break;
        }
      }
    }

    if (articleText.length < 500) {
      const paragraphs = $("p")
        .map((_, el) => $(el).text())
        .get()
        .filter((text) => text.trim().length > 50)
        .join("\n\n");

      if (paragraphs.length > articleText.length) {
        articleText = paragraphs;
      }
    }

    return articleText
      .replace(/\s+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .substring(0, 50000);
  } catch {
    return "";
  }
}

async function compressText(text: string, aggressiveness = 0.7) {
  if (!TOKEN_COMPANY_API_KEY) {
    throw new Error("Token Company API key not configured");
  }

  const response = await fetch(`${TOKEN_COMPANY_API_URL}/compress`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN_COMPANY_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "bear-1",
      input: text,
      text,
      compression_settings: {
        aggressiveness: Math.max(0.3, Math.min(0.95, aggressiveness)),
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token Company API error: ${response.status} ${error}`);
  }

  const data = await response.json();
  const tokensBefore = data.original_input_tokens || 0;
  const tokensAfter = data.output_tokens || 0;
  const compressionTime = data.compression_time || 0;
  const saved =
    tokensBefore > 0
      ? Math.round(((tokensBefore - tokensAfter) / tokensBefore) * 100)
      : 0;

  return {
    compressed: data.output || data.compressed_text || data.compressed,
    tokensBefore,
    tokensAfter,
    saved,
    compressionTime,
  };
}

export const handleMarketNewsCompress: RequestHandler = async (req, res) => {
  try {
    const { articlesByQuery, aggressiveness = 0.7 } = req.body || {};

    if (!TOKEN_COMPANY_API_KEY) {
      return res.status(500).json({
        error: "Token Company API key not configured",
      });
    }

    if (!articlesByQuery || typeof articlesByQuery !== "object") {
      return res.status(400).json({
        error: "articlesByQuery is required",
      });
    }

    const metricsByQuery: Record<string, CompressionMetrics> = {};
    const compressedByQuery: Record<string, CompressedArticle[]> = {};

    await Promise.all(
      Object.entries(articlesByQuery).map(async ([query, articles]) => {
        const typedArticles = (Array.isArray(articles) ? articles : []) as NewsArticleInput[];

        const articlesWithContent = await Promise.all(
          typedArticles.map(async (article) => {
            const fullContent = await fetchArticleContent(article.url);
            return {
              ...article,
              fullContent: fullContent || article.title,
            };
          }),
        );

        const combinedText = articlesWithContent
          .map((a) => `Title: ${a.title}\n${a.fullContent}`)
          .join("\n\n---\n\n");

        const combinedCompression = await compressText(combinedText, aggressiveness);
        const tokensBefore = combinedCompression.tokensBefore;
        const tokensAfter = combinedCompression.tokensAfter;
        const saved = combinedCompression.saved;
        
        // Calculate compression ratio and effectiveness
        const compressionRatio = tokensBefore > 0 ? tokensAfter / tokensBefore : 1;
        let effectiveness: "Excellent" | "Good" | "Moderate" | "Low";
        if (saved >= 70) effectiveness = "Excellent";
        else if (saved >= 50) effectiveness = "Good";
        else if (saved >= 30) effectiveness = "Moderate";
        else effectiveness = "Low";

        // Cost benefits (Gemini 2.5 Flash pricing: $1.25 per million tokens = $0.00125 per 1K tokens)
        const costPer1KTokens = 0.00125;
        const estimatedCostBefore = (tokensBefore / 1000) * costPer1KTokens;
        const estimatedCostAfter = (tokensAfter / 1000) * costPer1KTokens;
        const costSavingsUSD = estimatedCostBefore - estimatedCostAfter;
        const costSavingsPercent = tokensBefore > 0 
          ? Math.round(((estimatedCostBefore - estimatedCostAfter) / estimatedCostBefore) * 100)
          : 0;

        // Context window benefits (assuming 128K token context window)
        const contextWindowSize = 128000;
        const avgTokensPerArticle = typedArticles.length > 0 ? tokensBefore / typedArticles.length : 0;
        const avgCompressedTokensPerArticle = typedArticles.length > 0 ? tokensAfter / typedArticles.length : 0;
        const contextWindowBefore = avgTokensPerArticle > 0 
          ? Math.floor(contextWindowSize / avgTokensPerArticle)
          : 0;
        const contextWindowAfter = avgCompressedTokensPerArticle > 0
          ? Math.floor(contextWindowSize / avgCompressedTokensPerArticle)
          : 0;
        const contextCapacityIncrease = contextWindowBefore > 0
          ? Math.round(((contextWindowAfter - contextWindowBefore) / contextWindowBefore) * 100)
          : 0;

        // Performance/Latency estimates (linear relationship with token count for simplicity)
        // Fewer tokens = faster processing and lower latency
        const estimatedLatencyReduction = saved; // Same as percentage saved
        // Throughput increase: if we process X tokens in time T, we can process more articles with fewer tokens
        const throughputIncrease = tokensAfter > 0
          ? Math.round(((tokensBefore / tokensAfter) - 1) * 100)
          : 0;

        metricsByQuery[query] = {
          tokensBefore,
          tokensAfter,
          saved,
          compressionRatio: Math.round(compressionRatio * 100) / 100,
          effectiveness,
          costSavingsPercent,
          estimatedCostBefore: Math.round(estimatedCostBefore * 1000) / 1000,
          estimatedCostAfter: Math.round(estimatedCostAfter * 1000) / 1000,
          costSavingsUSD: Math.round(costSavingsUSD * 1000) / 1000,
          contextWindowBefore,
          contextWindowAfter,
          contextCapacityIncrease,
          estimatedLatencyReduction,
          throughputIncrease,
        };

        const compressedArticles = await Promise.all(
          articlesWithContent.map(async (article) => {
            try {
              const result = await compressText(
                `Title: ${article.title}\n${article.fullContent}`,
                aggressiveness,
              );
              return {
                ...article,
                compressedContent: result.compressed || article.fullContent,
              };
            } catch {
              return {
                ...article,
                compressedContent: article.fullContent || article.title,
              };
            }
          }),
        );

        compressedByQuery[query] = compressedArticles;
      }),
    );

    return res.json({
      metricsByQuery,
      articlesByQuery: compressedByQuery,
    });
  } catch (error) {
    return res.status(500).json({
      error: "Failed to compress market news",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

