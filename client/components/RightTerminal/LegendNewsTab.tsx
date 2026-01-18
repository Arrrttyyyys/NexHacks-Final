import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { StrategySelectionLeg } from "@/lib/types";

interface NewsArticle {
  id: string;
  title: string;
  url: string;
  source?: string;
  publishedAt?: string;
  fullContent?: string;
  compressedContent?: string;
}

interface CompressionMetrics {
  tokensBefore: number;
  tokensAfter: number;
  saved: number;
  // Effectiveness metrics
  compressionRatio: number;
  effectiveness: "Excellent" | "Good" | "Moderate" | "Low";
  // Cost benefits
  costSavingsPercent: number;
  estimatedCostBefore: number;
  estimatedCostAfter: number;
  costSavingsUSD: number;
  // Context window benefits
  contextWindowBefore: number;
  contextWindowAfter: number;
  contextCapacityIncrease: number;
  // Performance/Latency
  estimatedLatencyReduction: number;
  throughputIncrease: number;
}

interface LegendNewsTabProps {
  legs: StrategySelectionLeg[];
  cachedArticles?: Record<string, NewsArticle[]>;
  onCacheUpdate?: (next: Record<string, NewsArticle[]>) => void;
  cachedCompression?: Record<string, { metrics: CompressionMetrics; articles: NewsArticle[] }>;
  onCompressionCacheUpdate?: (
    next: Record<string, { metrics: CompressionMetrics; articles: NewsArticle[] }>
  ) => void;
  onNoArticlesUpdate?: (next: Record<string, boolean>) => void;
}

