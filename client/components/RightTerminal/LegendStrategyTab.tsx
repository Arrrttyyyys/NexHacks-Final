import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus } from "lucide-react";
import { StrategySelectionLeg } from "@/lib/types";
import { cn } from "@/lib/utils";

interface LegendStrategyTabProps {
  legs: StrategySelectionLeg[];
  onRemoveLeg?: (legId: string) => void;
}

export function LegendStrategyTab({ legs, onRemoveLeg }: LegendStrategyTabProps) {
  const curvePoints = buildPayoffCurve(legs);
  const payoffStats = summarizePayoff(curvePoints);

  return (
    <div className="space-y-4">
      {/* Legs Table */}
      <Card className="p-4 bg-card">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-semibold text-foreground">
            Strategy Legs
          </h4>
          <Button size="sm" variant="outline" className="text-xs h-6 gap-1">
            <Plus className="w-3 h-3" />
            Add
          </Button>
        </div>
        <div className="space-y-2">
          {legs.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4">
              Select YES/NO and shares in the Market tab to add legs
            </div>
          ) : (
            legs.map((leg) => (
            <div
              key={leg.id}
              className="p-2 bg-secondary border border-border rounded text-xs flex items-center justify-between"
            >
              <div className="flex-1">
                <p className="font-medium">{leg.marketTitle}</p>
                <p className="text-muted-foreground">
                  {leg.side} {leg.shares} shares · {leg.outcome.toUpperCase()}
                </p>
              </div>
              <Badge
                className={
                  leg.side === "BUY"
                    ? "bg-secondary text-foreground"
                    : "bg-secondary text-foreground"
                }
              >
                {leg.side}
              </Badge>
              <button
                className="ml-2 p-1 hover:bg-accent rounded"
                onClick={() => onRemoveLeg?.(leg.id)}
              >
                <Trash2 className="w-3 h-3 text-foreground" />
              </button>
            </div>
          )))}
        </div>
      </Card>

      {/* Payoff Curve */}
      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Payoff Curve
        </h4>
        {legs.length === 0 ? (
          <div className="h-24 bg-secondary border border-border rounded flex items-center justify-center text-muted-foreground text-xs">
            Add legs to visualize payoff
          </div>
        ) : (
          <div className="space-y-2">
            <div className="h-36 bg-secondary border border-border rounded px-2 py-3">
              <PayoffChart points={curvePoints} />
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Min {formatCurrency(payoffStats.min)}</span>
              <span>Avg {formatCurrency(payoffStats.avg)}</span>
              <span>Max {formatCurrency(payoffStats.max)}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Scenario Grid */}
      <Card className="p-4 bg-card">
        <h4 className="text-xs font-semibold text-foreground mb-3">
          Scenarios
        </h4>
        <div className="space-y-2 text-xs">
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="flex justify-between">
              <span className="font-medium">Best Case</span>
              <span className="text-foreground font-bold">
                {formatCurrency(payoffStats.max)}
              </span>
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="flex justify-between">
              <span className="font-medium">Base Case</span>
              <span className="text-foreground font-bold">
                {formatCurrency(payoffStats.avg)}
              </span>
            </div>
          </div>
          <div className="p-2 bg-secondary border border-border rounded">
            <div className="flex justify-between">
              <span className="font-medium">Worst Case</span>
              <span className="text-foreground font-bold">
                {formatCurrency(payoffStats.min)}
              </span>
            </div>
          </div>
        </div>
      </Card>

    </div>
  );
}

function buildPayoffCurve(legs: StrategySelectionLeg[]) {
  if (legs.length === 0) return [];

  const maxLegs = 10;
  const usedLegs = legs.slice(0, maxLegs);
  const totalCombos = 2 ** usedLegs.length;

  const combos: Array<{ payoff: number; probability: number }> = [];

  for (let mask = 0; mask < totalCombos; mask += 1) {
    let payoff = 0;
    let probability = 1;

    usedLegs.forEach((leg, idx) => {
      const winProb = Math.max(0, Math.min(1, leg.entryPrice || 0));
      const isWin = (mask & (1 << idx)) !== 0;
      const winPayoff = (1 - leg.entryPrice) * leg.shares;
      const losePayoff = -leg.entryPrice * leg.shares;

      if (isWin) {
        payoff += winPayoff;
        probability *= winProb;
      } else {
        payoff += losePayoff;
        probability *= 1 - winProb;
      }
    });

    combos.push({ payoff, probability });
  }

  combos.sort((a, b) => a.payoff - b.payoff);
  let cumulative = 0;
  return combos.map((combo) => {
    cumulative += combo.probability;
    return {
      x: Math.min(1, cumulative),
      y: combo.payoff,
    };
  });
}

