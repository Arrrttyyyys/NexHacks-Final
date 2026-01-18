import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ChatShellProps {
  sidebar: ReactNode;
  main: ReactNode;
  rightPanel?: ReactNode;
  layout?: "two-col" | "three-col";
  className?: string;
}

export function ChatShell({
  sidebar,
  main,
  rightPanel,
  layout = "two-col",
  className,
}: ChatShellProps) {
  return (
    <div className={cn("flex h-screen w-full bg-background", className)}>
      {/* Left Sidebar */}
      <div className="w-64 border-r border-border bg-sidebar flex flex-col">
        {sidebar}
      </div>

      {/* Main Content */}
      <div
        className={cn(
          "flex-1 flex flex-col",
          layout === "three-col" && "min-w-0",
        )}
      >
        {main}
      </div>

      {/* Right Panel (3-column layout) */}
      {layout === "three-col" && rightPanel && (
        <div className="w-96 border-l border-border bg-card flex flex-col overflow-hidden">
          {rightPanel}
        </div>
      )}
    </div>
  );
}
