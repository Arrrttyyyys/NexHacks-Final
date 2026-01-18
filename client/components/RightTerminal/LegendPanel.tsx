import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MarketSummary } from "@shared/polypilot-ui";
import { LegendAnalysisTab } from "./LegendAnalysisTab";
import { LegendStrategyTab } from "./LegendStrategyTab";
import { LegendNewsTab } from "./LegendNewsTab";
import { LegendAiAnalysisTab } from "./LegendAiAnalysisTab";
import { Market, StrategySelectionLeg } from "@/lib/types";

interface LegendPanelProps {
  selectedMarket?: MarketSummary;
  fullMarket?: Market;
  strategyMarkets?: Market[];
  defaultTab?: string;
  onClose?: () => void;
  onTabChange?: (tab: string) => void;
}

export function LegendPanel({
  selectedMarket,
  fullMarket,
  strategyMarkets = [],
  defaultTab = "market",
  onClose,
  onTabChange,
}: LegendPanelProps) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [strategyLegs, setStrategyLegs] = useState<StrategySelectionLeg[]>([]);
  const [newsCache, setNewsCache] = useState<Record<string, any[]>>({});
  const [newsCompressionCache, setNewsCompressionCache] = useState<
    Record<string, { metrics: { tokensBefore: number; tokensAfter: number; saved: number }; articles: any[] }>
  >({});
  const [noArticlesByMarket, setNoArticlesByMarket] = useState<Record<string, boolean>>({});
  const [aiAnalysis, setAiAnalysis] = useState<any | null>(null);
  const [isGeneratingAnalysis, setIsGeneratingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisRetryAt, setAnalysisRetryAt] = useState<number | null>(null);

  const toMarketSummary = (market: Market): MarketSummary => {
    const volume = parseFloat(String(market.volume).replace(/[^0-9.]/g, "")) || 0;
    const endDate = market.resolution ? new Date(market.resolution) : undefined;
    return {
      marketId: market.id,
      title: market.title,
      yesPrice: market.yesPrice,
      noPrice: market.noPrice,
      volume,
      endDate,
      eventId: market.eventId,
      closed: market.closed,
    };
  };

  const activeStrategyMarket =
    strategyMarkets.length > 0
      ? strategyMarkets[strategyMarkets.length - 1]
      : undefined;
  const displayMarket = activeStrategyMarket
    ? toMarketSummary(activeStrategyMarket)
    : selectedMarket;
  const displayFullMarket = activeStrategyMarket || fullMarket;

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  const upsertStrategyLeg = (
    market: Market,
    outcome: "yes" | "no",
    shares: number,
  ) => {
    const normalizedShares = Math.max(0, Math.floor(shares));
    const entryPrice = outcome === "yes" ? market.yesPrice : market.noPrice;
    const id = `${market.id}-${outcome}`;

    setStrategyLegs((prev) => {
      if (normalizedShares === 0) {
        return prev.filter((leg) => leg.id !== id);
      }

      const existing = prev.find((leg) => leg.id === id);
      const nextLeg: StrategySelectionLeg = {
        id,
        marketId: market.id,
        marketTitle: market.title,
        outcome,
        side: "BUY",
        shares: normalizedShares,
        entryPrice: entryPrice || 0,
      };

      if (!existing) {
        return [...prev, nextLeg];
      }

      return prev.map((leg) => (leg.id === id ? nextLeg : leg));
    });
  };

  const removeStrategyLeg = (legId: string) => {
    setStrategyLegs((prev) => prev.filter((leg) => leg.id !== legId));
  };

  const buildCompressedArticlesByQuery = () => {
    const uniqueMarkets = new Map(
      strategyLegs.map((leg) => [leg.marketId, leg.marketTitle]),
    );

    const articlesByQuery: Record<string, Array<{ title: string; compressedContent: string }>> =
      {};

    uniqueMarkets.forEach((title, marketId) => {
      const cached = newsCompressionCache[marketId]?.articles || [];
      const compressedArticles = cached
        .map((article) => ({
          title: article.title,
          compressedContent:
            article.compressedContent || article.fullContent || article.title,
        }))
        .filter((article) => Boolean(article.compressedContent));

      if (compressedArticles.length > 0) {
        articlesByQuery[title] = compressedArticles;
        return;
      }

      if (noArticlesByMarket[marketId]) {
        articlesByQuery[title] = [];
      }
    });

    return articlesByQuery;
  };

  const hasAllCompression = () => {
    if (strategyLegs.length === 0) return false;
    const uniqueMarkets = new Map(
      strategyLegs.map((leg) => [leg.marketId, leg.marketTitle]),
    );
    let hasAnyArticles = false;
    for (const marketId of uniqueMarkets.keys()) {
      const hasCompressed = Boolean(newsCompressionCache[marketId]?.articles?.length);
      if (hasCompressed) {
        hasAnyArticles = true;
        continue;
      }
      if (!noArticlesByMarket[marketId]) {
        return false;
      }
    }
    return hasAnyArticles;
  };

  const handleGenerateAnalysis = async () => {
    if (strategyLegs.length === 0) return;
    const articlesByQuery = buildCompressedArticlesByQuery();
    if (Object.keys(articlesByQuery).length === 0) return;

    setIsGeneratingAnalysis(true);
    setAnalysisError(null);
    try {
      console.log("[AI Analysis] Generating analysis", {
        legs: strategyLegs.length,
        markets: Object.keys(articlesByQuery).length,
      });
      const response = await fetch("/api/generate-ai-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legs: strategyLegs,
          articlesByQuery,
          markets: strategyMarkets,
        }),
      });

      const rawText = await response.text();
      console.log("[AI Analysis] Response status", response.status);
      console.log("[AI Analysis] Raw response", rawText.slice(0, 300));

      if (!response.ok) {
        console.warn("[AI Analysis] Request failed", response.status, rawText);
        try {
          const parsed = JSON.parse(rawText);
          if (parsed?.retryAfterSeconds) {
            setAnalysisRetryAt(Date.now() + parsed.retryAfterSeconds * 1000);
          }
          setAnalysisError(parsed?.error || "AI analysis failed.");
        } catch {
          setAnalysisError("AI analysis failed.");
        }
        return;
      }

      const data = JSON.parse(rawText);
      setAiAnalysis(data);
      setActiveTab("ai-analysis");
    } finally {
      setIsGeneratingAnalysis(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-card">
      {/* Header */}
      <div className="p-4 border-b border-border flex-shrink-0 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-sm text-foreground">
            {strategyMarkets.length > 0 ? "Strategy Analysis" : selectedMarket ? "Market Analysis" : "Terminal"}
          </h3>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-xs px-3 py-1 rounded-lg bg-secondary/40 hover:bg-secondary/60 text-foreground"
          >
            Close
          </button>
        )}
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="flex-1 flex flex-col"
      >
        <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto">
          <TabsTrigger
            value="market"
            className="rounded-none text-xs border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          >
            Market
          </TabsTrigger>
          <TabsTrigger
            value="strategy"
            className="rounded-none text-xs border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          >
            Strategy
          </TabsTrigger>
          <TabsTrigger
            value="news"
            className="rounded-none text-xs border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          >
            News
          </TabsTrigger>
          <button
            className="text-xs px-3 py-2 border-b-2 border-transparent hover:text-foreground disabled:opacity-50"
            onClick={handleGenerateAnalysis}
            disabled={
              isGeneratingAnalysis ||
              !hasAllCompression() ||
              (analysisRetryAt !== null && Date.now() < analysisRetryAt)
            }
          >
            {isGeneratingAnalysis ? "Generating..." : "Generate AI Analysis"}
          </button>
          <TabsTrigger
            value="ai-analysis"
            className="rounded-none text-xs border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          >
            Ai Analysis
          </TabsTrigger>
        </TabsList>

        {/* Tab Contents */}
        <div className="flex-1 overflow-hidden h-full">
          <TabsContent value="market" className="mt-0 h-[calc(100vh-8rem)]">
            <LegendAnalysisTab
              market={displayMarket}
              strategyMarkets={strategyMarkets}
              selectedLegs={strategyLegs}
              onSelectLeg={upsertStrategyLeg}
            />
          </TabsContent>
          <TabsContent value="strategy" className="mt-0 h-[calc(100vh-8rem)]">
            <ScrollArea className="h-full">
              <div className="p-4">
                <LegendStrategyTab legs={strategyLegs} onRemoveLeg={removeStrategyLeg} />
              </div>
            </ScrollArea>
          </TabsContent>
          <TabsContent value="news" className="mt-0 h-[calc(100vh-8rem)]">
            <ScrollArea className="h-full">
              <div className="p-4">
                <LegendNewsTab
                  legs={strategyLegs}
                  cachedArticles={newsCache}
                  onCacheUpdate={setNewsCache}
                  cachedCompression={newsCompressionCache}
                  onCompressionCacheUpdate={setNewsCompressionCache}
                  onNoArticlesUpdate={setNoArticlesByMarket}
                />
              </div>
            </ScrollArea>
          </TabsContent>
          <TabsContent value="ai-analysis" className="mt-0 h-[calc(100vh-8rem)]">
            <ScrollArea className="h-full">
              <div className="p-4">
                {analysisError && (
                  <div className="mb-3 text-xs text-red-600">
                    {analysisError}
                    {analysisRetryAt && (
                      <span className="ml-1 text-muted-foreground">
                        Retry in {Math.max(0, Math.ceil((analysisRetryAt - Date.now()) / 1000))}s
                      </span>
                    )}
                  </div>
                )}
                <LegendAiAnalysisTab analysis={aiAnalysis} />
              </div>
            </ScrollArea>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
