import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Plus, Settings, Trash2, MessageCircle, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { clearToken } from "@/lib/auth";
import { ChatThreadSummary } from "@shared/polypilot-ui";

interface ChatSidebarProps {
  threads: ChatThreadSummary[];
  selectedThreadId?: string;
  onNewChat?: () => void;
  onSelectThread?: (id: string) => void;
  onDeleteThread?: (id: string) => void;
  onOpenContextWallet?: () => void;
}

export function ChatSidebar({
  threads,
  selectedThreadId,
  onNewChat,
  onSelectThread,
  onDeleteThread,
  onOpenContextWallet,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const filteredThreads = threads.filter((thread) =>
    thread.title.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <Button
          variant="secondary"
          className="w-full gap-2 bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground"
          onClick={() => (onNewChat ? onNewChat() : navigate("/chatbot"))}
        >
          <Plus className="w-4 h-4" />
          New Chat
        </Button>
      </div>

      {/* Search */}
      <div className="px-4 py-3 border-b border-border">
        <Input
          placeholder="Search chats..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-8 text-xs"
        />
      </div>

      {/* Chat List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {filteredThreads.length === 0 ? (
            <div className="text-xs text-muted-foreground p-4 text-center">
              {searchQuery ? "No chats found" : "No chats yet"}
            </div>
          ) : (
            filteredThreads.map((thread) => (
              <div
                key={thread.id}
                className={cn(
                  "group relative flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-sidebar-accent transition-colors",
                  selectedThreadId === thread.id &&
                    "bg-sidebar-primary text-sidebar-primary-foreground",
                )}
              >
                <MessageCircle className="w-4 h-4 flex-shrink-0" />
                <Link
                  to={`/chatbot/${thread.id}`}
                  onClick={() => onSelectThread?.(thread.id)}
                  className="flex-1 min-w-0"
                >
                  <div className="text-xs font-medium truncate">
                    {thread.title}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {thread.messageCount} messages
                  </div>
                </Link>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    onDeleteThread?.(thread.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 hover:text-destructive rounded transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Footer Actions */}
      <div className="p-3 border-t border-border space-y-2">
        <Button
          asChild
          variant="outline"
          className="w-full gap-2 text-xs"
        >
          <Link to="/profile">
            <Settings className="w-4 h-4" />
            Manage Profile
          </Link>
        </Button>
        <Button
          variant="outline"
          className="w-full gap-2 text-xs"
          onClick={onOpenContextWallet}
        >
          <Wallet className="w-4 h-4" />
          Context Wallet
        </Button>
        <Button
          variant="ghost"
          className="w-full gap-2 text-xs text-destructive hover:text-destructive"
          onClick={() => {
            clearToken();
            navigate("/login", { replace: true });
          }}
        >
          <LogOut className="w-4 h-4" />
          Log out
        </Button>
      </div>
    </div>
  );
}
