import { Artifact } from "@shared/polypilot-ui";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ArtifactCard } from "./ArtifactCard";
import { FileUp, Wallet } from "lucide-react";

interface ContextWalletDrawerProps {
  isOpen: boolean;
  onOpenChange?: (open: boolean) => void;
  artifacts: Artifact[];
  totalTokensSaved?: number;
  onOpenArtifact?: (id: string) => void;
  onExportArtifact?: (id: string) => void;
}

export function ContextWalletDrawer({
  isOpen,
  onOpenChange,
  artifacts,
  totalTokensSaved,
  onOpenArtifact,
  onExportArtifact,
}: ContextWalletDrawerProps) {
  const computedTokensSaved = artifacts.reduce(
    (sum, artifact) => sum + (artifact.tokenSavings || 0),
    0,
  );
  const displayTokensSaved =
    typeof totalTokensSaved === "number" ? totalTokensSaved : computedTokensSaved;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-96 sm:w-96 flex flex-col">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Wallet className="w-5 h-5" />
            Context Wallet
          </SheetTitle>
          <SheetDescription>
            Manage saved artifacts and analysis
          </SheetDescription>
        </SheetHeader>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 py-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-xs text-blue-600 font-medium">Artifacts</p>
            <p className="text-lg font-bold text-blue-900">
              {artifacts.length}
            </p>
          </div>
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-xs text-green-600 font-medium">Saved</p>
            <p className="text-lg font-bold text-green-900">
              {displayTokensSaved}
            </p>
          </div>
        </div>

        {/* Artifacts List */}
        <ScrollArea className="flex-1 -mx-4 px-4">
          <div className="space-y-3 py-4">
            {artifacts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileUp className="w-8 h-8 mx-auto mb-2 text-muted" />
                <p className="text-sm">No artifacts yet</p>
                <p className="text-xs mt-1">Save analysis to get started</p>
              </div>
            ) : (
              artifacts.map((artifact) => (
                <ArtifactCard
                  key={artifact.id}
                  artifact={artifact}
                  onOpen={onOpenArtifact}
                  onExport={onExportArtifact}
                />
              ))
            )}
          </div>
        </ScrollArea>

        {/* Footer Action */}
        <div className="pt-4 border-t border-border">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => onOpenChange?.(false)}
          >
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
