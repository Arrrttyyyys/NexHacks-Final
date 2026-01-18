import { MarketSummary } from "@shared/polypilot-ui";
import { TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface MarketTickerBarProps {
  market: MarketSummary;
  className?: string;
}

export function MarketTickerBar({ market, className }: MarketTickerBarProps) {
  const yesPercentage = market.yesPrice ? Math.round(market.yesPrice * 100) : 0;

  return (
    <div
      className={cn(
        "bg-gradient-to-r from-primary/10 to-accent/10 border-b border-border px-4 py-3 rounded-t-lg",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4">
        {/* Left: Title and Ticker */}
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-foreground truncate">{market.title}</h2>
          {market.ticker && (
            <p className="text-xs text-muted-foreground">{market.ticker}</p>
          )}
        </div>

        {/* Right: Price */}
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-lg font-bold text-primary flex items-center gap-1">
              <TrendingUp className="w-4 h-4" />
              {yesPercentage}%
            </div>
            <p className="text-xs text-muted-foreground">Yes</p>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-2 w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary to-accent"
          style={{ width: `${yesPercentage}%` }}
        />
      </div>
    </div>
  );
}
