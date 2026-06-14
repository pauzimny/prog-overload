"use client";

import { BarChart3, RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import ProtectedRoute from "@/components/protected-route";
import { UserExerciseProgressChart } from "@/components/stats/user-exercise-progress-chart";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import {
  getTopExerciseProgressions,
  getUserExerciseStatsPoints,
  type StatsRange,
  type UserExerciseStatPoint,
} from "@/lib/user-stats-operations";

type ExerciseGroup = {
  exerciseId: string;
  exerciseName: string;
  points: UserExerciseStatPoint[];
};

const DEFAULT_RANGE: StatsRange = 6 as const;

export default function StatsPage() {
  const [range, setRange] = useState<StatsRange>(DEFAULT_RANGE);
  const [selectedExerciseKeys, setSelectedExerciseKeys] = useState<string[]>(
    [],
  );
  const [allPoints, setAllPoints] = useState<UserExerciseStatPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { user } = useAuth();

  const loadStats = useCallback(
    async (selectedRange: StatsRange, exerciseKeys: string[]) => {
      if (!user) return;

      setLoading(true);
      setError(null);

      try {
        if (exerciseKeys.length === 0) {
          setAllPoints([]);
          return;
        }

        const points = await getUserExerciseStatsPoints(
          user.id,
          selectedRange,
          exerciseKeys,
        );
        setAllPoints(points);
      } catch (err) {
        console.error("Failed to load user stats:", err);
        setError("Could not load statistics. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (!user) return;

    const bootstrap = async () => {
      try {
        setLoading(true);
        setError(null);

        const topExercises = await getTopExerciseProgressions(user.id, 3);
        console.log("Top exercises:", topExercises);
        const keys = topExercises.map((exercise) => exercise.exercise_key);
        setSelectedExerciseKeys(keys);

        if (keys.length === 0) {
          setAllPoints([]);
        }
      } catch (err) {
        console.error("Failed to bootstrap user stats:", err);
        setError("Could not load statistics. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, [user]);

  useEffect(() => {
    if (selectedExerciseKeys.length === 0) return;

    loadStats(range, selectedExerciseKeys);
  }, [range, selectedExerciseKeys, loadStats]);

  // Aggregate rounds to one best point (max weight) per training day per exercise.
  // This converts many sets-within-a-session into one clear progression dot per date.
  const groupedExercises = useMemo<ExerciseGroup[]>(() => {
    // First group all raw points by exercise_key
    const rawGroups = new Map<
      string,
      {
        exerciseId: string;
        exerciseName: string;
        points: UserExerciseStatPoint[];
      }
    >();

    for (const point of allPoints) {
      const key = point.exercise_key;
      const existing = rawGroups.get(key);
      if (existing) {
        existing.points.push(point);
      } else {
        rawGroups.set(key, {
          exerciseId: point.exercise_id,
          exerciseName: point.exercise_name,
          points: [point],
        });
      }
    }

    // Then reduce each exercise's points to one best round per calendar day
    return Array.from(rawGroups.values()).map(
      ({ exerciseId, exerciseName, points }) => {
        const byDay = new Map<string, UserExerciseStatPoint>();
        for (const point of points) {
          const day = point.performed_at.slice(0, 10); // YYYY-MM-DD
          const prev = byDay.get(day);
          if (!prev || point.weight > prev.weight) {
            byDay.set(day, { ...point, performed_at: day });
          }
        }
        const aggregated = Array.from(byDay.values()).sort((a, b) =>
          a.performed_at.localeCompare(b.performed_at),
        );
        return { exerciseId, exerciseName, points: aggregated };
      },
    );
  }, [allPoints]);

  const emptyStateMessage =
    selectedExerciseKeys.length === 0
      ? "No exercises with at least 3 trainings in the last 6 months yet."
      : "No points found for the selected range.";

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-linear-to-br from-background to-muted/20">
        <div className="container mx-auto px-4 pb-20 pt-4 py-20">
          <div className="mx-auto max-w-6xl space-y-6">
            <Card>
              <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    User Statistics
                  </CardTitle>
                  <CardDescription>
                    Top 3 exercise progressions by default (last 6 months)
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Tabs
                    value={String(range)}
                    onValueChange={(value) =>
                      setRange(Number(value) as StatsRange)
                    }
                  >
                    <TabsList>
                      <TabsTrigger value="1">1 month</TabsTrigger>
                      <TabsTrigger value="6">6 months</TabsTrigger>
                      <TabsTrigger value="12">1 year</TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => loadStats(range, selectedExerciseKeys)}
                    disabled={loading}
                  >
                    <RefreshCcw className="mr-2 h-4 w-4" />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
            </Card>

            {error ? (
              <Card>
                <CardContent className="py-6 text-sm text-destructive">
                  {error}
                </CardContent>
              </Card>
            ) : loading ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted-foreground">
                  Loading statistics...
                </CardContent>
              </Card>
            ) : groupedExercises.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted-foreground">
                  {emptyStateMessage}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                {groupedExercises.map((exercise) => (
                  <UserExerciseProgressChart
                    key={exercise.exerciseId}
                    exerciseName={exercise.exerciseName}
                    points={exercise.points}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