export function LegendNewsTab({
  legs,
  cachedArticles = {},
  onCacheUpdate,
  cachedCompression = {},
  onCompressionCacheUpdate,
  onNoArticlesUpdate,
}: LegendNewsTabProps) {
  const [articlesByMarket, setArticlesByMarket] =
    useState<Record<string, NewsArticle[]>>(cachedArticles);
  const [fetchCompleted, setFetchCompleted] = useState<Record<string, boolean>>({});
  const [noArticlesByMarket, setNoArticlesByMarket] = useState<Record<string, boolean>>({});
  const [compressionByMarket, setCompressionByMarket] =
    useState<Record<string, { metrics: CompressionMetrics; articles: NewsArticle[] }>>(
      cachedCompression,
    );
  const [isLoading, setIsLoading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);

  const uniqueMarkets = useMemo(() => {
    const map = new Map<string, { marketId: string; title: string }>();
    legs.forEach((leg) => {
      if (!map.has(leg.marketId)) {
        map.set(leg.marketId, { marketId: leg.marketId, title: leg.marketTitle });
      }
    });
    return Array.from(map.values());
  }, [legs]);

  const normalizeKey = (value: string) =>
    value.toLowerCase().replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();

  const formatDateTime = (value?: string) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  };

  useEffect(() => {
    const fetchNews = async () => {
      const maxRetries = 3;
      if (uniqueMarkets.length === 0) {
        setArticlesByMarket({});
        setFetchCompleted({});
        setNoArticlesByMarket({});
        return;
      }

      console.log(
        "[News] fetching for markets",
        uniqueMarkets.map((market) => market.title),
      );

      const allCached = uniqueMarkets.every(
        (market) => (cachedArticles[market.marketId] || []).length > 0,
      );
      if (allCached) {
        setArticlesByMarket(cachedArticles);
        setFetchCompleted((prev) => {
          const updated = { ...prev };
          uniqueMarkets.forEach((market) => {
            updated[market.marketId] = true;
          });
          return updated;
        });
        return;
      }

      setIsLoading(true);
      try {
        let lastResult: Record<string, NewsArticle[]> = {};

        for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
          const response = await fetch("/api/market-news", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              queries: uniqueMarkets.map((m) => m.title),
              limit: 10,
            }),
          });

          if (!response.ok) {
            continue;
          }

          const data = await response.json();
          const next: Record<string, NewsArticle[]> = {};
          const normalizedResponse: Record<string, NewsArticle[]> = {};
          Object.entries(data?.articlesByQuery || {}).forEach(([key, value]) => {
            normalizedResponse[normalizeKey(key)] = value as NewsArticle[];
          });
          const singleArticles = Array.isArray(data?.articles) ? data.articles : undefined;
          const responseEntries = Object.values(
            data?.articlesByQuery || {},
          ) as NewsArticle[][];
          const fallbackArticles =
            responseEntries.length === 1 ? responseEntries[0] : singleArticles;

          uniqueMarkets.forEach((market) => {
            const exact = data?.articlesByQuery?.[market.title];
            if (Array.isArray(exact) && exact.length > 0) {
              next[market.marketId] = exact;
              return;
            }

            const normalized = normalizedResponse[normalizeKey(market.title)];
            if (Array.isArray(normalized) && normalized.length > 0) {
              next[market.marketId] = normalized;
              return;
            }

            if (Array.isArray(fallbackArticles) && fallbackArticles.length > 0) {
              next[market.marketId] = fallbackArticles;
              return;
            }

            next[market.marketId] = [];
          });

          lastResult = next;

          const remaining = uniqueMarkets.filter(
            (market) => (next[market.marketId] || []).length === 0,
          );
          if (remaining.length === 0) {
            break;
          }

          if (attempt < maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        }

        const noArticlesMap: Record<string, boolean> = {};
        uniqueMarkets.forEach((market) => {
          noArticlesMap[market.marketId] = (lastResult[market.marketId] || []).length === 0;
        });

        setArticlesByMarket(lastResult);
        setNoArticlesByMarket(noArticlesMap);
        onNoArticlesUpdate?.(noArticlesMap);
        console.log(
          "[News] mapped counts",
          Object.fromEntries(
            uniqueMarkets.map((market) => [market.marketId, (lastResult[market.marketId] || []).length]),
          ),
        );
        setFetchCompleted((prev) => {
          const updated = { ...prev };
          uniqueMarkets.forEach((market) => {
            updated[market.marketId] = true;
          });
          return updated;
        });
        onCacheUpdate?.(lastResult);
      } finally {
        setIsLoading(false);
      }
    };

    fetchNews();
  }, [uniqueMarkets, cachedArticles, onCacheUpdate]);

  useEffect(() => {
    const compressNews = async () => {
      if (uniqueMarkets.length === 0) {
        setCompressionByMarket({});
        return;
      }

      const missing = uniqueMarkets.filter(
        (market) =>
          !cachedCompression[market.marketId] && articlesByMarket[market.marketId]?.length,
      );

      if (missing.length === 0) {
        if (Object.keys(cachedCompression).length > 0) {
          setCompressionByMarket(cachedCompression);
        }
        return;
      }

      const requestPayload: Record<string, NewsArticle[]> = {};
      missing.forEach((market) => {
        requestPayload[market.title] = articlesByMarket[market.marketId];
      });

      setIsCompressing(true);
      try {
        const response = await fetch("/api/market-news-compress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            articlesByQuery: requestPayload,
            aggressiveness: 0.7,
          }),
        });

        if (!response.ok) {
          return;
        }

        const data = await response.json();
        const metricsByQuery = data?.metricsByQuery || {};
        const compressedArticlesByQuery = data?.articlesByQuery || {};

        const next: Record<string, { metrics: CompressionMetrics; articles: NewsArticle[] }> = {
          ...cachedCompression,
        };

        uniqueMarkets.forEach((market) => {
          const queryKey = market.title;
          if (compressedArticlesByQuery[queryKey]) {
            next[market.marketId] = {
              metrics: metricsByQuery[queryKey],
              articles: compressedArticlesByQuery[queryKey],
            };
          }
        });

        setCompressionByMarket(next);
        onCompressionCacheUpdate?.(next);
      } finally {
        setIsCompressing(false);
      }
    };

    compressNews();
  }, [uniqueMarkets, cachedCompression, articlesByMarket, onCompressionCacheUpdate]);

  if (uniqueMarkets.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Select YES/NO and shares in the Market tab to load news
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {uniqueMarkets.map((market) => {
        const articles = articlesByMarket[market.marketId] || [];
        const compression = compressionByMarket[market.marketId];
        return (
          <Card key={market.marketId} className="p-4 bg-card">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-semibold text-foreground">
                {market.title}
              </h4>
            </div>
            {compression?.metrics && (
              <div className="space-y-3 mb-3">
                {/* Basic Compression Stats */}
                <div className="grid grid-cols-3 gap-2 text-[10px]">
                  <div className="bg-secondary border border-border rounded p-2">
                    <div className="text-muted-foreground">Tokens Before</div>
                    <div className="font-mono font-semibold">
                      {compression.metrics.tokensBefore.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-secondary border border-border rounded p-2">
                    <div className="text-muted-foreground">Tokens After</div>
                    <div className="font-mono font-semibold">
                      {compression.metrics.tokensAfter.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-secondary border border-border rounded p-2">
                    <div className="text-muted-foreground">Saved</div>
                    <div className="font-mono font-semibold text-foreground">
                      {compression.metrics.saved}%
                    </div>
                  </div>
                </div>

                {/* Effectiveness Badge */}
                <div className="bg-secondary border border-border rounded p-2">
                  <div className="text-muted-foreground text-[10px] mb-1">Compression Effectiveness</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {compression.metrics.effectiveness}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      (Ratio: {compression.metrics.compressionRatio.toFixed(2)}x)
                    </span>
                  </div>
                </div>

                {/* Benefits Grid */}
                <div className="bg-secondary border border-border rounded p-2">
                  <div className="text-[10px] font-semibold text-foreground mb-2">Compression Benefits</div>
                  <div className="grid grid-cols-2 gap-2 text-[9px]">
                    {/* Cost Savings */}
                    <div className="bg-card border border-border rounded p-1.5">
                      <div className="text-muted-foreground mb-0.5">Cost Savings</div>
                      <div className="font-semibold text-foreground">
                        ${compression.metrics.costSavingsUSD.toFixed(4)}
                      </div>
                      <div className="text-muted-foreground">
                        ({compression.metrics.costSavingsPercent}% reduction)
                      </div>
                      <div className="text-[8px] text-muted-foreground mt-0.5">
                        ${compression.metrics.estimatedCostBefore.toFixed(4)} → ${compression.metrics.estimatedCostAfter.toFixed(4)}
                      </div>
                    </div>

                    {/* Context Window */}
                    <div className="bg-card border border-border rounded p-1.5">
                      <div className="text-muted-foreground mb-0.5">Context Capacity</div>
                      <div className="font-semibold text-foreground">
                        {compression.metrics.contextCapacityIncrease > 0 ? "+" : ""}{compression.metrics.contextCapacityIncrease}%
                      </div>
                      <div className="text-muted-foreground">
                        {compression.metrics.contextWindowBefore} → {compression.metrics.contextWindowAfter} articles
                      </div>
                      <div className="text-[8px] text-muted-foreground mt-0.5">
                        in 128K context window
                      </div>
                    </div>

                    {/* Latency */}
                    <div className="bg-card border border-border rounded p-1.5">
                      <div className="text-muted-foreground mb-0.5">Latency Reduction</div>
                      <div className="font-semibold text-foreground">
                        {compression.metrics.estimatedLatencyReduction}%
                      </div>
                      <div className="text-[8px] text-muted-foreground mt-0.5">
                        Faster processing with fewer tokens
                      </div>
                    </div>

                    {/* Throughput */}
                    <div className="bg-card border border-border rounded p-1.5">
                      <div className="text-muted-foreground mb-0.5">Throughput Increase</div>
                      <div className="font-semibold text-indigo-700">
                        +{compression.metrics.throughputIncrease}%
                      </div>
                      <div className="text-[8px] text-muted-foreground mt-0.5">
                        More articles processed per time unit
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {isLoading && articles.length === 0 ? (
              <div className="text-xs text-muted-foreground">Loading articles...</div>
            ) : isCompressing && articles.length > 0 && !compression ? (
              <div className="text-xs text-muted-foreground">
                Compressing articles...
              </div>
            ) : articles.length === 0 ? (
              <div className="text-xs text-muted-foreground">
                {noArticlesByMarket[market.marketId]
                  ? "No relevant articles found after 3 tries."
                  : "No articles found yet."}
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {articles.map((article) => (
                  <div
                    key={article.id}
                    className="p-2 bg-secondary border border-border rounded"
                  >
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-foreground hover:underline"
                    >
                      {article.title}
                    </a>
                    <div className="text-muted-foreground mt-1">
                      {[article.source, formatDateTime(article.publishedAt)]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

