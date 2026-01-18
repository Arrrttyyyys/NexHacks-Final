import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { UIMessage } from "@shared/polypilot-ui";
import { ClickersRow } from "./ClickersRow";

interface MessageBubbleProps {
  message: UIMessage;
  onClickerClick?: (clickerId: string, payload?: Record<string, any>) => void;
  children?: ReactNode;
}

export function MessageBubble({
  message,
  onClickerClick,
  children,
}: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "flex gap-3 mb-4",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
          <span className="text-xs font-bold text-primary">AI</span>
        </div>
      )}

      <div
        className={cn("flex flex-col gap-2 max-w-3xl", isUser && "items-end")}
      >
        {/* Message Text */}
        <div
          className={cn(
            "rounded-lg px-4 py-2.5 text-sm leading-relaxed",
            isUser
              ? "bg-primary text-primary-foreground rounded-br-none"
              : "bg-secondary text-secondary-foreground rounded-bl-none",
          )}
        >
          <p>{message.text}</p>
        </div>

        {/* Clickers (action buttons) */}
        {message.clickers && message.clickers.length > 0 && (
          <ClickersRow clickers={message.clickers} onClick={onClickerClick} />
        )}

        {/* Additional Content (attachments, etc.) */}
        {children}

        {/* Timestamp */}
        <div className="text-xs text-muted-foreground px-4">
          {message.createdAt.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>

      {isUser && (
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-1">
          <span className="text-xs font-bold text-blue-600">U</span>
        </div>
      )}
    </div>
  );
}
