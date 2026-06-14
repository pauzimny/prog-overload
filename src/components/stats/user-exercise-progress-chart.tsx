"use client";

import { format } from "date-fns";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type ExerciseChartPoint = {
  performed_at: string; // YYYY-MM-DD
  weight: number;
  reps: number | null;
  time_minutes: number | null;
};

type UserExerciseProgressChartProps = {
  exerciseName: string;
  points: ExerciseChartPoint[];
};

type TooltipPayloadEntry = {
  name: string;
  value: number;
  color: string;
};

function ExerciseTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0 || !label) {
    return null;
  }

  return (
    <div className="rounded-lg border bg-background p-3 shadow-sm">
      <p className="mb-2 text-xs text-muted-foreground">
        {format(new Date(`${label}T12:00:00`), "MMM d, yyyy")}
      </p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <p
            key={entry.name}
            className="text-sm font-medium"
            style={{ color: entry.color }}
          >
            {entry.name}: {entry.value}
          </p>
        ))}
      </div>
    </div>
  );
}

export function UserExerciseProgressChart({
  exerciseName,
  points,
}: UserExerciseProgressChartProps) {
  const chartData = points.map((point) => ({
    date: point.performed_at,
    weight: point.weight,
    reps: point.reps,
    time_minutes: point.time_minutes,
  }));

  const hasReps = points.some((point) => typeof point.reps === "number");
  const hasTime = points.some(
    (point) => typeof point.time_minutes === "number",
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{exerciseName}</CardTitle>
        <CardDescription>
          Progress relation between weight and {hasReps ? "reps" : "time"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="4 4" className="stroke-muted" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) =>
                  format(new Date(`${value}T12:00:00`), "MMM d")
                }
                className="text-xs"
                minTickGap={24}
              />
              <YAxis
                yAxisId="left"
                className="text-xs"
                label={{ value: "Weight", angle: -90, position: "insideLeft" }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                className="text-xs"
                label={{
                  value: hasReps ? "Reps" : "Time (min)",
                  angle: 90,
                  position: "insideRight",
                }}
              />
              <Tooltip content={<ExerciseTooltip />} />
              <Legend />

              <Line
                yAxisId="left"
                type="monotone"
                dataKey="weight"
                name="Weight"
                stroke="var(--color-chart-1)"
                strokeWidth={2}
                dot={{ r: 2 }}
                activeDot={{ r: 4 }}
              />

              {hasReps ? (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="reps"
                  name="Reps"
                  stroke="var(--color-chart-2)"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  activeDot={{ r: 4 }}
                  connectNulls
                />
              ) : null}

              {hasTime ? (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="time_minutes"
                  name="Time (min)"
                  stroke="var(--color-chart-3)"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  activeDot={{ r: 4 }}
                  connectNulls
                />
              ) : null}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
