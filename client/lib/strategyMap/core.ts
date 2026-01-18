// lib/strategyMap/core.ts
// Copy-paste entire file.
// Includes:
// - Manual shock support (so the graph always moves during demo)
// - Tooltip label helpers for nodes/edges
// - Convert LIVE news articles into ExternalFactors (scenario cards)
// - Fix relevance + recency strength for your fetch-news.ts output
// - Improve impact mapping + reduce meaningless thematic cliques (sports seasons, etc.)

export type MarketNode = {
  id: string;
  title: string;
  marketId: string;
  yesTokenId?: string;

  pMid: number; // market implied prob (YES mid)
  bid: number;
  ask: number;

  spread: number; // ask - bid
  liquidityScore: number; // 0..10

  position?: {
    side: "YES" | "NO";
    shares: number;
    entryPrice: number;
    useVwap?: boolean;
  };
};

export type Edge = {
  id: string;
  from: string;
  to: string;
  type: "exclusive" | "monotonic" | "thematic";
  weight: number;
  directed: boolean;
};

export type ExternalFactor = {
  id: string;
  name: string;
  category: "legal" | "political" | "macro" | "sports" | "media";
  description: string;
  strength: "low" | "medium" | "high";
  impacts: Record<MarketNode["id"], number>; // [-1..+1]
};

export type ScenarioState = {
  severity: number; // 0..1
  activeFactorId?: string;

  // Manual belief shock on one node (debug + demo)
  manualShockNodeId?: string;
  manualShock?: number; // probability points, e.g. +0.05 or -0.03
};

export type PropagationResult = {
  deltaPByNode: Record<string, number>;
  pNewByNode: Record<string, number>;
  notes: string[];
};

export type PortfolioImpact = {
  mtmPnL: number;
  resolutionPnLMin: number;
  resolutionPnLMax: number;
  slippageCost: number;
  riskCapBreached: boolean;
};

/** -----------------------------
 *  Live scenario input type (news)
 *  ----------------------------- */
export type LiveScenarioItem = {
  id: string;
  title: string;
  source?: string;
  publishedAt?: string; // ISO if you have it
  publishedText?: string; // "10m ago" from your backend
  url?: string;
  relevance?: "low" | "medium" | "high"; // normalize in the page
};

/** -----------------------------
 *  Formatting helpers
 *  ----------------------------- */
export function fmtProb(x: number) {
  return `${(x * 100).toFixed(1)}%`;
}
export function fmtDelta(dp: number) {
  const sign = dp >= 0 ? "+" : "";
  return `${sign}${(dp * 100).toFixed(2)}pp`;
}
export function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}

/** Tooltip label for node hover */
export function nodeTooltipLabel(node: MarketNode, result?: PropagationResult) {
  const pNew = result?.pNewByNode?.[node.id] ?? node.pMid;
  const dp = result?.deltaPByNode?.[node.id] ?? 0;

  return [
    node.title,
    `pMid: ${fmtProb(node.pMid)}  pNew: ${fmtProb(pNew)}  Δ: ${fmtDelta(dp)}`,
    `Bid: ${node.bid.toFixed(3)}  Ask: ${node.ask.toFixed(3)}  Spread: ${node.spread.toFixed(3)}  LQ: ${node.liquidityScore.toFixed(2)}`,
  ].join("\n");
}

/** Tooltip label for edge hover */
export function edgeTooltipLabel(edge: Edge) {
  const dir = edge.directed ? "directed" : "undirected";
  return `${edge.type} (${dir}) • weight ${edge.weight.toFixed(2)}`;
}

/** -----------------------------
 *  Text + similarity utilities
 *  ----------------------------- */

