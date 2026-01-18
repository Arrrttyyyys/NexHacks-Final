import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Market } from "@/lib/types";
import { getMarketPrices, getOrderbook, getPriceHistory } from "@/lib/api/clob";

interface LegendDossierTabProps {
  market?: Market;
}

export function LegendDossierTab({ market }: LegendDossierTabProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveYesPrice, setLiveYesPrice] = useState<number | null>(null);
  const [liveNoPrice, setLiveNoPrice] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<{ date: string; probability: number }>>([]);
  const [orderbookDepth, setOrderbookDepth] = useState<{
    bidSize: number;
    askSize: number;
    imbalance: number;
  } | null>(null);

  const hasTokenIds = Boolean(market?.clobTokenIds?.yes || market?.clobTokenIds?.no);

  useEffect(() => {
    let isMounted = true;
    const yesTokenId = market?.clobTokenIds?.yes;
    const noTokenId = market?.clobTokenIds?.no;

    if (!market || (!yesTokenId && !noTokenId)) {
      setHistory([]);
      setOrderbookDepth(null);
      setLiveYesPrice(null);
      setLiveNoPrice(null);
      setError(null);
      return;
    }

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [prices, orderbook, priceHistory] = await Promise.all([
          getMarketPrices(yesTokenId, noTokenId),
          yesTokenId ? getOrderbook(yesTokenId) : Promise.resolve(null),
          yesTokenId ? getPriceHistory(yesTokenId, "1d", 60) : Promise.resolve([]),
        ]);

        if (!isMounted) return;

        setLiveYesPrice(prices.yesPrice || null);
        setLiveNoPrice(prices.noPrice || null);
        setHistory(priceHistory);

        if (orderbook) {
          const bids = orderbook.levels.filter((level) => level.type === "bid");
          const asks = orderbook.levels.filter((level) => level.type === "ask");
          const bidSize = bids.reduce((sum, level) => sum + level.size, 0);
          const askSize = asks.reduce((sum, level) => sum + level.size, 0);
          const imbalance =
            bidSize + askSize > 0 ? (bidSize - askSize) / (bidSize + askSize) : 0;
          setOrderbookDepth({
            bidSize,
            askSize,
            imbalance,
          });
        } else {
          setOrderbookDepth(null);
        }
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Failed to load dossier data.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    load();
    return () => {
      isMounted = false;
    };
  }, [market]);

  const metrics = useMemo(() => {
    if (!history.length) {
      return {
        last: null,
        shortChange: null,
        longChange: null,
        volatility: null,
        momentum: null,
        trendLabel: "Neutral",
      };
    }

    const probabilities = history.map((point) => point.probability);
    const last = probabilities[probabilities.length - 1];
    const shortWindow = Math.max(2, Math.floor(probabilities.length * 0.2));
    const longWindow = Math.max(2, Math.floor(probabilities.length * 0.8));
    const shortBase = probabilities[Math.max(0, probabilities.length - shortWindow)];
    const longBase = probabilities[Math.max(0, probabilities.length - longWindow)];
    const shortChange = last - shortBase;
    const longChange = last - longBase;

    const returns: number[] = [];
    for (let i = 1; i < probabilities.length; i++) {
      const prev = probabilities[i - 1];
      const current = probabilities[i];
      if (prev > 0) {
        returns.push((current - prev) / prev);
      }
    }

    const avgReturn = returns.length
      ? returns.reduce((sum, val) => sum + val, 0) / returns.length
      : 0;
    const variance = returns.length
      ? returns.reduce((sum, val) => sum + Math.pow(val - avgReturn, 2), 0) /
        returns.length
      : 0;
    const volatility = Math.sqrt(variance) * 100;
    const momentum = shortChange;

    let trendLabel = "Neutral";
    if (shortChange >= 3) trendLabel = "Bullish";
    if (shortChange <= -3) trendLabel = "Bearish";

    return {
      last,
      shortChange,
      longChange,
      volatility,
      momentum,
      trendLabel,
    };
  }, [history]);

  const modelScores = useMemo(() => {
    const clamp = (value: number) => Math.max(0, Math.min(100, value));
    const trendScore = metrics.shortChange === null ? 50 : clamp(50 + metrics.shortChange * 4);
    const volatilityScore =
      metrics.volatility === null ? 50 : clamp(100 - metrics.volatility * 3);
    const liquidityScore = orderbookDepth
      ? clamp(20 + Math.log10(orderbookDepth.bidSize + orderbookDepth.askSize + 1) * 20)
      : 40;
    const imbalanceScore = orderbookDepth
      ? clamp(50 + orderbookDepth.imbalance * 50)
      : 50;

    const composite = Math.round(
      (trendScore + volatilityScore + liquidityScore + imbalanceScore) / 4,
    );

    const bias =
      composite >= 60 ? "Bullish" : composite <= 40 ? "Bearish" : "Neutral";

    return {
      trendScore,
      volatilityScore,
      liquidityScore,
      imbalanceScore,
      composite,
      bias,
    };
  }, [metrics, orderbookDepth]);

  const formatDate = (value?: string) => {
    if (!value) return "TBD";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "TBD";
    return date.toLocaleDateString();
  };

  if (!market) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Select a market to view dossier analytics.
      </div>
    );
  }

  if (!hasTokenIds) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Live dossier data is unavailable for this market.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="text-xs text-destructive border border-border bg-secondary p-2 rounded">
          {error}
        </div>
      )}

      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Live Market Snapshot
        </h4>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">YES price (live)</div>
            <div className="font-semibold">
              {liveYesPrice !== null ? `$${liveYesPrice.toFixed(3)}` : "—"}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">NO price (live)</div>
            <div className="font-semibold">
              {liveNoPrice !== null ? `$${liveNoPrice.toFixed(3)}` : "—"}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Short-term move</div>
            <div className="font-semibold">
              {metrics.shortChange === null ? "—" : `${metrics.shortChange.toFixed(1)} pts`}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Long-term move</div>
            <div className="font-semibold">
              {metrics.longChange === null ? "—" : `${metrics.longChange.toFixed(1)} pts`}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Volume</div>
            <div className="font-semibold">{market.volume || "—"}</div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Resolution</div>
            <div className="font-semibold">
              {formatDate(market.resolution)}
            </div>
          </div>
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          {isLoading ? "Refreshing live metrics..." : "Powered by Polymarket CLOB endpoints."}
        </div>
      </Card>

      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Algorithmic Signal Models
        </h4>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Trend model</div>
            <div className="font-semibold">{Math.round(modelScores.trendScore)}</div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Volatility model</div>
            <div className="font-semibold">{Math.round(modelScores.volatilityScore)}</div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Liquidity model</div>
            <div className="font-semibold">{Math.round(modelScores.liquidityScore)}</div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Orderbook model</div>
            <div className="font-semibold">{Math.round(modelScores.imbalanceScore)}</div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Composite signal</span>
          <Badge
            className={
              modelScores.bias === "Bullish"
                ? "bg-secondary text-foreground"
                : modelScores.bias === "Bearish"
                  ? "bg-secondary text-foreground"
                  : "bg-secondary text-foreground"
            }
          >
            {modelScores.composite} · {modelScores.bias}
          </Badge>
        </div>
      </Card>

      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Market Microstructure
        </h4>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Orderbook imbalance</div>
            <div className="font-semibold">
              {orderbookDepth
                ? `${(orderbookDepth.imbalance * 100).toFixed(1)}%`
                : "—"}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Depth (bid/ask)</div>
            <div className="font-semibold">
              {orderbookDepth
                ? `${Math.round(orderbookDepth.bidSize)}/${Math.round(orderbookDepth.askSize)}`
                : "—"}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Volatility</div>
            <div className="font-semibold">
              {metrics.volatility === null ? "—" : `${metrics.volatility.toFixed(2)}%`}
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="text-muted-foreground">Trend</div>
            <div className="font-semibold">{metrics.trendLabel}</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
