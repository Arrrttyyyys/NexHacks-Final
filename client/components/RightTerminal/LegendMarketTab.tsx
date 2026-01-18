import { MarketSummary } from "@shared/polypilot-ui";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import OrderbookLadder from "@/components/OrderbookLadder";
import { Market } from "@/lib/types";

interface LegendMarketTabProps {
  market?: MarketSummary;
  fullMarket?: Market;
}

export function LegendMarketTab({ market, fullMarket }: LegendMarketTabProps) {
  if (!market) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Select a market to view details
      </div>
    );
  }

  const yesPercentage = market.yesPrice ? Math.round(market.yesPrice * 100) : 0;
  const noPercentage = market.noPrice ? Math.round(market.noPrice * 100) : 0;

  // Convert MarketSummary to Market if we have fullMarket, otherwise create a minimal one
  const marketForComponents: Market | null = fullMarket || (market ? {
    id: market.marketId,
    eventId: "",
    title: market.title,
    yesPrice: market.yesPrice || 0,
    noPrice: market.noPrice || 0,
    volume: market.volume ? `$${market.volume.toFixed(0)}K` : "0",
    resolution: market.endDate?.toISOString() || "",
    probability: yesPercentage,
  } : null);

  const formatFullUsd = (val?: number | string) => {
    if (val === undefined) return "$0";
    const num = typeof val === "string" ? parseFloat(val.replace(/[^0-9.]/g, "")) : val;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatStandardDate = (date?: Date) => {
    if (!date) return "TBD";
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  };

  return (
    <div className="space-y-4">

      {/* Orderbook Ladder */}
      {marketForComponents && (
        <OrderbookLadder
          market={marketForComponents}
          tradeSize={100}
          tradeSide="buy"
        />
      )}

      {/* Market Stats Table */}
      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3 font-bold uppercase tracking-tight">
          Market Stats
        </h4>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground font-medium">Volume</span>
            <span className="font-bold text-foreground">
              {formatFullUsd(market.volume)}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground font-medium">Liquidity</span>
            <span className="font-bold text-foreground">
              {formatFullUsd(market.liquidity)}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground font-medium">Traders</span>
            <span className="font-bold text-foreground">1,240+</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground font-medium">Resolution</span>
            <span className="font-bold text-foreground">
              {formatStandardDate(market.endDate)}
            </span>
          </div>
        </div>
      </Card>

      {/* News Preview */}
      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Latest News
        </h4>
        <div className="space-y-2 text-xs">
          <div className="p-2 bg-white border border-border rounded">
            <p className="font-medium text-foreground">
              Breaking: Major Development
            </p>
            <p className="text-muted-foreground">2 hours ago</p>
          </div>
          <div className="p-2 bg-white border border-border rounded">
            <p className="font-medium text-foreground">Market Update</p>
            <p className="text-muted-foreground">5 hours ago</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