function summarizePayoff(points: Array<{ x: number; y: number }>) {
  if (points.length === 0) {
    return { min: 0, max: 0, avg: 0 };
  }

  let min = points[0].y;
  let max = points[0].y;
  let weightedSum = 0;
  let lastX = 0;

  points.forEach((point) => {
    min = Math.min(min, point.y);
    max = Math.max(max, point.y);
    const prob = Math.max(0, point.x - lastX);
    weightedSum += prob * point.y;
    lastX = point.x;
  });

  return { min, max, avg: weightedSum };
}

function PayoffChart({ points }: { points: Array<{ x: number; y: number }> }) {
  const [hoverX, setHoverX] = useState<number | null>(null);
  if (points.length === 0) return null;

  const width = 360;
  const height = 120;
  const paddingLeft = 44;
  const paddingRight = 12;
  const paddingTop = 12;
  const paddingBottom = 24;

  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  const rangeY = maxY - minY || 1;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const yForValue = (value: number) =>
    paddingTop + (1 - (value - minY) / rangeY) * chartHeight;
  const xForValue = (value: number) => paddingLeft + value * chartWidth;

  const path = points
    .map((point, idx) => {
      const x = xForValue(point.x);
      const y = yForValue(point.y);
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const zeroLineY =
    minY <= 0 && maxY >= 0 ? yForValue(0) : null;

  const yTicks = [minY, (minY + maxY) / 2, maxY];
  const xTicks = [0, 0.5, 1];

  const getHoverPoint = (xRatio: number) => {
    const target = Math.max(0, Math.min(1, xRatio));
    let prev = points[0];
    for (const point of points) {
      if (point.x >= target) {
        const delta = point.x - prev.x || 1;
        const t = Math.min(1, Math.max(0, (target - prev.x) / delta));
        return {
          x: target,
          y: prev.y + (point.y - prev.y) * t,
        };
      }
      prev = point;
    }
    return { x: target, y: points[points.length - 1].y };
  };

  const hoverPoint = hoverX === null ? null : getHoverPoint(hoverX);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full"
      onMouseLeave={() => setHoverX(null)}
      onMouseMove={(event) => {
        const rect = (event.currentTarget as SVGElement).getBoundingClientRect();
        const relativeX = event.clientX - rect.left - paddingLeft;
        const xRatio = relativeX / chartWidth;
        setHoverX(Math.max(0, Math.min(1, xRatio)));
      }}
    >
      {/* Axes */}
      <line
        x1={paddingLeft}
        x2={paddingLeft}
        y1={paddingTop}
        y2={height - paddingBottom}
        className="stroke-border"
        strokeWidth="1"
      />
      <line
        x1={paddingLeft}
        x2={width - paddingRight}
        y1={height - paddingBottom}
        y2={height - paddingBottom}
        className="stroke-border"
        strokeWidth="1"
      />

      {/* Y ticks */}
      {yTicks.map((tick, idx) => (
        <g key={`y-${idx}`}>
          <line
            x1={paddingLeft - 4}
            x2={paddingLeft}
            y1={yForValue(tick)}
            y2={yForValue(tick)}
            className="stroke-border"
            strokeWidth="1"
          />
          <text
            x={paddingLeft - 6}
            y={yForValue(tick) + 3}
            textAnchor="end"
            className="fill-muted-foreground text-[9px]"
          >
            {formatCompactCurrency(tick)}
          </text>
        </g>
      ))}

      {/* X ticks */}
      {xTicks.map((tick, idx) => (
        <g key={`x-${idx}`}>
          <line
            x1={xForValue(tick)}
            x2={xForValue(tick)}
            y1={height - paddingBottom}
            y2={height - paddingBottom + 4}
            className="stroke-border"
            strokeWidth="1"
          />
          <text
            x={xForValue(tick)}
            y={height - 6}
            textAnchor="middle"
            className="fill-muted-foreground text-[9px]"
          >
            {Math.round(tick * 100)}%
          </text>
        </g>
      ))}

      {/* Zero line */}
      {zeroLineY !== null && (
        <line
          x1={paddingLeft}
          x2={width - paddingRight}
          y1={zeroLineY}
          y2={zeroLineY}
          className="stroke-border"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
      )}

      {/* Curve */}
      <path d={path} className={cn("stroke-blue-500 fill-none")} strokeWidth="2" />

      {/* Hover dot + label */}
      {hoverPoint && (
        <g>
          <circle
            cx={xForValue(hoverPoint.x)}
            cy={yForValue(hoverPoint.y)}
            r={4}
            className="fill-blue-500"
          />
          <rect
            x={xForValue(hoverPoint.x) + 8}
            y={yForValue(hoverPoint.y) - 18}
            width={78}
            height={18}
            rx={4}
            className="fill-white stroke-border"
          />
          <text
            x={xForValue(hoverPoint.x) + 12}
            y={yForValue(hoverPoint.y) - 6}
            className="fill-foreground text-[10px]"
          >
            {formatCurrency(hoverPoint.y)}
          </text>
        </g>
      )}
    </svg>
  );
}

function formatCurrency(value: number) {
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  return formatter.format(value);
}

function formatCompactCurrency(value: number) {
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    notation: "compact",
  });
  return formatter.format(value);
}
