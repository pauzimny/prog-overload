import { subMonths } from "date-fns";
import { supabase } from "@/lib/supabase";

export type StatsRange = 1 | 6 | 12;

export type UserExerciseStatPoint = {
  user_id: string;
  training_id: string;
  exercise_id: string;
  exercise_name: string;
  exercise_key: string;
  performed_at: string;
  weight: number;
  reps: number | null;
  time_minutes: number | null;
};

export type UserExerciseProgression = {
  user_id: string;
  exercise_id: string;
  exercise_name: string;
  exercise_key: string;
  rounds_count: number;
  progression_score: number;
  last_performed_at: string;
};

export async function getTopExerciseProgressions(
  userId: string,
  limit = 3,
): Promise<UserExerciseProgression[]> {
  const { data, error } = await supabase
    .from("user_exercise_progression_6m_v")
    .select(
      "user_id, exercise_id, exercise_name, exercise_key, rounds_count, progression_score, last_performed_at",
    )
    .eq("user_id", userId)
    .order("progression_score", { ascending: false })
    .order("last_performed_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return (data ?? []) as UserExerciseProgression[];
}

export async function getUserExerciseStatsPoints(
  userId: string,
  rangeMonths: StatsRange,
  exerciseKeys?: string[],
): Promise<UserExerciseStatPoint[]> {
  const fromDate = subMonths(new Date(), rangeMonths).toISOString();

  let query = supabase
    .from("user_exercise_stats_v")
    .select(
      "user_id, training_id, exercise_id, exercise_name, exercise_key, performed_at, weight, reps, time_minutes",
    )
    .eq("user_id", userId)
    .gte("performed_at", fromDate)
    .order("performed_at", { ascending: true });

  if (exerciseKeys && exerciseKeys.length > 0) {
    query = query.in("exercise_key", exerciseKeys);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return (data ?? []) as UserExerciseStatPoint[];
}
