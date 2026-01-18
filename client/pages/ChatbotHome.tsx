import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChatShell } from "@/components/ChatShell";
import { ChatSidebar } from "@/components/ChatSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ContextWalletDrawer } from "@/components/ContextWalletDrawer";
import { Sparkles, ArrowRight } from "lucide-react";
import { createChat, getChatSummary, listChats } from "@/lib/api/chats";
import { ChatThreadSummary } from "@shared/polypilot-ui";

const presetCategories = [
  {
    name: "Sports",
    description: "Sports events & outcomes",
    color: "from-blue-500 to-blue-600",
  },
  {
    name: "Crypto",
    description: "Cryptocurrency markets",
    color: "from-orange-500 to-orange-600",
  },
  {
    name: "Politics",
    description: "Political events",
    color: "from-red-500 to-red-600",
  },
  {
    name: "Breaking News",
    description: "Latest breaking news",
    color: "from-purple-500 to-purple-600",
  },
];

const recentPrompts = [
  "What are the latest market trends?",
  "Analyze correlation between markets",
  "Build a hedging strategy",
  "Review risk factors",
  "Find market inefficiencies",
];

export function ChatbotHome() {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [isContextWalletOpen, setIsContextWalletOpen] = useState(false);
  const [threads, setThreads] = useState<Array<ChatThreadSummary & { tokenSavings?: number }>>(
    [],
  );
  const [totalTokensSaved, setTotalTokensSaved] = useState(0);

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

  useEffect(() => {
    refreshThreads();
    refreshSummary();
  }, []);

  const walletArtifacts = useMemo(
    () =>
      threads.map((thread) => ({
        id: `chat-${thread.id}`,
        name: thread.title,
        type: "analysis" as const,
        createdAt: thread.updatedAt,
        tokenSavings: thread.tokenSavings || 0,
        linkedMarkets: [],
      })),
    [threads],
  );

  const handleStartChat = () => {
    if (!input.trim()) return;
    (async () => {
      try {
        const thread = await createChat(input.trim());
        navigate(`/chatbot/${thread.id}`, {
          state: { initialMessage: input },
        });
        setInput("");
        refreshThreads();
        refreshSummary();
      } catch {
        // Ignore.
      }
    })();
  };

  const handlePresetClick = (category: string) => {
    const prompt = `Tell me about ${category} markets`;
    (async () => {
      try {
        const thread = await createChat(prompt);
        navigate(`/chatbot/${thread.id}`, {
          state: { initialMessage: prompt },
        });
        refreshThreads();
        refreshSummary();
      } catch {
        // Ignore.
      }
    })();
  };

  const handleRecentPromptClick = (prompt: string) => {
    setInput(prompt);
  };

  return (
    <>
      <ChatShell
      sidebar={
        <ChatSidebar
          threads={threads}
          onNewChat={async () => {
            try {
              const thread = await createChat();
              navigate(`/chatbot/${thread.id}`);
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
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="border-b border-border px-6 py-4 bg-background">
            <h1 className="text-2xl font-bold text-foreground">
              Prediction Market Analyst
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Analyze markets, explore strategies, and make informed decisions
            </p>
          </div>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-3xl mx-auto space-y-8">
              {/* Preset Categories */}
              <div>
                <h2 className="text-sm font-semibold text-foreground mb-4">
                  Start with a category
                </h2>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {presetCategories.map((category) => (
                    <button
                      key={category.name}
                      onClick={() => handlePresetClick(category.name)}
                      className="group relative rounded-lg overflow-hidden border border-border hover:border-primary transition-all"
                    >
                      <div
                        className={`absolute inset-0 bg-gradient-to-br ${category.color} opacity-0 group-hover:opacity-10 transition-opacity`}
                      />
                      <div className="relative p-4 text-left">
                        <h3 className="font-semibold text-foreground mb-1">
                          {category.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {category.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Section */}
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Or ask anything
                </h2>
                <div className="flex gap-2">
                  <Input
                    placeholder="What would you like to analyze?"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleStartChat();
                      }
                    }}
                    className="flex-1 h-12 text-base"
                  />
                  <Button
                    onClick={handleStartChat}
                    disabled={!input.trim()}
                    size="lg"
                    className="gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    Analyze
                  </Button>
                </div>
              </div>

              {/* Recent Prompts */}
              <div>
                <h2 className="text-sm font-semibold text-foreground mb-4">
                  Try these prompts
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {recentPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleRecentPromptClick(prompt)}
                      className="p-4 rounded-lg border border-border hover:bg-sidebar-accent hover:border-primary transition-all text-left group"
                    >
                      <p className="text-sm text-foreground group-hover:text-primary transition-colors">
                        {prompt}
                      </p>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary mt-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Info Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-8 border-t border-border">
                <Card className="p-4 bg-blue-50 border-blue-200">
                  <h3 className="font-semibold text-blue-900 mb-2">
                    Multi-Market Analysis
                  </h3>
                  <p className="text-sm text-blue-800">
                    Analyze and correlate multiple markets in one thread
                  </p>
                </Card>
                <Card className="p-4 bg-green-50 border-green-200">
                  <h3 className="font-semibold text-green-900 mb-2">
                    Strategy Builder
                  </h3>
                  <p className="text-sm text-green-800">
                    Create and backtest strategies with intuitive tools
                  </p>
                </Card>
              </div>
            </div>
          </div>
        </div>
      }
      />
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

export default ChatbotHome;
