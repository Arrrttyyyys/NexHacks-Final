import { Button } from "@/components/ui/button";
import { Clicker } from "@shared/polypilot-ui";
import { ExternalLink, Plus, Eye } from "lucide-react";

interface ClickersRowProps {
  clickers: Clicker[];
  onClick?: (clickerId: string, payload?: Record<string, any>) => void;
}

export function ClickersRow({ clickers, onClick }: ClickersRowProps) {
  const getIcon = (actionType: Clicker["actionType"]) => {
    switch (actionType) {
      case "market_view":
        return <Eye className="w-3.5 h-3.5" />;
      case "add_strategy":
        return <Plus className="w-3.5 h-3.5" />;
      case "open_source":
        return <ExternalLink className="w-3.5 h-3.5" />;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {clickers.map((clicker) => (
        <Button
          key={clicker.id}
          variant="outline"
          size="sm"
          onClick={() => onClick?.(clicker.id, clicker.payload)}
          className="text-xs gap-1.5 h-7"
        >
          {getIcon(clicker.actionType)}
          {clicker.label}
        </Button>
      ))}
    </div>
  );
}
