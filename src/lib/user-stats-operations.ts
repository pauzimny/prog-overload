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

export type UserExerciseOption = {
  exercise_key: string;
  exercise_name: string;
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

export async function getUserExerciseOptions(
  userId: string,
): Promise<UserExerciseOption[]> {
  const { data, error } = await supabase
    .from("user_exercise_stats_v")
    .select("exercise_key, exercise_name, performed_at")
    .eq("user_id", userId)
    .order("performed_at", { ascending: false });

  if (error) {
    throw error;
  }

  const map = new Map<string, UserExerciseOption>();
  for (const row of data ?? []) {
    const existing = map.get(row.exercise_key);
    if (!existing) {
      map.set(row.exercise_key, {
        exercise_key: row.exercise_key,
        exercise_name: row.exercise_name,
        last_performed_at: row.performed_at,
      });
    }
  }

  return Array.from(map.values());
}
