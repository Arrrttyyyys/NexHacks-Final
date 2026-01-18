import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

interface LegendGraphTabProps {}

export function LegendGraphTab({}: LegendGraphTabProps) {
  const filters = ["Market", "Source", "Indicator", "Trade"];
  const nodes = [
    { label: "Trump 2024", type: "market" },
    { label: "Polling Data", type: "source" },
    { label: "Economy Index", type: "indicator" },
    { label: "Social Sentiment", type: "indicator" },
  ];

  return (
    <div className="space-y-4">
      {/* Filter Chips */}
      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">Filter</h4>
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Button
              key={filter}
              variant="outline"
              size="sm"
              className="text-xs h-6"
            >
              {filter}
            </Button>
          ))}
        </div>
      </Card>

      {/* Graph Placeholder */}
      <div className="h-48 bg-gray-100 border border-border rounded-lg flex items-center justify-center">
        <div className="text-center text-muted-foreground text-sm">
          <div className="text-4xl mb-2">〰️</div>
          <p>Graph visualization</p>
          <p className="text-xs mt-1">Showing market relationships</p>
        </div>
      </div>

      {/* Node Legend */}
      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">Nodes</h4>
        <div className="space-y-2">
          {nodes.map((node, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2 bg-white border border-border rounded text-xs"
            >
              <div className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full ${
                    node.type === "market"
                      ? "bg-blue-500"
                      : node.type === "source"
                        ? "bg-green-500"
                        : "bg-purple-500"
                  }`}
                />
                <span>{node.label}</span>
              </div>
              <Badge variant="outline" className="text-xs">
                {node.type}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Empty State */}
      <div className="text-center py-4 text-muted-foreground text-xs">
        <p>Interactive graph view</p>
        <p className="text-xs mt-1">Select markets to explore connections</p>
      </div>
    </div>
  );
}
