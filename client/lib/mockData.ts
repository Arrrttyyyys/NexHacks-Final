import {
  MarketSummary,
  SourceSummary,
  PipelineStep,
  GraphData,
  StrategyDraft,
  StrategyLeg,
  TriggerRule,
  Dossier,
} from "@shared/polypilot-ui";

// Mock Markets
export const mockMarkets: MarketSummary[] = [
  {
    marketId: "market-1",
    title: "Will Trump win 2024 election?",
    ticker: "TRUMP24",
    volume: 850000,
    liquidity: 2.1,
    yesPrice: 0.62,
    noPrice: 0.38,
    endDate: new Date("2024-11-05"),
    tags: ["politics", "us-election", "2024"],
    category: "Politics",
  },
  {
    marketId: "market-2",
    title: "Bitcoin above $50K by end of 2024?",
    ticker: "BTC50K",
    volume: 1200000,
    liquidity: 3.5,
    yesPrice: 0.75,
    noPrice: 0.25,
    endDate: new Date("2024-12-31"),
    tags: ["crypto", "bitcoin", "price"],
    category: "Crypto",
  },
  {
    marketId: "market-3",
    title: "Will the Fed cut rates in 2024?",
    ticker: "FEDCUT",
    volume: 550000,
    liquidity: 1.8,
    yesPrice: 0.68,
    noPrice: 0.32,
    endDate: new Date("2024-12-15"),
    tags: ["economics", "fed", "rates"],
    category: "Economics",
  },
  {
    marketId: "market-4",
    title: "Apple stock above $200 by Q1 2025?",
    ticker: "AAPL200",
    volume: 420000,
    liquidity: 1.2,
    yesPrice: 0.58,
    noPrice: 0.42,
    endDate: new Date("2025-03-31"),
    tags: ["tech", "stocks", "apple"],
    category: "Tech",
  },
  {
    marketId: "market-5",
    title: "Breaking News: Major vaccine breakthrough expected",
    ticker: "VACCINE",
    volume: 180000,
    liquidity: 0.9,
    yesPrice: 0.45,
    noPrice: 0.55,
    endDate: new Date("2024-12-01"),
    tags: ["health", "science", "breaking"],
    category: "Breaking News",
  },
];

// Mock Sources
export const mockSources: SourceSummary[] = [
  {
    id: "source-1",
    title: "Election Model Shows Trump at 65% Probability",
    publisher: "The Dispatch",
    publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    url: "https://example.com/article-1",
    stance: "neutral",
    sentiment: "neutral",
    snippet:
      "Advanced statistical model incorporating polling data and historical trends...",
  },
  {
    id: "source-2",
    title: "Market Crash Risk: Fed Tightening Cycle Continues",
    publisher: "Bloomberg",
    publishedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
    url: "https://example.com/article-2",
    stance: "bearish",
    sentiment: "negative",
    snippet:
      "Federal Reserve maintains hawkish stance despite economic headwinds...",
  },
  {
    id: "source-3",
    title: "Bitcoin Rally Accelerates on Institutional Adoption",
    publisher: "CoinDesk",
    publishedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
    url: "https://example.com/article-3",
    stance: "bullish",
    sentiment: "positive",
    snippet:
      "Major institutional players entering crypto markets at record levels...",
  },
  {
    id: "source-4",
    title: "Tech Earnings Beat Expectations Across the Board",
    publisher: "TechCrunch",
    publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    url: "https://example.com/article-4",
    stance: "bullish",
    sentiment: "positive",
    snippet:
      "Q3 earnings season shows strong growth in cloud and AI segments...",
  },
];

// Mock Pipeline Steps
export const mockPipelineSteps: PipelineStep[] = [
  {
    id: "step-1",
    label: "Parse Query",
    status: "ok",
    duration: 0.2,
  },
  {
    id: "step-2",
    label: "Search Markets",
    status: "ok",
    duration: 1.5,
  },
  {
    id: "step-3",
    label: "Fetch Sources",
    status: "ok",
    duration: 2.3,
  },
  {
    id: "step-4",
    label: "Analyze Sentiment",
    status: "ok",
    duration: 0.8,
  },
  {
    id: "step-5",
    label: "Generate Insights",
    status: "running",
    duration: 0.5,
  },
];

// Mock Graph Data
export const mockGraphData: GraphData = {
  nodes: [
    { id: "trump", label: "Trump Election", type: "market", value: 0.62 },
    { id: "polls", label: "Polling Data", type: "source", color: "#3b82f6" },
    { id: "economy", label: "Economy Index", type: "indicator" },
    { id: "sentiment", label: "Social Sentiment", type: "indicator" },
    { id: "trade-1", label: "Long Trump", type: "trade" },
  ],
  edges: [
    { id: "e1", source: "polls", target: "trump", weight: 0.8 },
    { id: "e2", source: "economy", target: "trump", weight: 0.6 },
    { id: "e3", source: "sentiment", target: "trump", weight: 0.7 },
    { id: "e4", source: "trump", target: "trade-1", weight: 0.9 },
  ],
};

// Mock Strategy
export const mockStrategy: StrategyDraft = {
  id: "strategy-1",
  title: "Trump Election Long",
  legs: [
    {
      id: "leg-1",
      marketId: "market-1",
      outcome: "Trump Wins",
      side: "BUY",
      shares: 100,
      entryPrice: 0.62,
    },
    {
      id: "leg-2",
      marketId: "market-3",
      outcome: "Fed Cuts Rates",
      side: "SELL",
      shares: 50,
    },
  ],
  triggers: [
    {
      id: "trigger-1",
      if: "Trump polling above 70%",
      then: "Increase position to 150 shares",
    },
    {
      id: "trigger-2",
      if: "Market close",
      then: "Take profit at 75% yes",
    },
  ],
  createdAt: new Date(),
};

// Mock Dossier
export const mockDossier: Dossier = {
  id: "dossier-1",
  marketId: "market-1",
  timeline: [
    {
      date: new Date("2024-08-01"),
      event: "Primary Election Results Released",
      impact: "high",
    },
    {
      date: new Date("2024-10-01"),
      event: "First Debate",
      impact: "high",
    },
    {
      date: new Date("2024-11-05"),
      event: "General Election",
      impact: "high",
    },
  ],
  resolutionRisk: {
    score: 8,
    checklist: [
      "Clear winner declared",
      "No legal challenges",
      "Official certification",
    ],
  },
  rulesToTrade: [
    {
      trigger: "Polls within 3 points",
      source: "FiveThirtyEight",
      deadline: new Date("2024-10-15"),
      exceptions: ["If major scandal breaks"],
    },
  ],
  unknowns: [
    "Third-party candidate impact",
    "Voter turnout rates",
    "Late-breaking news effect",
  ],
};

export function getMarket(marketId: string): MarketSummary | undefined {
  return mockMarkets.find((m) => m.marketId === marketId);
}

export function getMarketsByCategory(category: string): MarketSummary[] {
  return mockMarkets.filter((m) => m.category === category);
}

export function getRelatedSources(marketId: string): SourceSummary[] {
  // Return first 3 sources as related
  return mockSources.slice(0, 3);
}
