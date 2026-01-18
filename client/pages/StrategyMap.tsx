import { useEffect, useMemo, useState } from "react";
import { forceCenter, forceLink, forceManyBody, forceSimulation } from "d3-force";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { usePolymarketTopOfBook } from "@/hooks/use-polymarket-top-of-book";
import {
  MarketNode,
  buildEdges,
  ExternalFactor,
  propagateBeliefs,
  ScenarioState,
} from "@/lib/core";
import { cn } from "@/lib/utils";

type GraphNode = {
  id: string;
  x: number;
  y: number;
};

const MAX_NODES = 15;

type PresetFactor = {
  presetValue: number; // [-1..1] direction/magnitude used to build impacts
  presetSeverity: number; // [0..1] recommended severity
} & Omit<ExternalFactor, "impacts">;

const PRESET_FACTORS: PresetFactor[] = [
  {
    id: "preset-legal",
    name: "Legal setback",
    category: "legal",
    description: "Regulatory/court action increases uncertainty.",
    strength: "high",
    presetValue: -1,
    presetSeverity: 0.45,
  },
  {
    id: "preset-political",
    name: "Political polling swing",
    category: "political",
    description: "Polling update shifts expectations.",
    strength: "medium",
    presetValue: 1,
    presetSeverity: 0.4,
  },
  {
    id: "preset-sports",
    name: "Sports injury headline",
    category: "sports",
    description: "Key-player availability changes odds.",
    strength: "medium",
    presetValue: -1,
    presetSeverity: 0.35,
  },
  {
    id: "preset-macro",
    name: "Macro inflation surprise",
    category: "macro",
    description: "Rates/inflation repricing ripples through markets.",
    strength: "high",
    presetValue: -1,
    presetSeverity: 0.35,
  },
  {
    id: "preset-media",
    name: "Media narrative shift",
    category: "media",
    description: "A breaking report moves sentiment.",
    strength: "low",
    presetValue: 0.6,
    presetSeverity: 0.25,
  },
];

