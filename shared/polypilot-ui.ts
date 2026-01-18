// Chat and Thread Types
export interface ChatThreadSummary {
  id: string;
  title: string;
  updatedAt: Date;
  messageCount?: number;
  tokenSavings?: number;
}

export interface UIMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: Date;
  clickers?: Clicker[];
  attachments?: Attachment[];
}

export interface Clicker {
  id: string;
  label: string;
  actionType:
    | "market_view"
    | "add_strategy"
    | "fetch_data"
    | "open_source"
    | "explore";
  payload?: Record<string, any>;
}

export interface Attachment {
  id: string;
  type: "image" | "chart" | "market_results" | "pipeline_trace";
  content: any;
}

// Market Types
export interface MarketSummary {
  marketId: string;
  title: string;
  ticker?: string;
  volume?: number;
  liquidity?: number;
  yesPrice?: number;
  noPrice?: number;
  endDate?: Date;
  tags?: string[];
  category?: string;
  eventId?: string; // For grouping markets by event
  eventTitle?: string; // Event title for display
  closed?: boolean; // Whether the market is closed/resolved
}

// Source Types
export interface SourceSummary {
  id: string;
  title: string;
  publisher?: string;
  publishedAt?: Date;
  url: string;
  stance?: "bullish" | "bearish" | "neutral";
  sentiment?: "positive" | "negative" | "neutral";
  snippet?: string;
}

// Pipeline Types
export interface PipelineStep {
  id: string;
  label: string;
  status: "queued" | "running" | "ok" | "error";
  detail?: string;
  duration?: number;
}

// Graph Types
export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphNode {
  id: string;
  label: string;
  type: "market" | "source" | "indicator" | "trade";
  value?: number;
  color?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  weight?: number;
  label?: string;
}

// Strategy Types
export interface StrategyLeg {
  id: string;
  marketId: string;
  outcome: string;
  side: "BUY" | "SELL";
  shares: number;
  entryPrice?: number;
}

export interface StrategyDraft {
  id: string;
  title?: string;
  legs: StrategyLeg[];
  triggers?: TriggerRule[];
  createdAt: Date;
}

export interface TriggerRule {
  id: string;
  if: string;
  then: string;
}

// Dossier Types
export interface Dossier {
  id: string;
  marketId: string;
  timeline?: TimelineEntry[];
  resolutionRisk?: {
    score: number;
    checklist: string[];
  };
  rulesToTrade?: RuleToTrade[];
  unknowns?: string[];
}

export interface TimelineEntry {
  date: Date;
  event: string;
  impact: "high" | "medium" | "low";
}

export interface RuleToTrade {
  trigger: string;
  source: string;
  deadline: Date;
  exceptions?: string[];
}

// Artifact Types
export interface Artifact {
  id: string;
  name: string;
  type: "strategy" | "analysis" | "dossier" | "source_list";
  createdAt: Date;
  tokenSavings?: number;
  linkedMarkets?: string[];
  content?: any;
}

// Analysis Types
export interface AnalysisPanel {
  id: string;
  title: string;
  type:
    | "microstructure"
    | "trend"
    | "relationships"
    | "inefficiency"
    | "recommendations";
  data?: any;
  status?: "loading" | "ready" | "error";
}
