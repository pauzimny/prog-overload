-- Require at least 3 distinct trainings per exercise for progression ranking.

CREATE OR REPLACE VIEW public.user_kettlebell_exercise_progression_6m_v
WITH (security_invoker = true)
AS
WITH points AS (
  SELECT
    user_id,
    training_id,
    exercise_id,
    exercise_name,
    round_id,
    performed_at,
    weight,
    reps,
    time_minutes
  FROM public.user_kettlebell_exercise_stats_v
  WHERE performed_at >= (NOW() - INTERVAL '6 months')
),
aggregated AS (
  SELECT
    user_id,
    exercise_id,
    exercise_name,
    COUNT(*) AS rounds_count,
    COUNT(DISTINCT training_id) AS trainings_count,
    (ARRAY_AGG(weight ORDER BY performed_at ASC, round_id ASC))[1] AS first_weight,
    (ARRAY_AGG(weight ORDER BY performed_at DESC, round_id DESC))[1] AS last_weight,
    (ARRAY_AGG(reps ORDER BY performed_at ASC, round_id ASC))[1] AS first_reps,
    (ARRAY_AGG(reps ORDER BY performed_at DESC, round_id DESC))[1] AS last_reps,
    (ARRAY_AGG(time_minutes ORDER BY performed_at ASC, round_id ASC))[1] AS first_time_minutes,
    (ARRAY_AGG(time_minutes ORDER BY performed_at DESC, round_id DESC))[1] AS last_time_minutes,
    MAX(performed_at) AS last_performed_at
  FROM points
  GROUP BY user_id, exercise_id, exercise_name
)
SELECT
  user_id,
  exercise_id,
  exercise_name,
  rounds_count,
  first_weight,
  last_weight,
  first_reps,
  last_reps,
  first_time_minutes,
  last_time_minutes,
  (
    GREATEST(last_weight - first_weight, 0)
    + COALESCE(GREATEST(last_reps - first_reps, 0), 0)
    + COALESCE(GREATEST(last_time_minutes - first_time_minutes, 0), 0)
  ) AS progression_score,
  last_performed_at
FROM aggregated
WHERE trainings_count >= 3;