// IMPORTANT: expanded stopwords to stop sports season clique graphs.
// Without this, "super bowl 2026 win" causes everything to connect.
const stopWords = new Set([
  "the","a","an","of","to","and","or","in","on","for","by","with",
  "will","is","are","be","as","from","at","over","under","before","after","vs","v",

  // generic sports season noise
  "super","bowl","season","champion","championship","final","finals","playoffs",
  "win","wins","winner","winners","title",

  // generic temporal noise
  "today","tomorrow","yesterday",

  // years (we also strip digits, but keep this as a backup)
  "2024","2025","2026","2027","2028","2029","2030",
]);

function tokenize(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => {
      if (!w) return false;
      if (stopWords.has(w)) return false;
      // drop pure numbers (years, counts)
      if (/^\d+$/.test(w)) return false;
      return true;
    });
}

function jaccard(a: string[], b: string[]) {
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  const union = A.size + B.size - inter;
  const score = union === 0 ? 0 : inter / union;
  return { inter, union, score };
}

/** -----------------------------
 *  Numeric buckets
 *  ----------------------------- */
type NumericBucket =
  | { kind: "range"; min: number; max: number }
  | { kind: "lt"; min: number; max: number }
  | { kind: "gt"; min: number; max: number };

function extractNumericBucket(title: string): NumericBucket | null {
  const t = title.toLowerCase();

  const rangeMatch = t.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/i);
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1]);
    const b = parseFloat(rangeMatch[2]);
    return { kind: "range", min: Math.min(a, b), max: Math.max(a, b) };
  }

  const lessMatch = t.match(/<\s*(\d+(?:\.\d+)?)/i);
  if (lessMatch) return { kind: "lt", min: 0, max: parseFloat(lessMatch[1]) };

  const moreMatch = t.match(/>\s*(\d+(?:\.\d+)?)/i);
  if (moreMatch) return { kind: "gt", min: parseFloat(moreMatch[1]), max: Number.POSITIVE_INFINITY };

  return null;
}

function monotonicKey(b: NumericBucket) {
  return b.kind === "lt" ? b.max : b.min;
}

/** -----------------------------
 *  Liquidity score (optional helper)
 *  ----------------------------- */
export function computeLiquidityScore(spread: number) {
  const s = Math.max(1e-4, spread);
  const raw = Math.log10(1 / s); // smaller spread => bigger
  const scaled = raw * 4;
  return clamp(scaled, 0, 10);
}

/** -----------------------------
 *  Edge building
 *  ----------------------------- */
