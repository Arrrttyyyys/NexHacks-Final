import { useEffect, useState } from "react";
import { MarketSummary } from "@shared/polypilot-ui";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Market, StrategySelectionLeg } from "@/lib/types";
import OrderbookLadder from "@/components/OrderbookLadder";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface LegendAnalysisTabProps {
  market?: MarketSummary;
  strategyMarkets?: Market[];
  selectedLegs?: StrategySelectionLeg[];
  onSelectLeg?: (market: Market, outcome: "yes" | "no", shares: number) => void;
}

export function LegendAnalysisTab({
  market,
  strategyMarkets = [],
  selectedLegs = [],
  onSelectLeg,
}: LegendAnalysisTabProps) {
  const [shareInputs, setShareInputs] = useState<Record<string, string>>({});
  // Group strategy markets by event/ticker
  const marketsByEvent = new Map<string, { eventTitle: string; markets: Market[] }>();
  strategyMarkets.forEach((m) => {
    const eventId = m.eventId || "unknown";
    if (!marketsByEvent.has(eventId)) {
      // Try to extract event title from market title (usually before " - " or ":")
      const eventTitle = m.title.split(" - ")[0].split(":")[0].trim() || "Unknown Event";
      marketsByEvent.set(eventId, { eventTitle, markets: [] });
    }
    marketsByEvent.get(eventId)!.markets.push(m);
  });

  // Sort markets within each event by probability (descending)
  const topMarketsByEvent = Array.from(marketsByEvent.entries())
    .map(([eventId, { eventTitle, markets }]) => {
      const sorted = [...markets].sort((a, b) => b.probability - a.probability);
      return {
        eventId,
        eventTitle,
        topMarkets: sorted,
      };
    })
    .sort((a, b) => {
      // Sort events by highest probability market
      const aMax = a.topMarkets[0]?.probability || 0;
      const bMax = b.topMarkets[0]?.probability || 0;
      return bMax - aMax;
    });

  const formatFullUsd = (val?: number | string) => {
    if (val === undefined) return "$0";
    const num = typeof val === "string" ? parseFloat(val.replace(/[^0-9.]/g, "")) : val;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatStandardDate = (dateStr?: string | Date) => {
    if (!dateStr) return "TBD";
    const date = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
    if (isNaN(date.getTime())) return "TBD";
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  };

  if (strategyMarkets.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Add markets to your strategy to see analysis
      </div>
    );
  }

  useEffect(() => {
    setShareInputs((prev) => {
      const next = { ...prev };
      strategyMarkets.forEach((m) => {
        if (next[m.id] === undefined) {
          next[m.id] = String(getSharesForMarket(m.id));
        }
      });
      return next;
    });
  }, [strategyMarkets, selectedLegs]);

  const getSharesForMarket = (marketId: string) => {
    const matchingLeg = selectedLegs.find((leg) => leg.marketId === marketId);
    return matchingLeg?.shares ?? 100;
  };

  const isSelected = (marketId: string, outcome: "yes" | "no") =>
    selectedLegs.some((leg) => leg.marketId === marketId && leg.outcome === outcome);

  return (
    <ScrollArea className="h-full w-full">
      <div className="p-4 space-y-6 pb-20">
        {/* Markets grouped by Event/Ticker */}
        {topMarketsByEvent.map(({ eventId, eventTitle, topMarkets }) => (
          <div key={eventId} className="space-y-4">
            {/* Event Header */}
            <div className="border-b border-border pb-2">
              <h3 className="text-base font-semibold text-foreground">{eventTitle}</h3>
            </div>

            {/* Market Cards */}
            {topMarkets.map((m) => (
              <Card key={m.id} className="p-4 bg-card border-border relative overflow-hidden">
                {/* Resolved Overlay / Badge */}
                {m.closed && (
                  <div className="absolute top-0 right-0 z-20">
                    <div className="bg-muted text-muted-foreground px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded-bl-lg border-l border-b border-border">
                      Resolved
                    </div>
                  </div>
                )}

                {/* Market Title */}
                <h4 className="text-sm font-semibold text-foreground mb-3 pr-16">{m.title}</h4>

                {/* YES/NO Buttons and Probability - Always at top */}
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <Button
                    variant="outline"
                    disabled={m.closed}
                    className={cn(
                      "bg-green-50 hover:bg-green-100 border-green-200 text-green-900 disabled:opacity-50",
                      isSelected(m.id, "yes") && "ring-2 ring-green-400 border-green-400",
                    )}
                    onClick={() => {
                      const raw = shareInputs[m.id];
                      const parsed = raw ? Number(raw) : getSharesForMarket(m.id);
                      const shares = Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
                      onSelectLeg?.(m, "yes", shares);
                    }}
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-medium">YES</span>
                      <span className="text-sm font-bold">${m.yesPrice.toFixed(2)}</span>
                    </div>
                  </Button>
                  <div className="bg-secondary/30 rounded-lg p-2 flex flex-col items-center justify-center">
                    <span className="text-xs text-muted-foreground">Probability</span>
                    <span className="text-lg font-bold text-foreground">{m.probability}%</span>
                  </div>
                  <Button
                    variant="outline"
                    disabled={m.closed}
                    className={cn(
                      "bg-red-50 hover:bg-red-100 border-red-200 text-red-900 disabled:opacity-50",
                      isSelected(m.id, "no") && "ring-2 ring-red-400 border-red-400",
                    )}
                    onClick={() => {
                      const raw = shareInputs[m.id];
                      const parsed = raw ? Number(raw) : getSharesForMarket(m.id);
                      const shares = Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
                      onSelectLeg?.(m, "no", shares);
                    }}
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-xs font-medium">NO</span>
                      <span className="text-sm font-bold">${m.noPrice.toFixed(2)}</span>
                    </div>
                  </Button>
                </div>

                {/* Shares Input */}
                <div className="mb-4 flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground font-medium">Shares</span>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    className="h-8 w-28 text-xs"
                    value={shareInputs[m.id] ?? String(getSharesForMarket(m.id))}
                    onChange={(e) =>
                      setShareInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    onBlur={(e) => {
                      const value = Number(e.target.value);
                      const shares = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
                      const existing = selectedLegs.find((leg) => leg.marketId === m.id);
                      if (existing) {
                        onSelectLeg?.(m, existing.outcome, shares);
                      }
                    }}
                  />
                </div>

                {/* Market Stats */}
                <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
                  <div className="bg-secondary/30 rounded-lg p-2">
                    <div className="text-muted-foreground font-bold uppercase tracking-tight mb-0.5">Volume</div>
                    <div className="font-bold text-foreground">{formatFullUsd(m.volume)}</div>
                  </div>
                  <div className="bg-secondary/30 rounded-lg p-2">
                    <div className="text-muted-foreground font-bold uppercase tracking-tight mb-0.5">Resolution</div>
                    <div className="font-bold text-foreground">
                      {formatStandardDate(m.resolution)}
                    </div>
                  </div>
                </div>


                {/* Orderbook */}
                <div>
                  <h5 className="text-xs font-semibold text-foreground mb-2">
                    Orderbook & Slippage
                  </h5>
                  <OrderbookLadder
                    market={m}
                    tradeSize={100}
                    tradeSide="buy"
                  />
                </div>
              </Card>
            ))}
          </div>
        ))}

      </div>
    </ScrollArea>
  );
}
