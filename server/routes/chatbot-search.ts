import { RequestHandler } from "express";
import { mapEventsToMarkets, type PolymarketEvent } from "../../client/lib/api/polymarket";

const GAMMA_API_URL = "https://gamma-api.polymarket.com";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

type SearchEventResult = {
  eventId: string;
  eventTitle: string;
  score: number;
  topMarket: {
    id: string;
    title: string;
    probability: number;
    volume: string;
  } | null;
  markets: ReturnType<typeof mapEventsToMarkets>;
};

const toKeywordsFallback = (query: string) =>
  Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 2)
    )
  ).slice(0, 12);

async function expandKeywords(query: string): Promise<string[]> {
  if (!GEMINI_API_KEY) return toKeywordsFallback(query);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You expand search queries for prediction markets.
Return a JSON object: {"keywords":["term1","term2",...]}.
Include synonyms, related entities, leagues, teams, and event types.
Only include short phrases (1-3 words). Query: "${query}"`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            topK: 20,
            topP: 0.9,
            maxOutputTokens: 400,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) {
      return toKeywordsFallback(query);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) return toKeywordsFallback(query);

    const parsed = JSON.parse(content);
    if (!parsed?.keywords || !Array.isArray(parsed.keywords)) {
      return toKeywordsFallback(query);
    }

    const cleaned = parsed.keywords
      .map((k: string) => k.toLowerCase().trim())
      .filter(Boolean);
    return Array.from(new Set([...cleaned, ...toKeywordsFallback(query)])).slice(0, 16);
  } catch {
    return toKeywordsFallback(query);
  }
}

function scoreEvent(event: PolymarketEvent, keywords: string[]) {
  const title = (event.title ?? "").toLowerCase();
  const description = (event.description ?? "").toLowerCase();
  const slug = (event.slug ?? "").toLowerCase();
  const tags = (event.tags || [])
    .map((tag) => (typeof tag === "string" ? tag : (tag as any)?.label ?? (tag as any)?.slug))
    .filter(Boolean)
    .map((tag) => String(tag).toLowerCase());
  
  // Market questions
  const questions = (event.markets || [])
    .map((market) => (market.question ?? "").toLowerCase())
    .filter(Boolean);

  let score = 0;
  for (const keyword of keywords) {
    const kw = keyword.toLowerCase();
    
    // Higher weight for title and tags
    if (title.includes(kw)) score += 10;
    if (tags.some((tag) => tag.includes(kw))) score += 8;
    
    // Medium weight for questions and description
    if (questions.some((q) => q.includes(kw))) score += 5;
    if (description.includes(kw)) score += 3;
    
    // Lower weight for slug
    if (slug.includes(kw)) score += 2;
    
    // Exact match bonus
    if (title === kw) score += 20;
    if (tags.some((tag) => tag === kw)) score += 15;
  }

  // Activity bonus: Boost events with more markets or high volume
  if (event.markets && event.markets.length > 0) {
    score += Math.min(event.markets.length * 2, 10);
  }

  return score;
}

export const handleChatbotSearch: RequestHandler = async (req, res) => {
  try {
    const { query } = req.body;
    const queryStr = (query ?? "").trim();

    if (!queryStr) {
      return res.status(400).json({ error: "Query is required" });
    }

    const keywords = await expandKeywords(queryStr);

    const apiRes = await fetch(
      `${GAMMA_API_URL}/events?active=true&closed=false&limit=500`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    );

    if (!apiRes.ok) {
      const details = await apiRes.text();
      return res.status(apiRes.status).json({
        error: `Gamma API error: ${apiRes.status}`,
        details,
      });
    }

    const events = (await apiRes.json()) as PolymarketEvent[];
    const scored = events
      .map((event) => ({ event, score: scoreEvent(event, keywords) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);

    // Helper function to check if a market is resolved
    const isResolvedMarket = (market: ReturnType<typeof mapEventsToMarkets>[0]): boolean => {
      // Resolved markets have:
      // - closed flag set to true, OR
      // - 0% yes price, 100% no price (or very close), OR
      // - 0% yes price, 0% no price, and 50% probability (Polymarket API bug case where resolved markets show 0/0/50)
      const isClosed = market.closed === true;
      const isYesZeroNoOne = market.yesPrice === 0 && (market.noPrice >= 0.99 || market.noPrice === 1);
      // Polymarket bug: resolved markets sometimes show yesPrice=0, noPrice=0, probability=50
      const isPolymarketBugCase = 
        market.yesPrice === 0 && 
        (market.noPrice === 0 || market.noPrice === 0.5) && 
        market.probability === 50;
      
      return isClosed || isYesZeroNoOne || isPolymarketBugCase;
    };

    const results: SearchEventResult[] = scored
      .map(({ event, score }) => {
        const markets = mapEventsToMarkets([event]);
        // Filter out resolved markets
        const activeMarkets = markets.filter((m) => !isResolvedMarket(m));
        
        // Skip events with no active markets
        if (activeMarkets.length === 0) {
          return null;
        }

        // Sort markets within the ticker (event) by probability (descending)
        // This ensures the "bets" shown are the most likely ones
        const sortedByProb = [...activeMarkets].sort((a, b) => b.probability - a.probability);
        
        // Find the market with the highest volume to use for the overall ticker ranking
        const mostLiquidMarket = [...activeMarkets].sort((a, b) => {
          const volA = parseFloat(a.volume.replace(/[^0-9.]/g, "")) || 0;
          const volB = parseFloat(b.volume.replace(/[^0-9.]/g, "")) || 0;
          return volB - volA;
        })[0];

        const topMarket = sortedByProb[0];
        
        return {
          eventId: event.id,
          eventTitle: event.title,
          score,
          // We use the highest probability market as the 'topMarket' display
          topMarket: topMarket
            ? {
                id: topMarket.id,
                title: topMarket.title,
                probability: topMarket.probability,
                volume: topMarket.volume,
              }
            : null,
          // We store the volume of the most liquid market for sorting the tickers themselves
          maxVolume: mostLiquidMarket ? parseFloat(mostLiquidMarket.volume.replace(/[^0-9.]/g, "")) || 0 : 0,
          markets: sortedByProb, 
        };
      })
      .filter((result): result is (SearchEventResult & { maxVolume: number }) => result !== null);

    // Sort the tickers (events) themselves by volume (descending), then take top 10
    const topResults = results
      .sort((a, b) => {
        // Primary sort: by ticker volume
        if (b.maxVolume !== a.maxVolume) return b.maxVolume - a.maxVolume;
        // Secondary sort: by score (relevance)
        return b.score - a.score;
      })
      .slice(0, 10);

    return res.json({
      query: queryStr,
      keywords,
      results: topResults,
    });
  } catch (error) {
    return res.status(500).json({
      error: "Failed to search markets",
      details: error instanceof Error ? error.message : String(error),
    });
  }
};