export function buildEdges(
  nodes: MarketNode[],
  groups: Array<{ id: string; nodeIds: string[]; type: Edge["type"] }>
) {
  const edges: Edge[] = [];
  const seen = new Set<string>();

  const tokensById = new Map<string, string[]>();
  const bucketById = new Map<string, NumericBucket | null>();

  for (const n of nodes) {
    tokensById.set(n.id, tokenize(n.title));
    bucketById.set(n.id, extractNumericBucket(n.title));
  }

  // Auto edges: thematic + monotonic thresholds (not ranges)
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];

      const ta = tokensById.get(a.id) ?? [];
      const tb = tokensById.get(b.id) ?? [];
      const sim = jaccard(ta, tb);

      // Thematic similarity: require meaningful overlap
      if (sim.inter >= 2 && sim.score >= 0.25) {
        const id = `thematic-${[a.id, b.id].sort().join("-")}`;
        if (!seen.has(id)) {
          edges.push({
            id,
            from: a.id,
            to: b.id,
            type: "thematic",
            weight: clamp(0.2 + sim.score, 0.2, 0.5),
            directed: false,
          });
          seen.add(id);
        }
      }

      // Monotonic edges only if thresholds (< or >) not ranges
      const ba = bucketById.get(a.id);
      const bb = bucketById.get(b.id);
      if (ba && bb && ba.kind !== "range" && bb.kind !== "range") {
        const keyA = monotonicKey(ba);
        const keyB = monotonicKey(bb);

        const from = keyA <= keyB ? a.id : b.id;
        const to = keyA <= keyB ? b.id : a.id;

        const id = `monotonic-${from}-${to}`;
        if (!seen.has(id)) {
          edges.push({
            id,
            from,
            to,
            type: "monotonic",
            weight: 0.6,
            directed: true,
          });
          seen.add(id);
        }
      }
    }
  }

  // Group edges: explicit sets
  for (const group of groups) {
    const ids = [...group.nodeIds].filter(Boolean);
    if (ids.length < 2) continue;

    if (group.type === "monotonic") {
      const sorted = ids
        .map((id) => ({ id, b: bucketById.get(id) }))
        .sort((x, y) => {
          const ax = x.b ? (x.b.kind === "range" ? Number.POSITIVE_INFINITY : monotonicKey(x.b)) : Number.POSITIVE_INFINITY;
          const ay = y.b ? (y.b.kind === "range" ? Number.POSITIVE_INFINITY : monotonicKey(y.b)) : Number.POSITIVE_INFINITY;
          return ax - ay;
        })
        .map((x) => x.id);

      // connect adjacent only
      for (let i = 0; i < sorted.length - 1; i += 1) {
        const from = sorted[i];
        const to = sorted[i + 1];
        const id = `group-monotonic-${group.id}-${from}-${to}`;
        if (!seen.has(id)) {
          edges.push({ id, from, to, type: "monotonic", weight: 0.7, directed: true });
          seen.add(id);
        }
      }
    } else {
      for (let i = 0; i < ids.length; i += 1) {
        for (let j = i + 1; j < ids.length; j += 1) {
          const a = ids[i];
          const b = ids[j];
          const id = `group-${group.type}-${group.id}-${[a, b].sort().join("-")}`;
          if (!seen.has(id)) {
            edges.push({
              id,
              from: a,
              to: b,
              type: group.type,
              weight: group.type === "exclusive" ? 0.6 : 0.3,
              directed: false,
            });
            seen.add(id);
          }
        }
      }
    }
  }

  return edges;
}

/** -----------------------------
 *  Live scenarios: convert live news to ExternalFactors
 *  ----------------------------- */
function inferCategoryFromText(text: string): ExternalFactor["category"] {
  const t = text.toLowerCase();
  if (/(court|injunction|lawsuit|judge|appeal|legal)/.test(t)) return "legal";
  if (/(election|poll|congress|senate|president|minister|policy|executive|campaign)/.test(t)) return "political";
  if (/(cpi|inflation|gdp|fed|rates|yield|unemployment|macro|recession)/.test(t)) return "macro";
  if (/(injury|season|playoffs|trade|coach|nba|nfl|ufc|mlb|nhl|goal|match)/.test(t)) return "sports";
  return "media";
}

function inferDirectionFromText(text: string): number {
  const t = text.toLowerCase();

  const neg = /(injury|out for season|suspended|arrested|indicted|ban|misses|ruled out|lawsuit|crash|collapse|defaults|loses|slump|drops)/;
  const pos = /(cleared|returns|wins|approved|signs|extension|healthy|beats|surges|record high|rallies|rises)/;

  const hasNeg = neg.test(t);
  const hasPos = pos.test(t);

  if (hasNeg && !hasPos) return -1;
  if (hasPos && !hasNeg) return +1;
  return 0;
}

function inferStrengthFromRecency(item: LiveScenarioItem): ExternalFactor["strength"] {
  const r = (item.relevance || "").toLowerCase();
  if (r === "high" || r === "medium" || r === "low") return r as any;

  // If you only have "10m ago" (from backend) and no ISO, treat as medium by default
  if (!item.publishedAt) return "medium";

  const ms = Date.now() - new Date(item.publishedAt).getTime();
  const hours = ms / (1000 * 60 * 60);
  if (hours <= 1) return "high";
  if (hours <= 6) return "medium";
  return "low";
}

