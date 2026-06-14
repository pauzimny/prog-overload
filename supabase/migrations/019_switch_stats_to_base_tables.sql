-- Replace kettlebell-specific stats views with base-table equivalents.
-- Base rounds table has weight + reps only (no time_minutes).

DROP VIEW IF EXISTS public.user_kettlebell_exercise_progression_6m_v CASCADE;
DROP VIEW IF EXISTS public.user_kettlebell_exercise_stats_v CASCADE;

-- Source view: all rounds from base trainings
CREATE VIEW public.user_exercise_stats_v
WITH (security_invoker = true)
AS
SELECT
  t.user_id,
  t.id   AS training_id,
  e.id   AS exercise_id,
  e.name AS exercise_name,
  r.id   AS round_id,
  r.created_at           AS performed_at,
  r.weight::DOUBLE PRECISION AS weight,
  r.reps,
  NULL::INTEGER          AS time_minutes
FROM public.rounds r
JOIN public.exercises e ON e.id = r.exercise_id
JOIN public.trainings t ON t.id = e.training_id;

-- Ranking view: best-progression exercises with at least 3 distinct trainings overall,
-- aggregating data points from the last 6 months.
CREATE VIEW public.user_exercise_progression_6m_v
WITH (security_invoker = true)
AS
WITH eligible_exercises AS (
  SELECT
    user_id,
    LOWER(TRIM(exercise_name)) AS exercise_key
  FROM public.user_exercise_stats_v
  GROUP BY user_id, LOWER(TRIM(exercise_name))
  HAVING COUNT(DISTINCT training_id) >= 3
),
points AS (
  SELECT
    s.user_id,
    s.training_id,
    s.exercise_id,
    s.exercise_name,
    LOWER(TRIM(s.exercise_name)) AS exercise_key,
    s.round_id,
    s.performed_at,
    s.weight,
    s.reps,
    s.time_minutes
  FROM public.user_exercise_stats_v s
  JOIN eligible_exercises e
    ON  e.user_id       = s.user_id
    AND e.exercise_key  = LOWER(TRIM(s.exercise_name))
  WHERE s.performed_at >= (NOW() - INTERVAL '6 months')
),
aggregated AS (
  SELECT
    user_id,
    exercise_key,
    (ARRAY_AGG(exercise_id  ORDER BY performed_at DESC, round_id DESC))[1] AS exercise_id,
    MIN(exercise_name) AS exercise_name,
    COUNT(*) AS rounds_count,
    (ARRAY_AGG(weight ORDER BY performed_at ASC,  round_id ASC ))[1] AS first_weight,
    (ARRAY_AGG(weight ORDER BY performed_at DESC, round_id DESC))[1] AS last_weight,
    (ARRAY_AGG(reps   ORDER BY performed_at ASC,  round_id ASC ))[1] AS first_reps,
    (ARRAY_AGG(reps   ORDER BY performed_at DESC, round_id DESC))[1] AS last_reps,
    NULL::INTEGER AS first_time_minutes,
    NULL::INTEGER AS last_time_minutes,
    MAX(performed_at) AS last_performed_at
  FROM points
  GROUP BY user_id, exercise_key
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
  ) AS progression_score,
  last_performed_at
FROM aggregated;

CREATE INDEX IF NOT EXISTS idx_rounds_created_at
  ON public.rounds(created_at DESC);

GRANT SELECT ON public.user_exercise_stats_v TO anon;
GRANT SELECT ON public.user_exercise_stats_v TO authenticated;
GRANT SELECT ON public.user_exercise_stats_v TO service_role;

GRANT SELECT ON public.user_exercise_progression_6m_v TO anon;
GRANT SELECT ON public.user_exercise_progression_6m_v TO authenticated;
GRANT SELECT ON public.user_exercise_progression_6m_v TO service_role;
