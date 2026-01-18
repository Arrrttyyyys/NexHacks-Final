import { Artifact } from "@shared/polypilot-ui";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, Zap } from "lucide-react";

interface ArtifactCardProps {
  artifact: Artifact;
  onOpen?: (id: string) => void;
  onExport?: (id: string) => void;
}

export function ArtifactCard({
  artifact,
  onOpen,
  onExport,
}: ArtifactCardProps) {
  return (
    <Card className="p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground truncate">
            {artifact.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {artifact.createdAt.toLocaleDateString()}
          </p>
        </div>
        <Badge variant="outline" className="text-xs flex-shrink-0">
          {artifact.type}
        </Badge>
      </div>

      {/* Token Savings */}
      {artifact.tokenSavings && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-amber-50 rounded border border-amber-200">
          <Zap className="w-4 h-4 text-amber-600" />
          <span className="text-xs font-medium text-amber-900">
            {artifact.tokenSavings} tokens saved
          </span>
        </div>
      )}

      {/* Linked Markets */}
      {artifact.linkedMarkets && artifact.linkedMarkets.length > 0 && (
        <div className="mb-3">
          <p className="text-xs text-muted-foreground mb-1">Linked Markets:</p>
          <div className="flex flex-wrap gap-1">
            {artifact.linkedMarkets.slice(0, 2).map((marketId) => (
              <Badge key={marketId} variant="secondary" className="text-xs">
                {marketId}
              </Badge>
            ))}
            {artifact.linkedMarkets.length > 2 && (
              <Badge variant="secondary" className="text-xs">
                +{artifact.linkedMarkets.length - 2}
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 text-xs"
          onClick={() => onOpen?.(artifact.id)}
        >
          Open
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1 text-xs gap-1"
          onClick={() => onExport?.(artifact.id)}
        >
          <Download className="w-3 h-3" />
          Export
        </Button>
      </div>
    </Card>
  );
}
