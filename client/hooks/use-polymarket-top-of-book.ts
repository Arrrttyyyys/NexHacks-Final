import { useEffect, useMemo, useRef, useState } from "react";
import { fetchOrderbookSummary } from "@/lib/api/clob";

export type TopOfBookSnapshot = {
  tokenId: string;
  bestBidYes: number | null;
  bestAskYes: number | null;
  midYes: number | null;
  spreadYes: number | null;
  liquidityScore: number;
  lastUpdated: string | null;
  provenance: "live" | "rest" | "stale";
};

export function usePolymarketTopOfBook(marketIds: string[]) {
  const [snapshots, setSnapshots] = useState<Record<string, TopOfBookSnapshot>>({});
  const [lastRefresh, setLastRefresh] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const uniqueTokenIds = useMemo(
    () => Array.from(new Set(marketIds)).slice(0, 15),
    [marketIds]
  );

  useEffect(() => {
    let isActive = true;

    async function loadSnapshots(source: "rest" | "stale" = "rest") {
      if (uniqueTokenIds.length === 0) {
        setSnapshots({});
        setLastRefresh(null);
        return;
      }

      const entries = await Promise.all(
        uniqueTokenIds.map(async (tokenId) => {
          const summary = await fetchOrderbookSummary(tokenId);
          if (!summary) {
            return [
              tokenId,
              {
                tokenId,
                bestBidYes: null,
                bestAskYes: null,
                midYes: null,
                spreadYes: null,
                liquidityScore: 0.1,
                lastUpdated: new Date().toISOString(),
                provenance: "stale" as const,
              },
            ] as const;
          }
          return [
            tokenId,
            {
              tokenId,
              bestBidYes: summary.bestBidYes,
              bestAskYes: summary.bestAskYes,
              midYes: summary.midYes,
              spreadYes: summary.spreadYes,
              liquidityScore: summary.liquidityScore,
              lastUpdated: new Date().toISOString(),
              provenance: source,
            },
          ] as const;
        })
      );

      if (!isActive) {
        return;
      }

      setSnapshots((prev) => {
        const next = { ...prev };
        for (const [tokenId, snapshot] of entries) {
          next[tokenId] = snapshot;
        }
        return next;
      });
      setLastRefresh(new Date().toISOString());
    }

    loadSnapshots("rest");

    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    pollingRef.current = setInterval(() => {
      loadSnapshots("rest");
    }, 10000);

    return () => {
      isActive = false;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [uniqueTokenIds.join("|")]);

  return { snapshots, lastRefresh };
}