export default function StrategyMap() {
  const [marketNodes, setMarketNodes] = useState<MarketNode[]>([]);
  const [relationshipGroups, setRelationshipGroups] = useState<
    Array<{ id: string; nodeIds: string[]; type: "exclusive" | "monotonic" | "thematic" }>
  >([]);
  const [selectedGroup, setSelectedGroup] = useState<string[]>([]);
  const [groupType, setGroupType] = useState<"exclusive" | "monotonic" | "thematic">("exclusive");
  const [primaryAnchor, setPrimaryAnchor] = useState<string | null>(null);
  const [selectedFactorIds, setSelectedFactorIds] = useState<string[]>([]);
  const [activeFactorIds, setActiveFactorIds] = useState<string[]>([]);
  const [severity, setSeverity] = useState(0.35);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; title: string; yesTokenId?: string }>
  >([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [manualId, setManualId] = useState("");
  const [edgeHover, setEdgeHover] = useState<string | null>(null);
  const [hoverPoint, setHoverPoint] = useState<
    | { x: number; y: number; title: string; pMid: number; pNew: number }
    | null
  >(null);
  const [hoverNode, setHoverNode] = useState<
    | { x: number; y: number; title: string; pMid: number; pNew: number }
    | null
  >(null);

  const { snapshots, lastRefresh } = usePolymarketTopOfBook(
    marketNodes.map((node) => node.yesTokenId).filter(Boolean) as string[]
  );

  const scenario: ScenarioState = { severity };

  const presetMetaById = useMemo(() => {
    const map = new Map<string, { presetSeverity: number; presetValue: number }>();
    PRESET_FACTORS.forEach((f) => map.set(f.id, { presetSeverity: f.presetSeverity, presetValue: f.presetValue }));
    return map;
  }, []);

  const factors = useMemo((): ExternalFactor[] => {
    const keywordByCategory: Record<ExternalFactor["category"], RegExp> = {
      legal: /(court|judge|lawsuit|ban|legal|regulat|sec|doj|injunction)/i,
      political: /(election|poll|senate|congress|president|minister|policy|campaign)/i,
      sports: /(injury|injured|out for season|playoffs|final|team|match|ufc|nba|nfl|mlb|nhl)/i,
      macro: /(cpi|inflation|fed|rates|yield|gdp|recession|unemployment|macro)/i,
      media: /(report|headline|media|leak|breaking|journalist|press)/i,
    };

    return PRESET_FACTORS.map((preset) => {
      const impacts: Record<string, number> = {};
      const re = keywordByCategory[preset.category];

      for (const node of marketNodes) {
        const match = re.test(node.title);
        const weight = match ? 1 : 0.15;
        impacts[node.id] = preset.presetValue * weight;
      }

      return {
        id: preset.id,
        name: preset.name,
        category: preset.category,
        description: preset.description,
        strength: preset.strength,
        impacts,
      };
    });
  }, [marketNodes]);

  useEffect(() => {
    // Keep selection state valid if presets ever change.
    const validIds = new Set(factors.map((f) => f.id));
    setSelectedFactorIds((prev) => prev.filter((id) => validIds.has(id)));
    setActiveFactorIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [factors]);

  const edges = useMemo(
    () => buildEdges(marketNodes, relationshipGroups),
    [marketNodes, relationshipGroups]
  );

  const combinedPropagation = useMemo(() => {
    if (activeFactorIds.length === 0) {
      return propagateBeliefs(marketNodes, edges, factors, scenario);
    }

    const base = {
      deltaPByNode: {} as Record<string, number>,
      pNewByNode: {} as Record<string, number>,
      notes: [] as string[],
    };

    activeFactorIds.forEach((factorId) => {
      const result = propagateBeliefs(marketNodes, edges, factors, {
        ...scenario,
        activeFactorId: factorId,
      });
      Object.entries(result.deltaPByNode).forEach(([nodeId, value]) => {
        base.deltaPByNode[nodeId] = (base.deltaPByNode[nodeId] ?? 0) + value;
      });
      base.notes.push(...result.notes);
    });

    marketNodes.forEach((node) => {
      const raw = node.pMid + (base.deltaPByNode[node.id] ?? 0);
      base.pNewByNode[node.id] = Math.min(0.99, Math.max(0.01, raw));
    });

    return base;
  }, [activeFactorIds, edges, factors, marketNodes, scenario]);

  const propagation = combinedPropagation;

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timeout = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const response = await fetch("/api/chatbot-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: searchQuery }),
        });

        if (!response.ok) {
          throw new Error("Search failed");
        }

        const data = await response.json();
        const results = (data.results || []) as Array<{
          markets: Array<{
            id: string;
            title: string;
            clobTokenIds?: { yes?: string; no?: string };
          }>;
        }>;

        const flattened = results.flatMap((result) => result.markets || []);
        setSearchResults(
          flattened.slice(0, 25).map((market) => ({
            id: market.id,
            title: market.title,
            yesTokenId: market.clobTokenIds?.yes,
          }))
        );
      } catch (error) {
        console.error("Search error", error);
        setSearchError("Search failed. Try a different query.");
      } finally {
        setIsSearching(false);
      }
    }, 400);

    return () => clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    setMarketNodes((prev) =>
      prev.map((node) => {
        const snapshot = node.yesTokenId ? snapshots[node.yesTokenId] : undefined;
        if (!snapshot) {
          return node;
        }
        const mid = snapshot.midYes ?? node.pMid;
        const bid = snapshot.bestBidYes ?? node.bid;
        const ask = snapshot.bestAskYes ?? node.ask;
        const spread = snapshot.spreadYes ?? node.spread;
        const liquidityScore = snapshot.liquidityScore ?? node.liquidityScore;
        return {
          ...node,
          pMid: mid,
          bid,
          ask,
          spread,
          liquidityScore,
        };
      })
    );
  }, [snapshots]);

  const graphNodes = useMemo(() => {
    const baseNodes = marketNodes.map((node, index) => ({
      id: node.id,
      x: 120 + index * 10,
      y: 80 + index * 10,
    }));

    const simulation = forceSimulation(baseNodes)
      .force("charge", forceManyBody().strength(-120))
      .force("center", forceCenter(160, 160))
      .force(
        "link",
        forceLink(
          edges.map((edge) => ({ source: edge.from, target: edge.to }))
        )
          .id((node) => (node as GraphNode).id)
          .distance(90)
      )
      .stop();

    for (let i = 0; i < 60; i += 1) {
      simulation.tick();
    }

    return baseNodes as GraphNode[];
  }, [marketNodes, edges]);

  const impactRows = useMemo(() => {
    return marketNodes
      .map((node) => {
        const delta = propagation.deltaPByNode[node.id] ?? 0;
        return {
          id: node.id,
          title: node.title,
          pMid: node.pMid,
          pNew: propagation.pNewByNode[node.id] ?? node.pMid,
          delta,
        };
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  }, [marketNodes, propagation]);

  const handleAddMarket = (id: string, title: string, yesTokenId?: string) => {
    setAddError(null);
    if (marketNodes.length >= MAX_NODES) {
      setAddError(`Max ${MAX_NODES} markets reached.`);
      return;
    }
    setMarketNodes((prev) => {
      if (prev.some((node) => node.marketId === id)) {
        setAddError("Market already added.");
        return prev;
      }
      const snapshot = yesTokenId ? snapshots[yesTokenId] : undefined;
      const mid = snapshot?.midYes ?? 0.5;
      const bid = snapshot?.bestBidYes ?? Math.max(mid - 0.02, 0.01);
      const ask = snapshot?.bestAskYes ?? Math.min(mid + 0.02, 0.99);
      const spread = snapshot?.spreadYes ?? ask - bid;
      const liquidityScore = snapshot?.liquidityScore ?? 1.2;

      return [
        ...prev,
        {
          id: `node-${Date.now()}-${prev.length}`,
          title,
          marketId: id,
          yesTokenId,
          pMid: mid,
          bid,
          ask,
          spread,
          liquidityScore,
        },
      ];
    });
  };

  const handleRemoveMarket = (nodeId: string) => {
    setMarketNodes((prev) => prev.filter((node) => node.id !== nodeId));
    setSelectedGroup((prev) => prev.filter((id) => id !== nodeId));
    setRelationshipGroups((prev) =>
      prev.map((group) => ({
        ...group,
        nodeIds: group.nodeIds.filter((id) => id !== nodeId),
      }))
    );
  };


  return (
    <div className="min-h-screen bg-[#0b0f14] text-white px-6 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Strategy Map</h1>
          <p className="text-sm text-white/70">
            Scenario-based belief propagation (not predictive)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button className="ml-2">New Scenario</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* LEFT COLUMN */}
        <Card className="bg-[#10151c] border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Strategy Map</CardTitle>
            <Badge variant="outline" className="border-slate-700 text-white/70">
              {lastRefresh ? `Updated ${new Date(lastRefresh).toLocaleTimeString()}` : "No data"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative rounded-lg border border-slate-800 bg-[#0b0f14] p-2">
              <svg width="100%" height="320" viewBox="0 0 320 320">
                {edges.map((edge) => {
                  const from = graphNodes.find((node) => node.id === edge.from);
                  const to = graphNodes.find((node) => node.id === edge.to);
                  if (!from || !to) return null;
                  const color =
                    edge.type === "exclusive"
                      ? "#f97316"
                      : edge.type === "monotonic"
                        ? "#38bdf8"
                        : "#a78bfa";
                  return (
                    <line
                      key={edge.id}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={color}
                      strokeWidth={edgeHover === edge.id ? 2.5 : 1.3}
                      opacity={0.7}
                      onMouseEnter={() => setEdgeHover(edge.id)}
                      onMouseLeave={() => setEdgeHover(null)}
                    />
                  );
                })}
                {graphNodes.map((node) => {
                  const data = marketNodes.find((item) => item.id === node.id);
                  if (!data) return null;
                  const delta = propagation.deltaPByNode[node.id] ?? 0;
                  const color = delta > 0.01 ? "#22c55e" : delta < -0.01 ? "#ef4444" : "#94a3b8";
                  const size = Math.max(8, Math.min((data.position?.shares ?? 20) / 2, 20));
                  return (
                    <g key={node.id}>
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={size}
                        fill={color}
                        stroke={primaryAnchor === node.id ? "#facc15" : "#1e293b"}
                        strokeWidth={primaryAnchor === node.id ? 3 : 1}
                        onClick={() => setPrimaryAnchor(node.id)}
                        onMouseEnter={() =>
                          setHoverNode({
                            x: node.x,
                            y: node.y,
                            title: data.title,
                            pMid: data.pMid,
                            pNew: propagation.pNewByNode[node.id] ?? data.pMid,
                          })
                        }
                        onMouseLeave={() => setHoverNode(null)}
                      />
                    </g>
                  );
                })}
              </svg>
              {hoverNode ? (
                <div
                  className="absolute rounded-md border border-slate-700 bg-[#0b0f14] px-2 py-1 text-xs text-white shadow"
                  style={{
                    left: `${(hoverNode.x / 320) * 100}%`,
                    top: `${(hoverNode.y / 320) * 100}%`,
                    transform: "translate(-50%, -120%)",
                  }}
                >
                  <div className="font-medium">{hoverNode.title}</div>
                  <div className="text-white/70">pMid {hoverNode.pMid.toFixed(2)}</div>
                  <div className="text-white/70">pNew {hoverNode.pNew.toFixed(2)}</div>
                </div>
              ) : null}
              {edgeHover ? (
                <div className="text-xs text-slate-300 mt-2">
                  Edge: {edges.find((edge) => edge.id === edgeHover)?.type} (weight {edges.find((edge) => edge.id === edgeHover)?.weight})
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label className="text-white">Add markets (search)</Label>
              <Input
                placeholder="Search Polymarket markets"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {isSearching ? (
                <div className="text-xs text-white/60">Searching...</div>
              ) : null}
              {searchError ? (
                <div className="text-xs text-red-300">{searchError}</div>
              ) : null}
              {addError ? (
                <div className="text-xs text-red-300">{addError}</div>
              ) : null}
              {searchResults.length > 0 ? (
                <div className="border border-slate-800 rounded-md divide-y divide-slate-800">
                  {searchResults.map((market) => (
                    <button
                      key={market.id}
                      className="w-full text-left px-3 py-2 text-sm text-white hover:bg-slate-800"
                      onClick={() =>
                        handleAddMarket(market.id, market.title, market.yesTokenId)
                      }
                    >
                      {market.title}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label className="text-white">Add market by YES</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="YES token ID"
                  value={manualId}
                  onChange={(event) => setManualId(event.target.value)}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!manualId.trim()) return;
                    handleAddMarket(
                      manualId.trim(),
                      `Market ${manualId.trim()}`,
                      manualId.trim()
                    );
                    setManualId("");
                  }}
                >
                  Add
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-white">Selected markets</Label>
              <div className="space-y-2">
                {marketNodes.map((node) => (
                  <div key={node.id} className="border border-slate-800 rounded-md p-3 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">{node.title}</p>
                        <p className="text-xs text-white/70">
                          {node.marketId}
                          {node.yesTokenId ? ` · YES ${node.yesTokenId}` : ""}
                        </p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handleRemoveMarket(node.id)}>
                        Remove
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-white/70">
                      <div>pMid: {node.pMid.toFixed(2)}</div>
                      <div>pNew: {(propagation.pNewByNode[node.id] ?? node.pMid).toFixed(2)}</div>
                      <div>
                        Δp:{" "}
                        <span
                          className={(propagation.deltaPByNode[node.id] ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"}
                        >
                          {(propagation.deltaPByNode[node.id] ?? 0) >= 0 ? "+" : ""}
                          {(propagation.deltaPByNode[node.id] ?? 0).toFixed(3)}
                        </span>
                      </div>
                      <div>Liquidity: {node.liquidityScore.toFixed(2)}</div>
                      <div>Bid: {node.bid.toFixed(2)}</div>
                      <div>Ask: {node.ask.toFixed(2)}</div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <div className="col-span-2">
                        <Label className="text-xs text-white/70">Position side</Label>
                        <div className="flex gap-2">
                          {(["YES", "NO"] as const).map((side) => (
                            <Button
                              key={side}
                              variant={node.position?.side === side ? "default" : "outline"}
                              size="sm"
                              onClick={() => {
                                setMarketNodes((prev) =>
                                  prev.map((item) =>
                                    item.id === node.id
                                      ? {
                                          ...item,
                                          position: {
                                            side,
                                            shares: item.position?.shares ?? 50,
                                            entryPrice: item.position?.entryPrice ?? item.pMid,
                                            useVwap: item.position?.useVwap ?? false,
                                          },
                                        }
                                      : item
                                  )
                                );
                              }}
                            >
                              {side}
                            </Button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs text-white/70">Shares</Label>
                        <Input
                          type="number"
                          value={node.position?.shares ?? 0}
                          onChange={(event) => {
                            const value = Number(event.target.value || 0);
                            setMarketNodes((prev) =>
                              prev.map((item) =>
                                item.id === node.id
                                  ? {
                                      ...item,
                                      position: item.position
                                        ? { ...item.position, shares: value }
                                        : {
                                            side: "YES",
                                            shares: value,
                                            entryPrice: item.pMid,
                                          },
                                    }
                                  : item
                              )
                            );
                          }}
                        />
                      </div>
                      <div>
                        <Label className="text-xs text-white/70">Entry</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={node.position?.entryPrice ?? node.pMid}
                          onChange={(event) => {
                            const value = Number(event.target.value || 0);
                            setMarketNodes((prev) =>
                              prev.map((item) =>
                                item.id === node.id
                                  ? {
                                      ...item,
                                      position: item.position
                                        ? { ...item.position, entryPrice: value }
                                        : {
                                            side: "YES",
                                            shares: 0,
                                            entryPrice: value,
                                          },
                                    }
                                  : item
                              )
                            );
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={node.position?.useVwap ?? false}
                        onCheckedChange={(checked) => {
                          setMarketNodes((prev) =>
                            prev.map((item) =>
                              item.id === node.id
                                ? {
                                    ...item,
                                    position: item.position
                                      ? { ...item.position, useVwap: checked }
                                      : {
                                          side: "YES",
                                          shares: 0,
                                          entryPrice: item.pMid,
                                          useVwap: checked,
                                        },
                                  }
                                : item
                            )
                          );
                        }}
                      />
                      <span className="text-xs text-white/70">Use VWAP</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedGroup.includes(node.id)}
                        onChange={(event) => {
                          setSelectedGroup((prev) =>
                            event.target.checked
                              ? [...prev, node.id]
                              : prev.filter((id) => id !== node.id)
                          );
                        }}
                      />
                      <span className="text-xs text-white/70">Mark for exclusive group</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <select
                  className="bg-[#0b0f14] border border-slate-800 text-xs px-2 py-1 rounded"
                  value={groupType}
                  onChange={(event) =>
                    setGroupType(event.target.value as "exclusive" | "monotonic" | "thematic")
                  }
                >
                  <option value="exclusive">Exclusive</option>
                  <option value="monotonic">Monotonic</option>
                  <option value="thematic">Thematic</option>
                </select>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (selectedGroup.length < 2) return;
                    setRelationshipGroups((prev) => [
                      ...prev,
                      {
                        id: `group-${Date.now()}`,
                        nodeIds: selectedGroup,
                        type: groupType,
                      },
                    ]);
                    setSelectedGroup([]);
                  }}
                >
                  Create group
                </Button>
              </div>
              {relationshipGroups.length > 0 ? (
                <div className="space-y-2">
                  {relationshipGroups.map((group) => (
                    <div key={group.id} className="flex items-center justify-between text-xs text-white/70">
                      <span>
                        Group ({group.type}) · {group.nodeIds.length} nodes
                      </span>
                      <select
                        className="bg-transparent border border-slate-700 text-xs px-2 py-1 rounded"
                        value={group.type}
                        onChange={(event) => {
                          const nextType = event.target.value as
                            | "exclusive"
                            | "monotonic"
                            | "thematic";
                          setRelationshipGroups((prev) =>
                            prev.map((item) =>
                              item.id === group.id ? { ...item, type: nextType } : item
                            )
                          );
                        }}
                      >
                        <option value="exclusive">Exclusive</option>
                        <option value="monotonic">Monotonic</option>
                        <option value="thematic">Thematic</option>
                      </select>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* MIDDLE COLUMN */}
        <Card className="bg-[#10151c] border-slate-800">
          <CardHeader>
            <CardTitle className="text-white">External Factors</CardTitle>
            <p className="text-xs text-white/70">
              Scenario-based shock
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {factors.map((factor) => {
                const preset = presetMetaById.get(factor.id);
                const presetSeverityPct = preset ? Math.round(preset.presetSeverity * 100) : null;

                return (
                  <button
                    key={factor.id}
                    className={cn(
                      "w-full text-left border border-slate-800 rounded-md p-3 space-y-1 hover:bg-slate-800",
                      selectedFactorIds.includes(factor.id) && "bg-slate-900"
                    )}
                    onClick={() => {
                      setSelectedFactorIds((prev) => {
                        const isSelected = prev.includes(factor.id);
                        const next = isSelected
                          ? prev.filter((id) => id !== factor.id)
                          : [...prev, factor.id];

                        // If user is selecting a single preset, snap severity to its recommended value.
                        if (!isSelected && next.length === 1 && preset) {
                          setSeverity(preset.presetSeverity);
                        }

                        return next;
                      });
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-white">{factor.name}</span>
                      <Badge variant="outline" className="border-slate-700 text-white/70">
                        {factor.category}
                      </Badge>
                    </div>
                    <p className="text-xs text-white/70">{factor.description}</p>
                    <p className="text-xs text-white/60">
                      {factor.strength}
                    </p>
                  </button>
                );
              })}
            </div>

            <div>
              <Label className="text-white">Severity</Label>
              <Slider
                value={[Math.round(severity * 100)]}
                onValueChange={(value) => setSeverity((value[0] ?? 0) / 100)}
                max={100}
                step={1}
              />
              <div className="text-xs text-white/60 mt-1">{Math.round(severity * 100)}%</div>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={() => setActiveFactorIds(selectedFactorIds)}
                disabled={selectedFactorIds.length === 0}
              >
                Apply Shock(s)
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setActiveFactorIds([]);
                  setSelectedFactorIds([]);
                  setSeverity(0.35);
                }}
              >
                Reset
              </Button>
            </div>

            <div className="text-xs text-white/60">
              Last updated: {lastRefresh ? new Date(lastRefresh).toLocaleTimeString() : "N/A"}
            </div>
          </CardContent>
        </Card>

        {/* RIGHT COLUMN */}
        <Card className="bg-[#10151c] border-slate-800">
          <CardHeader>
            <CardTitle>Impact Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="impact">
              <TabsList className="grid grid-cols-1">
                <TabsTrigger value="impact">Impact</TabsTrigger>
              </TabsList>

              <TabsContent value="impact" className="mt-4">
                <div className="mb-4">
                  <div className="text-xs text-white/70 mb-2">
                    Before vs After Shock (scenario)
                  </div>
                  <div className="relative rounded-md border border-slate-800 bg-[#0b0f14] p-3">
                    <svg width="100%" height="160" viewBox="0 0 520 160">
                      <line x1={20} y1={130} x2={500} y2={130} stroke="#1f2937" strokeWidth={1} />
                      <line x1={20} y1={20} x2={20} y2={130} stroke="#1f2937" strokeWidth={1} />
                      {(() => {
                        const rows = impactRows.slice(0, 10);
                        const toY = (value: number) => {
                          const clamped = Math.max(0.01, Math.min(0.99, value));
                          return 130 - clamped * 100;
                        };
                        const midPath = rows
                          .map((row, index) => {
                            const x = 20 + index * 48;
                            return `${index === 0 ? "M" : "L"} ${x} ${toY(row.pMid)}`;
                          })
                          .join(" ");
                        const newPath = rows
                          .map((row, index) => {
                            const x = 20 + index * 48;
                            return `${index === 0 ? "M" : "L"} ${x} ${toY(row.pNew)}`;
                          })
                          .join(" ");

                        return (
                          <>
                            <path d={midPath} fill="none" stroke="#38bdf8" strokeWidth={2} />
                            <path d={newPath} fill="none" stroke="#22c55e" strokeWidth={2} />
                            {rows.map((row, index) => {
                              const x = 20 + index * 48;
                              const yMid = toY(row.pMid);
                              const yNew = toY(row.pNew);
                              return (
                                <g key={row.id}>
                                  <circle
                                    cx={x}
                                    cy={yMid}
                                    r={3}
                                    fill="#38bdf8"
                                    onMouseEnter={() =>
                                      setHoverPoint({ x, y: yMid, title: row.title, pMid: row.pMid, pNew: row.pNew })
                                    }
                                    onMouseLeave={() => setHoverPoint(null)}
                                  />
                                  <circle
                                    cx={x}
                                    cy={yNew}
                                    r={3}
                                    fill="#22c55e"
                                    onMouseEnter={() =>
                                      setHoverPoint({ x, y: yNew, title: row.title, pMid: row.pMid, pNew: row.pNew })
                                    }
                                    onMouseLeave={() => setHoverPoint(null)}
                                  />
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                    {hoverPoint ? (
                      <div
                        className="absolute rounded-md border border-slate-700 bg-[#0b0f14] px-2 py-1 text-xs text-white shadow"
                        style={{
                          left: `${(hoverPoint.x / 520) * 100}%`,
                          top: `${(hoverPoint.y / 160) * 100}%`,
                          transform: "translate(-50%, -120%)",
                        }}
                      >
                        <div className="font-medium">{hoverPoint.title}</div>
                        <div className="text-white/70">pMid {hoverPoint.pMid.toFixed(2)}</div>
                        <div className="text-white/70">pNew {hoverPoint.pNew.toFixed(2)}</div>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-4 text-xs text-white/70">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-sky-400" /> pMid
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" /> pNew
                      </div>
                    </div>
                  </div>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-white">Market</TableHead>
                      <TableHead className="text-white">pMid</TableHead>
                      <TableHead className="text-white">pNew</TableHead>
                      <TableHead className="text-white">Δp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {impactRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="text-xs text-white">{row.title}</TableCell>
                        <TableCell className="text-white">{row.pMid.toFixed(2)}</TableCell>
                        <TableCell className="text-white">{row.pNew.toFixed(2)}</TableCell>
                        <TableCell className={row.delta >= 0 ? "text-emerald-400" : "text-red-400"}>
                          {row.delta >= 0 ? "+" : ""}
                          {row.delta.toFixed(3)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TabsContent>


            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}