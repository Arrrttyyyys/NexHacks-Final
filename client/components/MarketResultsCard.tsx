import { MarketSummary } from "@shared/polypilot-ui";
import { Card } from "@/components/ui/card";
import { MarketCard } from "./MarketCard";
import { Button } from "@/components/ui/button";
import { Market } from "@/lib/types";
import { ChevronDown, ChevronUp } from "lucide-react";
import React, { useMemo } from "react";
import { cn } from "@/lib/utils";

interface MarketResultsCardProps {
  query: string;
  markets: MarketSummary[];
  onSelectMarket?: (marketId: string) => void;
  onAddToStrategy?: (marketId: string, allResults?: any[]) => void;
  selectedMarketId?: string;
  onSelectMarketFull?: (market: Market) => void;
  fullMarkets?: Market[];
  fullResults?: any[];
  expandedEventId?: string | null;
  onToggleEventExpansion?: (eventId: string, allResults: any[]) => void;
  onRemoveFromStrategy?: (marketId: string) => void;
  strategyMarkets?: Market[];
  onShowAnalysis?: () => void;
}

export function MarketResultsCard({
  query,
  markets,
  onSelectMarket,
  onAddToStrategy,
  selectedMarketId,
  onSelectMarketFull,
  fullMarkets,
  fullResults,
  expandedEventId,
  onToggleEventExpansion,
  onRemoveFromStrategy,
  strategyMarkets = [],
  onShowAnalysis,
}: MarketResultsCardProps) {
  if (markets.length === 0) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-muted-foreground">
          No markets found for "{query}"
        </p>
      </Card>
    );
  }