function computeImpactsFromItem(nodes: MarketNode[], item: LiveScenarioItem): Record<string, number> {
  const impacts: Record<string, number> = {};
  const itemTokens = tokenize(item.title);

  const dir = inferDirectionFromText(item.title);

  for (const n of nodes) {
    const nodeTokens = tokenize(n.title);
    const sim = jaccard(nodeTokens, itemTokens);

    // require at least 2 shared tokens OR a strong score
    if (sim.inter < 2 && sim.score < 0.28) continue;

    // unknown direction => tiny push, not a guess
    const direction = dir === 0 ? 0.1 : dir;

    // similarity -> [0.25..0.75]
    const simWeight = clamp(0.25 + sim.score, 0.25, 0.75);

    // impacts [-1..1], later multiplied by severity + strengthMultiplier
    impacts[n.id] = clamp(direction * simWeight, -1, 1);
  }

  return impacts;
}

/**
 * Build ExternalFactors from live scenario items.
 * This is “real pulled live” in the only defensible way: news + matching.
 */
export function deriveExternalFactorsFromLive(
  nodes: MarketNode[],
  items: LiveScenarioItem[],
  limit = 8
): ExternalFactor[] {
  const out: ExternalFactor[] = [];

  for (const item of items.slice(0, limit)) {
    const impacts = computeImpactsFromItem(nodes, item);
    if (Object.keys(impacts).length === 0) continue;

    const category = inferCategoryFromText(item.title);
    const strength = inferStrengthFromRecency(item);

    const source = item.source ? `Source: ${item.source}` : "Source: unknown";
    const when =
      item.publishedAt
        ? ` • ${new Date(item.publishedAt).toLocaleString()}`
        : item.publishedText
          ? ` • ${item.publishedText}`
          : "";

    out.push({
      id: `live-${item.id}`,
      name: item.title,
      category,
      description: `${source}${when}`,
      strength,
      impacts,
    });
  }

  return out;
}

/** -----------------------------
 *  Belief propagation (stable)
 *  ----------------------------- */
export function propagateBeliefs(
  nodes: MarketNode[],
  edges: Edge[],
  factors: ExternalFactor[],
  scenario: ScenarioState
): PropagationResult {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const notes: string[] = [];

  const factor = factors.find((f) => f.id === scenario.activeFactorId);

  const strengthMultiplier =
    factor?.strength === "low" ? 0.03 :
    factor?.strength === "medium" ? 0.07 :
    factor?.strength === "high" ? 0.12 : 0;

  // Base deltas from external factor
  const baseDelta: Record<string, number> = {};
  for (const n of nodes) {
    const baseImpact = factor ? (factor.impacts[n.id] ?? 0) : 0;
    baseDelta[n.id] = baseImpact * scenario.severity * strengthMultiplier;
  }

  // Manual shock (debug/demo)
  if (scenario.manualShockNodeId && typeof scenario.manualShock === "number") {
    baseDelta[scenario.manualShockNodeId] = (baseDelta[scenario.manualShockNodeId] ?? 0) + scenario.manualShock;
    notes.push(`Manual shock: ${scenario.manualShockNodeId} ${fmtDelta(scenario.manualShock)}`);
  }

  const confidence = (n: MarketNode) => clamp(n.liquidityScore / 10, 0.3, 1);

  // normalize exclusive propagation by node degree
  const exclusiveDeg: Record<string, number> = {};
  for (const e of edges) {
    if (e.type !== "exclusive") continue;
    exclusiveDeg[e.from] = (exclusiveDeg[e.from] ?? 0) + 1;
    exclusiveDeg[e.to] = (exclusiveDeg[e.to] ?? 0) + 1;
  }

  // stable message passing
  let curr: Record<string, number> = { ...baseDelta };

  function edgeContribution(fromId: string, toId: string, edge: Edge, deltaFrom: number) {
    if (!deltaFrom) return 0;
    const toNode = nodeById.get(toId);
    if (!toNode) return 0;

    let w = edge.weight * confidence(toNode);

    // Exclusive: opposite move (prob mass shifts)
    if (edge.type === "exclusive") {
      const deg = Math.max(1, exclusiveDeg[fromId] ?? 1);
      w = (-w) / deg;
    }

    return deltaFrom * w;
  }

  for (let iter = 0; iter < 2; iter += 1) {
    const next: Record<string, number> = { ...baseDelta };

    for (const edge of edges) {
      const dFrom = curr[edge.from] ?? 0;
      const dTo = curr[edge.to] ?? 0;

      // from -> to
      next[edge.to] = (next[edge.to] ?? 0) + edgeContribution(edge.from, edge.to, edge, dFrom);

      // undirected: to -> from
      if (!edge.directed) {
        next[edge.from] = (next[edge.from] ?? 0) + edgeContribution(edge.to, edge.from, edge, dTo);
      }
    }

    // clamp deltas so scenarios don't explode
    for (const n of nodes) next[n.id] = clamp(next[n.id] ?? 0, -0.25, 0.25);

    curr = next;
  }

  const deltaPByNode = curr;
  const pNewByNode: Record<string, number> = {};

  for (const n of nodes) {
    const raw = n.pMid + (deltaPByNode[n.id] ?? 0);
    const clampedP = clamp(raw, 0.01, 0.99);

    if (clampedP !== raw) notes.push(`Clamped "${n.title}".`);
    if (n.liquidityScore < 1) notes.push(`Low liquidity: "${n.title}".`);

    pNewByNode[n.id] = clampedP;
  }

  return { deltaPByNode, pNewByNode, notes };
}

