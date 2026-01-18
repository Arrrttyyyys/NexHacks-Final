import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ExternalLink } from "lucide-react";
import { useState } from "react";
import { mockSources } from "@/lib/mockData";

interface LegendSourcesTabProps {}

export function LegendSourcesTab({}: LegendSourcesTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const getSentimentColor = (sentiment?: string) => {
    switch (sentiment) {
      case "positive":
        return "bg-green-100 text-green-800";
      case "negative":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStanceColor = (stance?: string) => {
    switch (stance) {
      case "bullish":
        return "bg-green-100 text-green-800";
      case "bearish":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="space-y-4">
      {/* Compression Stats */}
      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Compression Stats
        </h4>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between p-1.5 bg-white border border-border rounded">
            <span className="text-muted-foreground">Raw tokens:</span>
            <span className="font-medium">12,450</span>
          </div>
          <div className="flex justify-between p-1.5 bg-white border border-border rounded">
            <span className="text-muted-foreground">Compressed:</span>
            <span className="font-medium">3,120</span>
          </div>
          <div className="flex justify-between p-1.5 bg-white border border-border rounded">
            <span className="text-muted-foreground">Savings:</span>
            <span className="font-medium text-green-600">75%</span>
          </div>
        </div>
      </Card>

      {/* Sources List */}
      <Card className="p-4 bg-gray-50">
        <h4 className="text-xs font-semibold text-foreground mb-3">Sources</h4>
        <div className="space-y-2">
          {mockSources.map((source, idx) => (
            <div
              key={source.id}
              className="border border-border rounded bg-white overflow-hidden"
            >
              <button
                onClick={() =>
                  setExpandedId(expandedId === source.id ? null : source.id)
                }
                className="w-full p-3 hover:bg-gray-50 transition-colors text-left flex items-start justify-between gap-2"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-muted-foreground">
                      {idx + 1}.
                    </span>
                    <span className="text-xs font-medium text-foreground truncate">
                      {source.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{source.publisher}</span>
                    {source.publishedAt && (
                      <span>{source.publishedAt.toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {source.sentiment && (
                    <Badge
                      className={`text-xs ${getSentimentColor(
                        source.sentiment,
                      )}`}
                    >
                      {source.sentiment}
                    </Badge>
                  )}
                  <ChevronDown
                    className={`w-3 h-3 text-muted-foreground transition-transform ${
                      expandedId === source.id ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {expandedId === source.id && (
                <div className="border-t border-border p-3 bg-gray-50 space-y-3">
                  {source.stance && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">
                        Stance
                      </p>
                      <Badge
                        className={`text-xs ${getStanceColor(source.stance)}`}
                      >
                        {source.stance}
                      </Badge>
                    </div>
                  )}

                  {source.snippet && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">
                        Snippet
                      </p>
                      <p className="text-xs text-foreground line-clamp-3">
                        {source.snippet}
                      </p>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs h-6 flex-1 gap-1"
                      onClick={() => window.open(source.url)}
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs h-6 flex-1"
                    >
                      Cite
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