// Group markets by event and calculate ticker volume
  const marketsByEvent = useMemo(() => {
    const grouped = new Map<string, { eventTitle: string; markets: MarketSummary[]; totalVolume: number; endDate?: Date }>();
    
    markets.forEach((market) => {
      const eventId = market.eventId || "unknown";
      if (!grouped.has(eventId)) {
        grouped.set(eventId, {
          eventTitle: market.eventTitle || "Unknown Event",
          markets: [],
          totalVolume: 0,
          endDate: market.endDate,
        });
      }
      const eventData = grouped.get(eventId)!;
      eventData.markets.push(market);
      eventData.totalVolume += market.volume || 0;
      // Use the earliest end date for the ticker
      if (market.endDate && (!eventData.endDate || market.endDate < eventData.endDate)) {
        eventData.endDate = market.endDate;
      }
    });
    
    return grouped;
  }, [markets]);

  const formatFullUsd = (val?: number | string) => {
    if (val === undefined || val === null) return "$0";
    // Handle both raw numbers and strings with symbols
    const num = typeof val === "number" ? val : parseFloat(String(val).replace(/[^\d.-]/g, ""));
    if (isNaN(num)) return "$0";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatStandardDate = (date?: Date | string) => {
    if (!date) return "TBD";
    const d = typeof date === "string" ? new Date(date) : date;
    if (isNaN(d.getTime())) return "TBD";
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(d);
  };

  const isInStrategy = (marketId: string) => strategyMarkets.some((m) => m.id === marketId);

  return (
    <div className="bg-[#1a2333] rounded-xl border border-white/10 p-6 space-y-6 text-white shadow-2xl min-h-[100px]">
      {/* Header */}
      <div className="border-b border-white/10 pb-4 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-lg text-white">Markets for "{query}"</h3>
          <p className="text-xs text-slate-400 mt-1">
            Found {marketsByEvent.size} matching cluster{marketsByEvent.size !== 1 ? "s" : ""}
          </p>
        </div>
        {strategyMarkets.length > 0 && (
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onShowAnalysis?.();
            }}
            className="text-xs bg-[#27ae60] hover:bg-[#2ecc71] text-white shadow-md animate-in fade-in zoom-in duration-300 border-none"
          >
            View Analysis ({strategyMarkets.length})
          </Button>
        )}
      </div>

      {/* Market List - Grouped by Event */}
      <div className="space-y-6">
        {Array.from(marketsByEvent.entries()).map(([eventId, { eventTitle, markets: eventMarkets, totalVolume, endDate }]) => {
          const isExpanded = expandedEventId === eventId;
          
          // Cap at top 5 markets for the dropdown/expansion
          const top5Markets = [...eventMarkets].sort((a, b) => (b.yesPrice || 0) - (a.yesPrice || 0)).slice(0, 5);
          
          // If only 1 bet, show it immediately? User said: "I dont want the top bet to be displayed itself if there are multiple bets inside a sticker"
          // So if multiple, show ticker header only. If single, show it.
          const showList = isExpanded || eventMarkets.length === 1;

          return (
            <div key={eventId} className="space-y-4">
              {/* Event Header / Ticker Selection */}
              <div 
                className="cursor-pointer group select-none"
                onClick={() => {
                  console.log(`[MarketResultsCard] Toggling expansion for ${eventId}`);
                  onToggleEventExpansion?.(eventId, fullResults || []);
                }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xl font-bold text-white group-hover:text-[#3498db] transition-colors leading-tight">
                    {eventTitle}
                  </h4>
                  <div className="flex items-center gap-2">
                    {eventMarkets.length > 1 && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold bg-white/5 px-3 py-1.5 rounded-full border border-white/10 text-slate-300">
                        <span>{isExpanded ? "Collapse" : `View ${eventMarkets.length} bets`}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-4 mt-2 text-sm font-medium text-slate-400">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-white">{formatFullUsd(totalVolume)}</span>
                    <span>Vol.</span>
                  </div>
                  <div className="flex items-center gap-1 border-l border-white/10 pl-4">
                    <span className="text-slate-500">Resolves</span>
                    <span className="font-medium text-slate-300">{formatStandardDate(endDate)}</span>
                  </div>
                </div>
              </div>

              {/* Markets for this event */}
              {showList && (
                <div className="grid grid-cols-1 gap-3 pt-2 animate-in slide-in-from-top-2 duration-300">
                  {top5Markets.map((market) => {
                    const handleClick = (e: React.MouseEvent) => {
                      e.stopPropagation();
                      onSelectMarket?.(market.marketId);
                      if (onSelectMarketFull && fullMarkets) {
                        const fullMarket = fullMarkets.find((m) => m.id === market.marketId);
                        if (fullMarket) {
                          onSelectMarketFull(fullMarket);
                        }
                      }
                    };

                    const inStrategy = isInStrategy(market.marketId);
                    const yesProb = Math.round((market.yesPrice || 0) * 100);
                    const noProb = Math.round((market.noPrice || 0) * 100);

                    // If not expanded and there are multiple markets, don't show the first one (user's request)
                    if (!isExpanded && eventMarkets.length > 1) return null;

                    return (
                      <div 
                        key={market.marketId} 
                        className={cn(
                          "relative bg-white/5 border border-white/10 rounded-lg p-4 transition-all hover:bg-white/10",
                          selectedMarketId === market.marketId && "ring-2 ring-[#3498db] border-transparent bg-white/10"
                        )}
                      >
                        <div className="flex flex-col md:flex-row md:flex-wrap items-start md:items-center justify-between gap-4 md:gap-6">
                          <div className="flex-1 min-w-0 cursor-pointer w-full" onClick={handleClick}>
                            <div className="text-base font-semibold text-white mb-1 break-words">
                              {market.title}
                            </div>
                            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                              <span>{formatFullUsd(market.volume)} VOL.</span>
                              {market.endDate && (
                                <span className="uppercase">{formatStandardDate(market.endDate)}</span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between md:justify-end gap-4 md:gap-8 w-full md:w-auto">
                            {/* Probability */}
                            <div className="text-right">
                              <div className="text-2xl font-black text-white leading-none">
                                {yesProb}%
                              </div>
                              <div className="text-[10px] uppercase font-bold text-slate-500 mt-1 tracking-wider text-center">Probability</div>
                            </div>

                            {/* Buy Buttons */}
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="bg-[#27ae60]/10 hover:bg-[#27ae60]/20 border-[#27ae60]/30 text-[#2ecc71] h-10 px-4 font-bold min-w-[100px]"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddToStrategy?.(market.marketId, fullResults);
                                }}
                              >
                                <div className="flex flex-col items-center">
                                  <span className="text-[10px] uppercase leading-none opacity-70 mb-0.5">Buy Yes</span>
                                  <span className="text-sm">{yesProb}¢</span>
                                </div>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="bg-[#e74c3c]/10 hover:bg-[#e74c3c]/20 border-[#e74c3c]/30 text-[#ff7675] h-10 px-4 font-bold min-w-[100px]"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddToStrategy?.(market.marketId, fullResults);
                                }}
                              >
                                <div className="flex flex-col items-center">
                                  <span className="text-[10px] uppercase leading-none opacity-70 mb-0.5">Buy No</span>
                                  <span className="text-sm">{noProb}¢</span>
                                </div>
                              </Button>
                              
                              {inStrategy && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-10 px-3 text-slate-400 hover:text-white hover:bg-white/5"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRemoveFromStrategy?.(market.marketId);
                                  }}
                                >
                                  Remove
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