/** -----------------------------
 *  Portfolio impact
 *  ----------------------------- */
export function computePortfolioImpact(
  nodes: MarketNode[],
  result: PropagationResult,
  riskCap = 500
): PortfolioImpact {
  let mtmPnL = 0;
  let resolutionPnLMin = 0;
  let resolutionPnLMax = 0;
  let slippageCost = 0;

  for (const node of nodes) {
    const pos = node.position;
    if (!pos) continue;

    const { side, shares, entryPrice, useVwap } = pos;
    const pNew = result.pNewByNode[node.id] ?? node.pMid;
    const pMid = node.pMid;

    const spread =
      typeof node.spread === "number" && node.spread > 0
        ? node.spread
        : Math.max(0.02, (node.ask ?? 0) - (node.bid ?? 0));

    if (side === "YES") {
      const pnlYes = shares * (1 - entryPrice);
      const pnlNo = -shares * entryPrice;
      resolutionPnLMin += Math.min(pnlYes, pnlNo);
      resolutionPnLMax += Math.max(pnlYes, pnlNo);
      mtmPnL += shares * (pNew - pMid);
    } else {
      const pnlNo = shares * (1 - entryPrice);
      const pnlYes = -shares * entryPrice;
      resolutionPnLMin += Math.min(pnlYes, pnlNo);
      resolutionPnLMax += Math.max(pnlYes, pnlNo);
      const pMidNo = 1 - pMid;
      mtmPnL += shares * ((1 - pNew) - pMidNo);
    }

    // useVwap => assume MORE slippage
    slippageCost += useVwap ? shares * spread * 0.75 : shares * spread * 0.5;
  }

  return {
    mtmPnL,
    resolutionPnLMin,
    resolutionPnLMax,
    slippageCost,
    riskCapBreached: resolutionPnLMin < -riskCap,
  };
}

/** -----------------------------
 *  Default factors (fallback only)
 *  ----------------------------- */
export const defaultExternalFactors: ExternalFactor[] = [
  {
    id: "legal-1",
    name: "Court blocks enforcement funding",
    category: "legal",
    description: "Example scenario.",
    strength: "medium",
    impacts: {},
  },
  {
    id: "sports-1",
    name: "Star player injury",
    category: "sports",
    description: "Example scenario.",
    strength: "low",
    impacts: {},
  },
  {
    id: "macro-1",
    name: "Inflation surprise (CPI above expectations)",
    category: "macro",
    description: "Example scenario.",
    strength: "medium",
    impacts: {},
  },
];
