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
  getUserExerciseOptions,
  getUserExerciseStatsPoints,
  type StatsRange,
  type UserExerciseOption,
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
  const [availableExercises, setAvailableExercises] = useState<
    UserExerciseOption[]
  >([]);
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

        const allExercises = await getUserExerciseOptions(user.id);
        setAvailableExercises(allExercises);

        const topExercises = await getTopExerciseProgressions(user.id, 3);
        const keys = topExercises.map((exercise) => exercise.exercise_key);
        const defaultKeys =
          keys.length > 0
            ? keys
            : allExercises.slice(0, 3).map((exercise) => exercise.exercise_key);

        setSelectedExerciseKeys(defaultKeys);

        if (defaultKeys.length === 0) {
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
      ? "Select at least one exercise to display statistics."
      : "No points found for the selected range.";

  const selectTop3 = async () => {
    if (!user) return;

    try {
      const topExercises = await getTopExerciseProgressions(user.id, 3);
      const keys = topExercises.map((exercise) => exercise.exercise_key);
      setSelectedExerciseKeys(keys);
    } catch (err) {
      console.error("Failed to select top exercises:", err);
      setError("Could not load top exercises.");
    }
  };

  const toggleExercise = (exerciseKey: string) => {
    setSelectedExerciseKeys((prev) => {
      if (prev.includes(exerciseKey)) {
        return prev.filter((key) => key !== exerciseKey);
      }
      return [...prev, exerciseKey];
    });
  };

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

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Exercises To Display
                </CardTitle>
                <CardDescription>
                  Choose any exercises you have done. Default is top 3
                  progression.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSelectedExerciseKeys(
                        availableExercises.map(
                          (exercise) => exercise.exercise_key,
                        ),
                      )
                    }
                  >
                    Select All
                  </Button>
                  <Button variant="outline" size="sm" onClick={selectTop3}>
                    Top 3
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedExerciseKeys([])}
                  >
                    Clear
                  </Button>
                </div>

                {availableExercises.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No exercises found yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableExercises.map((exercise) => {
                      const isSelected = selectedExerciseKeys.includes(
                        exercise.exercise_key,
                      );

                      return (
                        <Button
                          key={exercise.exercise_key}
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          onClick={() => toggleExercise(exercise.exercise_key)}
                        >
                          {exercise.exercise_name}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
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
