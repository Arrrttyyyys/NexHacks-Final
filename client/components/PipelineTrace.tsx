import { Check, AlertCircle, Loader2, Clock } from "lucide-react";
import { PipelineStep } from "@shared/polypilot-ui";
import { cn } from "@/lib/utils";

interface PipelineTraceProps {
  steps: PipelineStep[];
  className?: string;
}

export function PipelineTrace({ steps, className }: PipelineTraceProps) {
  const getStatusIcon = (status: PipelineStep["status"]) => {
    switch (status) {
      case "ok":
        return <Check className="w-4 h-4 text-green-600" />;
      case "error":
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      case "running":
        return <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />;
      case "queued":
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: PipelineStep["status"]) => {
    switch (status) {
      case "ok":
        return "bg-green-50 border-green-200";
      case "error":
        return "bg-red-50 border-red-200";
      case "running":
        return "bg-blue-50 border-blue-200";
      case "queued":
        return "bg-gray-50 border-gray-200";
    }
  };

  const totalDuration = steps.reduce(
    (acc, step) => acc + (step.duration || 0),
    0,
  );

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 rounded-lg border border-border">
        <span className="text-xs font-semibold text-foreground">
          Pipeline Trace
        </span>
        <span className="text-xs text-muted-foreground">
          {totalDuration.toFixed(1)}s
        </span>
      </div>

      <div className="space-y-1.5">
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={cn(
              "flex items-start gap-3 p-3 rounded-md border transition-colors",
              getStatusColor(step.status),
            )}
          >
            {/* Status Icon */}
            <div className="mt-0.5 flex-shrink-0">
              {getStatusIcon(step.status)}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {step.label}
                </span>
                {step.duration && (
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {step.duration.toFixed(2)}s
                  </span>
                )}
              </div>
              {step.detail && (
                <p className="text-xs text-muted-foreground mt-1">
                  {step.detail}
                </p>
              )}
            </div>

            {/* Connector */}
            {index < steps.length - 1 && (
              <div className="absolute left-[27px] top-full w-0.5 h-2 bg-border" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
