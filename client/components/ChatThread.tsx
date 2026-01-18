import { useState, useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { UIMessage, Clicker, Attachment } from "@shared/polypilot-ui";
import { MessageBubble } from "./MessageBubble";
import { PipelineTrace } from "./PipelineTrace";
import { MarketResultsCard } from "./MarketResultsCard";
import { Market } from "@/lib/types";

interface ChatThreadProps {
  messages: UIMessage[];
  onSendMessage?: (text: string) => void;
  onClickerClick?: (clickerId: string, payload?: Record<string, any>) => void;
  onSelectMarket?: (market: Market) => void;
  onToggleEventExpansion?: (eventId: string, allResults: any[]) => void;
  onAddToStrategy?: (marketId: string, allResults: any[]) => void;
  onRemoveFromStrategy?: (marketId: string) => void;
  strategyMarkets?: Market[];
  onShowAnalysis?: () => void;
  isLoading?: boolean;
  title?: string;
}

export function ChatThread({
  messages,
  onSendMessage,
  onClickerClick,
  onSelectMarket,
  onToggleEventExpansion,
  onAddToStrategy,
  onRemoveFromStrategy,
  strategyMarkets = [],
  onShowAnalysis,
  isLoading = false,
  title,
}: ChatThreadProps) {
  const [input, setInput] = useState("");
  const [selectedMarketId, setSelectedMarketId] = useState<string>();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Auto scroll to bottom
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (input.trim()) {
      onSendMessage?.(input);
      setInput("");
    }
  };

  const handleClickerClick = (
    clickerId: string,
    payload?: Record<string, any>,
  ) => {
    if (payload?.marketId) {
      setSelectedMarketId(payload.marketId);
    }
    onClickerClick?.(clickerId, payload);
  };

  const renderAttachment = (attachment: Attachment) => {
    switch (attachment.type) {
      case "market_results":
        return (
          <MarketResultsCard
            key={attachment.id}
            query="Market Results"
            markets={attachment.content.markets || []}
            selectedMarketId={selectedMarketId}
            expandedEventId={attachment.content.expandedEventId}
            onSelectMarket={(marketId) => {
              setSelectedMarketId(marketId);
              // Also trigger clicker click for backward compatibility
              onClickerClick?.(`market-${marketId}`, { marketId });
            }}
            onSelectMarketFull={(market) => {
              onSelectMarket?.(market);
            }}
            fullMarkets={attachment.content.fullMarkets}
            fullResults={attachment.content.fullResults}
            onToggleEventExpansion={onToggleEventExpansion}
            onAddToStrategy={onAddToStrategy}
            onRemoveFromStrategy={onRemoveFromStrategy}
            strategyMarkets={strategyMarkets}
            onShowAnalysis={onShowAnalysis}
          />
        );
      case "pipeline_trace":
        return (
          <div key={attachment.id} className="max-w-lg">
            <PipelineTrace steps={attachment.content.steps || []} />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      {title && (
        <div className="px-6 py-4 border-b border-border flex-shrink-0">
          <h2 className="font-bold text-lg text-foreground">{title}</h2>
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">Start a conversation</p>
            </div>
          ) : (
            messages.map((message) => (
              <div key={message.id}>
                <MessageBubble
                  message={message}
                  onClickerClick={handleClickerClick}
                >
                  {message.attachments && message.attachments.length > 0 && (
                    <div className="space-y-2 mt-2">
                      {message.attachments.map((attachment) =>
                        renderAttachment(attachment),
                      )}
                    </div>
                  )}
                </MessageBubble>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                <Loader2 className="w-4 h-4 text-primary animate-spin" />
              </div>
              <div className="flex flex-col gap-2">
                <div className="rounded-lg px-4 py-2.5 text-sm bg-secondary text-secondary-foreground rounded-bl-none">
                  <p>Thinking...</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="p-6 border-t border-border flex-shrink-0 bg-background">
        <div className="flex gap-2">
          <Input
            placeholder="Type your message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            className="flex-1"
            disabled={isLoading}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            size="icon"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
