import { useMemo, useRef, useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChatShell } from "@/components/ChatShell";
import { ChatSidebar } from "@/components/ChatSidebar";
import { ChatThread } from "@/components/ChatThread";
import { Button } from "@/components/ui/button";
import { LegendPanel } from "@/components/RightTerminal/LegendPanel";
import { ContextWalletDrawer } from "@/components/ContextWalletDrawer";
import { UIMessage, MarketSummary, ChatThreadSummary } from "@shared/polypilot-ui";
import { Market, Article, Thesis } from "@/lib/types";
import {
  addMessage,
  addTokenSavings,
  createChat,
  deleteChat,
  getChat,
  getChatSummary,
  listChats,
  listMessages,
} from "@/lib/api/chats";

type SearchResult = {
  eventId: string;
  eventTitle: string;
  score: number;
  topMarket: {
    id: string;
    title: string;
    probability: number;
    volume: string;
  } | null;
  markets: Market[];
};

export function ChatbotThread() {
  const { chatId } = useParams<{ chatId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [threads, setThreads] = useState<
    Array<ChatThreadSummary & { tokenSavings?: number }>
  >([]);
  const [threadTitle, setThreadTitle] = useState<string | undefined>(undefined);
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<SearchResult | null>(null);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null); // Track which event is expanded
  const [strategyMarkets, setStrategyMarkets] = useState<Market[]>([]); // Cart/strategy markets
  const [showAnalysis, setShowAnalysis] = useState(false); // Control analysis panel visibility
  const [articles, setArticles] = useState<Article[]>([]);
  const [compressionMetrics, setCompressionMetrics] = useState<{
    tokensBefore: number;
    tokensAfter: number;
    saved: number;
  } | null>(null);
  const [thesis, setThesis] = useState<Thesis | null>(null);
  const [insightGraph, setInsightGraph] = useState<any>(null);
  const [loadingResearch, setLoadingResearch] = useState(false);
  const [loadingGraph, setLoadingGraph] = useState(false);
  const [isContextWalletOpen, setIsContextWalletOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const lastTokenSavingsRef = useRef(0);
  const [totalTokensSaved, setTotalTokensSaved] = useState(0);

  const walletArtifacts = useMemo(
    () =>
      threads.map((thread: any) => ({
        id: `chat-${thread.id}`,
        name: thread.title,
        type: "analysis" as const,
        createdAt: thread.updatedAt,
        tokenSavings: thread.tokenSavings || 0,
        linkedMarkets: [],
      })),
    [threads],
  );

  const refreshThreads = async () => {
    try {
      const data = await listChats();
      setThreads(data);
    } catch {
      setThreads([]);
    }
  };

  const refreshSummary = async () => {
    try {
      const summary = await getChatSummary();
      setTotalTokensSaved(summary.totalTokensSaved);
    } catch {
      setTotalTokensSaved(0);
    }
  };

  const loadThread = async (id: string) => {
    try {
      const thread = await getChat(id);
      setThreadTitle(thread.title);
    } catch {
      setThreadTitle(undefined);
    }
  };

  // Initialize messages
  useEffect(() => {
    if (!chatId) return;
    refreshThreads();
    refreshSummary();
    loadThread(chatId);
    (async () => {
      try {
        const existing = await listMessages(chatId);
        setMessages(existing);
      } catch {
        setMessages([]);
      }
    })();

    if (location.state?.initialMessage) {
      const initialMessage = location.state.initialMessage;
      handleSearch(initialMessage);
    }
  }, [chatId, location.state]);

  useEffect(() => {
    lastTokenSavingsRef.current = 0;
  }, [chatId]);

  const persistMessage = async (message: UIMessage) => {
    if (!chatId) return;
    try {
      await addMessage(chatId, message);
      refreshThreads();
      refreshSummary();
    } catch {
      // Ignore persistence errors for now.
    }
  };

  const handleSearch = async (query: string) => {
    if (!query.trim()) return;
    
    const userMessage: UIMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: query.trim(),
      createdAt: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    persistMessage(userMessage);
    setIsLoading(true);

    const placeholderId = `assistant-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: placeholderId,
        role: "assistant",
        text: "Searching Polymarket and ranking the most relevant markets...",
        createdAt: new Date(),
      },
    ]);

    try {
      const response = await fetch("/api/chatbot-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      
      if (!response.ok) {
        throw new Error("Search failed");
      }
      
      const data = await response.json();
      const results = (data.results || []) as SearchResult[];
      
      // Map all markets from all events into a single flat list of summaries
      // MarketResultsCard will group them by eventId
      const marketSummaries: MarketSummary[] = results.flatMap((result) => 
        result.markets.map((m) => {
          // Robust volume parsing: handle strings with $, commas, or scientific notation
          const rawVolume = String(m.volume || "0");
          const cleanedVolume = rawVolume.replace(/[^\d.-]/g, "");
          const volumeNum = parseFloat(cleanedVolume) || 0;
          
          return {
            marketId: m.id,
            title: m.title,
            yesPrice: m.yesPrice,
            noPrice: m.noPrice,
            volume: volumeNum,
            endDate: m.resolution ? new Date(m.resolution) : undefined,
            eventId: result.eventId || m.eventId,
            eventTitle: result.eventTitle,
            closed: m.closed,
          };
        })
      );

      const assistantMessage: UIMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        text: `Found ${results.length} market clusters for "${query}". Click on a ticker to expand and see the top bets.`,
        createdAt: new Date(),
        attachments: [
          {
            id: `att-${Date.now()}`,
            type: "market_results" as const,
            content: {
              markets: marketSummaries,
              fullResults: results,
              fullMarkets: results.flatMap((r) => r.markets),
              expandedEventId: null,
            },
          },
        ],
      };

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === placeholderId
            ? assistantMessage
            : msg
        )
      );
      persistMessage(assistantMessage);
      
      if (results.length > 0 && results[0].topMarket) {
        const firstMarket = results[0].markets.find((m) => m.id === results[0].topMarket!.id) || results[0].markets[0];
        setSelectedEvent(results[0]);
        setSelectedMarket(firstMarket);
      }
    } catch (error) {
      const errorMessage: UIMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        text: "Could not complete the search. Try another query.",
        createdAt: new Date(),
      };
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === placeholderId
            ? errorMessage
            : msg
        )
      );
      persistMessage(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = (text: string) => {
    handleSearch(text);
  };

  const handleClickerClick = (
    clickerId: string,
    payload?: Record<string, any>,
  ) => {
    if (payload?.marketId) {
      // Find the market from selected event or search results
      const market = selectedEvent?.markets.find((m) => m.id === payload.marketId);
      if (market) {
        setSelectedMarket(market);
      }
    }
  };

  const handleSelectMarket = (market: Market) => {
    setSelectedMarket(market);
    // Find the event that contains this market
    if (selectedEvent && selectedEvent.markets.some((m) => m.id === market.id)) {
      // Already have the right event selected
    } else {
      // Try to find the event from messages
      // This is a fallback - ideally we'd track all events
    }
  };

  const handleToggleEventExpansion = (eventId: string, allResults: SearchResult[]) => {
    const newExpandedId = expandedEventId === eventId ? null : eventId;
    setExpandedEventId(newExpandedId);
    
    // Update any message that has a market_results attachment
    setMessages((prev) =>
      prev.map((msg) => {
        const hasMarketResults = msg.attachments?.some(att => att.type === "market_results");
        
        if (!hasMarketResults) return msg;

        return {
          ...msg,
          attachments: msg.attachments?.map(att => {
            if (att.type !== "market_results") return att;
            return {
              ...att,
              content: {
                ...att.content,
                expandedEventId: newExpandedId,
              },
            };
          }),
        };
      })
    );

    // Find and set the event
    if (newExpandedId) {
      const event = allResults.find((r) => r.eventId === eventId);
      if (event) {
        setSelectedEvent(event);
      }
    }
  };

  const handleAddToStrategy = (marketId: string, allResults: SearchResult[]) => {
    // Find the market in all results
    for (const result of allResults) {
      const market = result.markets.find((m) => m.id === marketId);
      if (market) {
        // Check if already in strategy
        if (!strategyMarkets.some((m) => m.id === marketId)) {
          setStrategyMarkets((prev) => [...prev, market]);
        }
        break;
      }
    }
  };

  const handleRemoveFromStrategy = (marketId: string) => {
    setStrategyMarkets((prev) => prev.filter((m) => m.id !== marketId));
  };

  const handleFetchResearch = async () => {
    if (!selectedMarket) return;
    setLoadingResearch(true);
    setArticles([]);
    setCompressionMetrics(null);
    setThesis(null);
    setInsightGraph(null);

    try {
      const newsResponse = await fetch("/api/fetch-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: selectedMarket.title,
          domain: "news",
          limit: 20,
        }),
      });

      if (!newsResponse.ok) throw new Error("Failed to fetch news");
      const newsData = await newsResponse.json();
      const fetchedArticles: Article[] = newsData.articles || [];
      setArticles(fetchedArticles);

      if (fetchedArticles.length > 0) {
        const combinedText = fetchedArticles
          .map((a) => `Title: ${a.title}\n${a.fullContent || a.description || ""}`)
          .join("\n\n---\n\n");

        const compressResponse = await fetch("/api/compress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: combinedText, aggressiveness: 0.7 }),
        });

        if (compressResponse.ok) {
          const compressData = await compressResponse.json();
          setCompressionMetrics({
            tokensBefore: compressData.tokensBefore || 0,
            tokensAfter: compressData.tokensAfter || 0,
            saved: compressData.saved || 0,
          });
        }
      }
    } catch (error) {
      // Ignore errors and render what we have.
    } finally {
      setLoadingResearch(false);
    }
  };

  useEffect(() => {
    if (!chatId || !compressionMetrics) return;
    const saved = Math.max(0, compressionMetrics.tokensBefore - compressionMetrics.tokensAfter);
    const delta = saved - lastTokenSavingsRef.current;
    if (delta <= 0) return;
    lastTokenSavingsRef.current = saved;
    addTokenSavings(chatId, delta)
      .then(() => {
        refreshThreads();
        refreshSummary();
      })
      .catch(() => {
        // Ignore.
      });
  }, [chatId, compressionMetrics]);

  const handleGenerateThesis = async () => {
    if (!selectedMarket || articles.length === 0) return;

    try {
      const compressedTexts = articles.map((a) => {
        if (a.fullContent && a.fullContent.length > 100) {
          return `${a.title}\n\n${a.fullContent}`;
        }
        return a.title;
      });

      const response = await fetch("/api/generate-thesis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          market: selectedMarket,
          compressedArticles: compressedTexts,
          domain: "news",
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setThesis(data as Thesis);
      }
    } catch {
      // Ignore.
    }
  };

  const handleGenerateGraph = async () => {
    if (!selectedMarket || articles.length === 0) return;
    setLoadingGraph(true);

    try {
      const combinedText = articles
        .map((a) => `Title: ${a.title}\n${a.fullContent || a.description || ""}`)
        .join("\n\n---\n\n");

      const compressResponse = await fetch("/api/compress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: combinedText, aggressiveness: 0.8 }),
      });

      let compressedContext = combinedText;
      if (compressResponse.ok) {
        const compressData = await compressResponse.json();
        compressedContext = compressData.compressed || combinedText;
      }

      const graphResponse = await fetch("/api/insight-graph", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          market: selectedMarket,
          compressedContext,
        }),
      });

      if (graphResponse.ok) {
        const graphData = await graphResponse.json();
        setInsightGraph(graphData);
      }
    } catch {
      // Ignore.
    } finally {
      setLoadingGraph(false);
    }
  };

  // Convert Market to MarketSummary for LegendPanel
  const selectedMarketSummary: MarketSummary | undefined = selectedMarket
    ? {
        marketId: selectedMarket.id,
        title: selectedMarket.title,
        yesPrice: selectedMarket.yesPrice,
        noPrice: selectedMarket.noPrice,
        volume: parseFloat(selectedMarket.volume.replace(/[^0-9.]/g, "")) || 0,
        endDate: selectedMarket.resolution ? new Date(selectedMarket.resolution) : undefined,
        closed: selectedMarket.closed,
      }
    : undefined;

  return (
    <>
      <Link to="/strategy-map" className="fixed top-6 right-6 z-50">
        <Button className="gap-2">Strategy Map</Button>
      </Link>
      {showAnalysis ? (
        // Full-width analysis view
        <div className="flex h-screen w-full bg-background">
          {/* Left Sidebar */}
          <div className="w-64 border-r border-border bg-sidebar flex flex-col">
            <ChatSidebar
              threads={threads}
              selectedThreadId={chatId}
              onNewChat={async () => {
                try {
                  const thread = await createChat();
                  refreshThreads();
                  refreshSummary();
                  navigate(`/chatbot/${thread.id}`);
                } catch {
                  // Ignore.
                }
              }}
              onDeleteThread={async (id) => {
                try {
                  await deleteChat(id);
                  refreshThreads();
                  refreshSummary();
                } catch {
                  // Ignore.
                }
              }}
              onOpenContextWallet={() => setIsContextWalletOpen(true)}
            />
          </div>
          {/* Analysis Panel - Full Width */}
          <div className="flex-1 border-l border-border bg-card flex flex-col overflow-hidden">
            <LegendPanel
              selectedMarket={selectedMarketSummary}
              fullMarket={selectedMarket || undefined}
              strategyMarkets={strategyMarkets}
              defaultTab="analysis"
              onClose={() => setShowAnalysis(false)}
              onTabChange={(tab) => {
                // Handle tab changes if needed
              }}
            />
          </div>
        </div>
      ) : (
      <ChatShell
        layout="three-col"
        sidebar={
          <ChatSidebar
            threads={threads}
            selectedThreadId={chatId}
            onNewChat={async () => {
              try {
                const thread = await createChat();
                refreshThreads();
                refreshSummary();
                navigate(`/chatbot/${thread.id}`);
              } catch {
                // Ignore.
              }
            }}
            onDeleteThread={async (id) => {
              try {
                await deleteChat(id);
                refreshThreads();
                refreshSummary();
              } catch {
                // Ignore.
              }
            }}
            onOpenContextWallet={() => setIsContextWalletOpen(true)}
          />
        }
        main={
          <ChatThread
            messages={messages}
            onSendMessage={handleSendMessage}
            onClickerClick={handleClickerClick}
              onSelectMarket={handleSelectMarket}
              onToggleEventExpansion={handleToggleEventExpansion}
              onAddToStrategy={handleAddToStrategy}
              onRemoveFromStrategy={handleRemoveFromStrategy}
              strategyMarkets={strategyMarkets}
              onShowAnalysis={() => setShowAnalysis(true)}
            isLoading={isLoading}
            title={threadTitle}
          />
        }
          rightPanel={null}
        />
      )}

      <ContextWalletDrawer
        isOpen={isContextWalletOpen}
        onOpenChange={setIsContextWalletOpen}
        artifacts={walletArtifacts}
        totalTokensSaved={totalTokensSaved}
        onOpenArtifact={(id) => {
          console.log("Opening artifact:", id);
        }}
        onExportArtifact={(id) => {
          console.log("Exporting artifact:", id);
        }}
      />
    </>
  );
}

export default ChatbotThread;
