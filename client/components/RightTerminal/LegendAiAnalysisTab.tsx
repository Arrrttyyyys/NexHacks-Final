import { Card } from "@/components/ui/card";

interface LegendAiAnalysisTabProps {
  analysis: any | null;
}

export function LegendAiAnalysisTab({ analysis }: LegendAiAnalysisTabProps) {
  if (!analysis) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Generate AI analysis from the News tab to view results
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-2">Summary</h4>
        <p className="text-sm text-foreground">{analysis.summary}</p>
      </Card>

      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-2">Evidence</h4>
        <ul className="list-disc pl-5 text-sm text-foreground space-y-1">
          {(analysis.evidence || []).map((item: string, idx: number) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </Card>

      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-2">Counterpoints</h4>
        <ul className="list-disc pl-5 text-sm text-foreground space-y-1">
          {(analysis.counterpoints || []).map((item: string, idx: number) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </Card>

      {analysis.dossier && (
        <Card className="p-4 bg-card space-y-4">
          <div>
            <h4 className="text-xs font-semibold text-foreground mb-2">Dossier Timeline</h4>
            <div className="space-y-2 text-sm">
              {(analysis.dossier.timeline || []).map(
                (item: { date?: string; event?: string; impact?: string }, idx: number) => (
                  <div key={idx} className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium">{item.event || "Event"}</div>
                      <div className="text-xs text-muted-foreground">{item.date || "TBD"}</div>
                    </div>
                    <span className="text-xs text-muted-foreground">{item.impact || "Medium"}</span>
                  </div>
                ),
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-foreground mb-2">Resolution Risk</h4>
            <div className="text-sm text-foreground">
              <div className="flex items-center justify-between">
                <span>Risk score</span>
                <span className="font-semibold">
                  {analysis.dossier.resolutionRisk?.score ?? "—"}
                </span>
              </div>
              <ul className="list-disc pl-5 mt-2 text-sm text-foreground space-y-1">
                {(analysis.dossier.resolutionRisk?.factors || []).map(
                  (item: string, idx: number) => (
                    <li key={idx}>{item}</li>
                  ),
                )}
              </ul>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-foreground mb-2">Rules to Trade</h4>
            <div className="space-y-2 text-sm">
              {(analysis.dossier.rulesToTrade || []).map(
                (
                  rule: { trigger?: string; source?: string; deadline?: string },
                  idx: number,
                ) => (
                  <div key={idx} className="border border-border rounded p-2 bg-secondary">
                    <div className="font-medium">{rule.trigger || "Trigger"}</div>
                    <div className="text-xs text-muted-foreground flex justify-between">
                      <span>{rule.source || "Source"}</span>
                      <span>{rule.deadline || "Deadline"}</span>
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-foreground mb-2">Unknowns</h4>
            <ul className="list-disc pl-5 text-sm text-foreground space-y-1">
              {(analysis.dossier.unknowns || []).map((item: string, idx: number) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </Card>
      )}

      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-2">Catalysts</h4>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs font-semibold text-muted-foreground mb-1">Bullish</div>
            <ul className="list-disc pl-5 space-y-1">
              {(analysis.catalysts?.bullish || []).map((item: string, idx: number) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold text-muted-foreground mb-1">Bearish</div>
            <ul className="list-disc pl-5 space-y-1">
              {(analysis.catalysts?.bearish || []).map((item: string, idx: number) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-2">Risk Management</h4>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs font-semibold text-muted-foreground mb-1">Take Profit</div>
            <ul className="list-disc pl-5 space-y-1">
              {(analysis.riskManagement?.takeProfit || []).map((item: string, idx: number) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold text-muted-foreground mb-1">Stop Loss</div>
            <ul className="list-disc pl-5 space-y-1">
              {(analysis.riskManagement?.stopLoss || []).map((item: string, idx: number) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-2">Recommendation</h4>
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">{analysis.recommendation}</span>
          <span className="text-muted-foreground">
            Confidence {analysis.confidence}% · Risk {analysis.riskLevel}
          </span>
        </div>
      </Card>
    </div>
  );
}

