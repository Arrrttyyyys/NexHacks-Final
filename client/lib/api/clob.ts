// Polymarket CLOB API client

const CLOB_API_URL = "https://clob.polymarket.com";

export type OrderbookSummary = {
  bestBidYes: number | null;
  bestAskYes: number | null;
  midYes: number | null;
  spreadYes: number | null;
  liquidityScore: number;
};

/**
 * Get the price for a token (BUY side)
 */
export async function getTokenPrice(
  tokenId: string,
  side: "BUY" | "SELL" = "BUY"
): Promise<{ price: number | null; noOrderbook: boolean }> {
  if (!tokenId || tokenId.trim() === "") {
    return { price: null, noOrderbook: false };
  }

  try {
    const url = `${CLOB_API_URL}/price?token_id=${tokenId}&side=${side}`;
    const response = await fetch(url, {
      headers: {
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      if (response.status === 404 && errorText.includes("No orderbook exists")) {
        return { price: null, noOrderbook: true };
      }
      console.error(
        `[CLOB] Failed to fetch price for token ${tokenId}: ${response.status} - ${errorText}`
      );
      return { price: null, noOrderbook: false };
    }

    const data = await response.json();
    
    // CLOB API returns { price: "0.053" } or { price: 0.053 } format
    const priceStr = data.price || data.midpoint || data.value || "0";
    const price = typeof priceStr === "string" ? parseFloat(priceStr) : priceStr;
    
    if (isNaN(price) || price <= 0) {
      return { price: null, noOrderbook: false };
    }
    
    return { price, noOrderbook: false };
  } catch (error) {
    console.error(`[CLOB] Error fetching price for token ${tokenId}:`, error);
    return { price: null, noOrderbook: false };
  }
}

/**
 * Get the midpoint price for a token (for backward compatibility)
 */
export async function getMidpoint(tokenId: string): Promise<number | null> {
  const result = await getTokenPrice(tokenId, "BUY");
  return result.price;
}

/**
 * Get prices for YES and NO tokens
 */
export async function getMarketPrices(
  yesTokenId?: string,
  noTokenId?: string
): Promise<{
  yesPrice: number;
  noPrice: number;
  yesNoOrderbook: boolean;
  noNoOrderbook: boolean;
}> {
  let yesPrice = 0;
  let noPrice = 0;
  let yesNoOrderbook = false;
  let noNoOrderbook = false;

  // Fetch both prices in parallel for better performance
  const [yesPriceResult, noPriceResult] = await Promise.all([
    yesTokenId ? getTokenPrice(yesTokenId, "BUY") : Promise.resolve({ price: null, noOrderbook: false }),
    noTokenId ? getTokenPrice(noTokenId, "BUY") : Promise.resolve({ price: null, noOrderbook: false }),
  ]);

  yesNoOrderbook = yesPriceResult.noOrderbook;
  noNoOrderbook = noPriceResult.noOrderbook;

  if (yesPriceResult.price !== null) {
    yesPrice = yesPriceResult.price;
    // If we have YES price but no NO price, infer NO price
    if (noPriceResult.price === null && yesPrice > 0 && yesPrice < 1) {
      noPrice = 1 - yesPrice;
    }
  }

  if (noPriceResult.price !== null) {
    noPrice = noPriceResult.price;
    // If we have NO price but no YES price, infer YES price
    if (yesPriceResult.price === null && noPrice > 0 && noPrice < 1) {
      yesPrice = 1 - noPrice;
    }
  }

  return { yesPrice, noPrice, yesNoOrderbook, noNoOrderbook };
}

/**
 * Get top-of-book summary for a YES token
 */
export async function fetchOrderbookSummary(
  yesTokenId?: string
): Promise<OrderbookSummary | null> {
  if (!yesTokenId || yesTokenId.trim() === "") {
    return null;
  }

  const orderbook = await getOrderbook(yesTokenId);
  if (!orderbook) {
    return null;
  }

  const bids = orderbook.levels.filter((level) => level.type === "bid");
  const asks = orderbook.levels.filter((level) => level.type === "ask");
  const bestBidYes = bids[0]?.price ?? null;
  const bestAskYes = asks[asks.length - 1]?.price ?? null;
  const midYes = orderbook.midPrice || null;
  const spreadYes =
    bestBidYes !== null && bestAskYes !== null
      ? Math.max(bestAskYes - bestBidYes, 0)
      : null;
  const rawLiquidity = spreadYes && spreadYes > 0 ? 1 / spreadYes : 0.1;
  const liquidityScore = Math.max(0.1, Math.min(rawLiquidity, 10));

  return { bestBidYes, bestAskYes, midYes, spreadYes, liquidityScore };
}

/**
 * Get orderbook for a token
 */
export async function getOrderbook(tokenId: string): Promise<{
  levels: Array<{
    price: number;
    size: number;
    cumulative: number;
    type: "bid" | "ask";
  }>;
  midPrice: number;
  min_order_size: number;
  tick_size: number;
} | null> {
  if (!tokenId || tokenId.trim() === "") {
    return null;
  }

  try {
    const response = await fetch(`${CLOB_API_URL}/book?token_id=${tokenId}`, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    
    // According to docs, bids and asks are array of objects with price and size as strings
    const rawBids = Array.isArray(data?.bids) ? data.bids : [];
    const rawAsks = Array.isArray(data?.asks) ? data.asks : [];

    // Process bids (highest price first)
    // data.bids example: [{ price: "0.5", size: "100" }]
    const bidsProcessed = rawBids
      .map((entry: any) => ({
        price: typeof entry.price === "string" ? parseFloat(entry.price) : Number(entry.price),
        size: typeof entry.size === "string" ? parseFloat(entry.size) : Number(entry.size),
      }))
      .filter((entry: any) => Number.isFinite(entry.price) && Number.isFinite(entry.size) && entry.price > 0 && entry.size > 0)
      .sort((a: any, b: any) => b.price - a.price)
      .slice(0, 10);

    // Process asks (lowest price first)
    const asksProcessed = rawAsks
      .map((entry: any) => ({
        price: typeof entry.price === "string" ? parseFloat(entry.price) : Number(entry.price),
        size: typeof entry.size === "string" ? parseFloat(entry.size) : Number(entry.size),
      }))
      .filter((entry: any) => Number.isFinite(entry.price) && Number.isFinite(entry.size) && entry.price > 0 && entry.size > 0)
      .sort((a: any, b: any) => a.price - b.price)
      .slice(0, 10);

    // Calculate cumulative sizes
    let bidCumulative = 0;
    const bids = bidsProcessed.map((entry: any) => {
      bidCumulative += entry.size;
      return {
        ...entry,
        cumulative: Math.round(bidCumulative),
        type: "bid" as const,
      };
    });

    let askCumulative = 0;
    const asks = asksProcessed.map((entry: any) => {
      askCumulative += entry.size;
      return {
        ...entry,
        cumulative: Math.round(askCumulative),
        type: "ask" as const,
      };
    });

    // Calculate mid price
    const bestBid = bidsProcessed[0]?.price;
    const bestAsk = asksProcessed[0]?.price;
    const midPrice =
      Number.isFinite(bestBid) && Number.isFinite(bestAsk)
        ? (bestBid + bestAsk) / 2
        : Number.isFinite(bestBid)
          ? bestBid
          : Number.isFinite(bestAsk)
            ? bestAsk
            : 0;

    // Combine asks (reversed) and bids, sorted by price descending
    const levels = [...asks.reverse(), ...bids].sort((a, b) => b.price - a.price);

    return { 
      levels, 
      midPrice,
      min_order_size: parseFloat(data.min_order_size) || 0,
      tick_size: parseFloat(data.tick_size) || 0
    };
  } catch (error) {
    console.error(`[CLOB] Error fetching orderbook for token ${tokenId}:`, error);
    return null;
  }
}

/**
 * Get price history for a token (RTDS data)
 */
export async function getPriceHistory(
  tokenId: string,
  interval: "1h" | "4h" | "1d" = "1d",
  fidelity: number = 50
): Promise<Array<{ date: string; probability: number }>> {
  if (!tokenId || tokenId.trim() === "") {
    return [];
  }

  try {
    const url = `${CLOB_API_URL}/prices-history?market=${tokenId}&interval=${interval}&fidelity=${fidelity}`;
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    if (!data.history || !Array.isArray(data.history)) {
      // Some versions of the API return the array directly
      if (Array.isArray(data)) {
        return data.map((point: any) => ({
          date: new Date(point.t * 1000).toISOString(),
          probability: Math.round(point.p * 100),
        }));
      }
      return [];
    }

    return data.history.map((point: any) => ({
      date: new Date(point.t * 1000).toISOString(),
      probability: Math.round(point.p * 100),
    }));
  } catch (error) {
    console.error(`[CLOB] Error fetching price history for token ${tokenId}:`, error);
    return [];
  }
}

