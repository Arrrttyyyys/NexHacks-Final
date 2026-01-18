import { TrendingUp } from "lucide-react";
import { MarketSummary } from "@shared/polypilot-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MarketCardProps {
  market: MarketSummary;
  onSelect?: (marketId: string) => void;
  isSelected?: boolean;
  variant?: "compact" | "expanded";
}

export function MarketCard({
  market,
  onSelect,
  isSelected,
  variant = "expanded",
}: MarketCardProps) {
  const yesPercentage = market.yesPrice ? Math.round(market.yesPrice * 100) : 0;
  const noPercentage = market.noPrice ? Math.round(market.noPrice * 100) : 0;

  const formatFullUsd = (val?: number) => {
    if (val === undefined) return "$0";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const formatStandardDate = (date?: Date) => {
    if (!date) return "TBD";
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  };

  if (variant === "compact") {
    return (
      <div
        onClick={() => onSelect?.(market.marketId)}
        className={cn(
          "p-3 rounded-lg border cursor-pointer transition-all",
          isSelected
            ? "border-primary bg-primary/5 ring-1 ring-primary/20"
            : "border-border hover:border-primary/50 hover:bg-white shadow-sm",
        )}
      >
        <div className="flex justify-between items-start gap-2 mb-2">
          <div className="text-sm font-bold text-foreground break-words flex-1">
            {market.title}
          </div>
          <div className="text-right flex-shrink-0">
            <div className="text-[10px] uppercase text-muted-foreground font-bold tracking-tight">Prob. Yes</div>
            <div className="text-lg font-black text-primary leading-none">
              {yesPercentage}%
            </div>
          </div>
        </div>
        
        <div className="space-y-1.5">
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary"
              style={{ width: `${yesPercentage}%` }}
            />
          </div>
          {market.volume !== undefined && (
            <div className="text-[10px] text-muted-foreground flex justify-between">
              <span>Volume: {formatFullUsd(market.volume)}</span>
              {market.endDate && (
                <span>Ends: {formatStandardDate(market.endDate)}</span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border p-4 transition-all cursor-pointer",
        isSelected
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/50 hover:bg-gray-50",
      )}
      onClick={() => onSelect?.(market.marketId)}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h3 className="font-semibold text-foreground mb-1">{market.title}</h3>
          {market.ticker && (
            <div className="text-xs text-muted-foreground">{market.ticker}</div>
          )}
        </div>
        {market.category && (
          <Badge variant="outline" className="ml-2 text-xs">
            {market.category}
          </Badge>
        )}
      </div>

      {/* Price Probabilities */}
      <div className="space-y-3 mb-4">
        {/* Yes Price */}
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-xs font-medium text-green-700">Yes</span>
            <span className="text-xs font-bold text-green-600">
              {yesPercentage}%
            </span>
          </div>
          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-green-400 to-green-600"
              style={{ width: `${yesPercentage}%` }}
            />
          </div>
        </div>

        {/* No Price */}
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-xs font-medium text-red-700">No</span>
            <span className="text-xs font-bold text-red-600">
              {noPercentage}%
            </span>
          </div>
          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-red-400 to-red-600"
              style={{ width: `${noPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-4 p-3 bg-gray-50 rounded-md">
        <div>
          <div className="text-xs text-muted-foreground">Volume</div>
          <div className="text-sm font-semibold">
            {formatFullUsd(market.volume)}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Liquidity</div>
          <div className="text-sm font-semibold">
            {formatFullUsd(market.liquidity)}
          </div>
        </div>
      </div>

      {/* Tags */}
      {market.tags && market.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {market.tags.slice(0, 2).map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs">
              {tag}
            </Badge>
          ))}
          {market.tags.length > 2 && (
            <Badge variant="secondary" className="text-xs">
              +{market.tags.length - 2}
            </Badge>
          )}
        </div>
      )}

      {/* End Date */}
      {market.endDate && (
        <div className="text-xs text-muted-foreground border-t pt-2">
          Resolves {formatStandardDate(market.endDate)}
        </div>
      )}
    </div>
  );
}
