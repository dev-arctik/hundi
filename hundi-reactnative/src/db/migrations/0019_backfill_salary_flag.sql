-- src/db/migrations/0019_backfill_salary_flag.sql
-- One-time backfill for F-89: flags the existing salary template, at most one row, and only when the match is unambiguous.
-- Data-only and idempotent: it never touches schema, and it does nothing when any template is already flagged.
-- Every candidate is an ACTIVE income template on profile.salary_day, the day today's salary prompt already uses, so the flag never moves that prompt.
-- Rule 1: the onboarding template, which runOnboardingTransaction creates with category 'Salary' on profile.salary_day before any other template can exist.
-- It is the earliest-created such template; a tie on that earliest created_at is ambiguous, so nothing is flagged.
-- Rule 2 (only when Rule 1 finds no template): the single income template on profile.salary_day, whatever its category (covers a renamed Salary category).
-- Several candidates there are ambiguous, so nothing is flagged and the scheduler keeps its unflagged behaviour.
-- A null profile.salary_day (salary skipped at onboarding) has no candidates, so nothing is flagged.
WITH on_salary_day AS (
  SELECT t.id, t.created_at, t.default_category
  FROM recurring_templates t
  JOIN profile p ON p.id = 1 AND p.salary_day IS NOT NULL
  WHERE t.bucket_type = 'income'
    AND t.is_active = 1
    AND t.scheduled_day = p.salary_day
),
onboarding_match AS (
  SELECT id FROM on_salary_day
  WHERE default_category = 'Salary'
    AND created_at = (SELECT min(created_at) FROM on_salary_day WHERE default_category = 'Salary')
),
pick AS (
  SELECT id FROM onboarding_match
  WHERE (SELECT count(*) FROM onboarding_match) = 1
  UNION ALL
  SELECT id FROM on_salary_day
  WHERE (SELECT count(*) FROM onboarding_match) = 0
    AND (SELECT count(*) FROM on_salary_day) = 1
)
UPDATE `recurring_templates`
SET `is_salary` = 1,
    `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE `id` IN (SELECT id FROM pick)
  AND NOT EXISTS (SELECT 1 FROM `recurring_templates` WHERE `is_salary` = 1);