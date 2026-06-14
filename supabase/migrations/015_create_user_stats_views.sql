-- Statistics source view for user kettlebell rounds
CREATE OR REPLACE VIEW public.user_kettlebell_exercise_stats_v
WITH (security_invoker = true)
AS
SELECT
  t.user_id,
  t.id AS training_id,
  e.id AS exercise_id,
  e.name AS exercise_name,
  r.id AS round_id,
  r.created_at AS performed_at,
  r.weight::DOUBLE PRECISION AS weight,
  r.reps,
  r.time_minutes
FROM public.kettlebell_rounds r
JOIN public.kettlebell_exercises e
  ON e.id = r.exercise_id
JOIN public.kettlebell_trainings t
  ON t.id = e.training_id
WHERE r.completed = TRUE;

-- Default ranking view used to pick the 3 best progressions in the last 6 months.
CREATE OR REPLACE VIEW public.user_kettlebell_exercise_progression_6m_v
WITH (security_invoker = true)
AS
WITH points AS (
  SELECT
    user_id,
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
WHERE rounds_count >= 2;

CREATE INDEX IF NOT EXISTS idx_kettlebell_rounds_completed_created_at
  ON public.kettlebell_rounds(completed, created_at DESC);

GRANT SELECT ON public.user_kettlebell_exercise_stats_v TO anon;
GRANT SELECT ON public.user_kettlebell_exercise_stats_v TO authenticated;
GRANT SELECT ON public.user_kettlebell_exercise_stats_v TO service_role;

GRANT SELECT ON public.user_kettlebell_exercise_progression_6m_v TO anon;
GRANT SELECT ON public.user_kettlebell_exercise_progression_6m_v TO authenticated;
GRANT SELECT ON public.user_kettlebell_exercise_progression_6m_v TO service_role;
