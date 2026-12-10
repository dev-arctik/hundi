-- src/db/migrations/0014_dedupe_recurring_pendings.sql
-- One-time data repair for F-67: removes the duplicate PENDING recurring rows left on devices by the old "Mark as recurring" bug (fixed in 406c841).
-- The old Add paths wrote a confirmed entry and a new template in one transaction but never linked them, so the materializer spawned a pending for the occurrence the user had just logged.
-- Data-only and idempotent: it never drops schema, never deletes a confirmed or skipped row, and a second run matches nothing.

-- Step 1: link the old unlinked source entry to its template as the template's first occurrence, like linkEntryAsFirstOccurrence does today.
-- A source entry is a CONFIRMED row with no template id whose bucket, kind, signed amount, description and category all equal the template's.
-- It must have been created within 5 seconds of the template, because the old Add paths wrote both rows with the same timestamp.
-- It must fall on the same local day as a PENDING row of that template, so that pending is the very occurrence the user already logged.
-- The pending's occurrence key is local midnight of the due day, so "same local day" is the 24 hours starting at that key, which needs no timezone.
-- The entry's occurrence_date becomes that key, which is exactly what toISODate(entry.date) gives.
-- Only the income row of a split carries the template id, matching addAutoSplit, because split siblings never match the template's description.
-- Anything ambiguous is left alone: a template with more than one candidate entry, or an entry matching more than one template, is not linked.
WITH source_matches AS (
  SELECT DISTINCT e.id AS entry_id, t.id AS template_id, coalesce(p.occurrence_date, p.date) AS occ
  FROM recurring_templates t
  JOIN bucket_entries p
    ON p.recurring_template_id = t.id
   AND p.status = 'pending'
   AND p.bucket_type = t.bucket_type
  JOIN bucket_entries e
    ON e.status = 'confirmed'
   AND e.recurring_template_id IS NULL
   AND e.bucket_type = t.bucket_type
   AND e.description = t.description
   AND abs(julianday(e.created_at) - julianday(t.created_at)) * 86400 <= 5
   AND julianday(e.date) >= julianday(coalesce(p.occurrence_date, p.date))
   AND julianday(e.date) < julianday(coalesce(p.occurrence_date, p.date)) + 1
  WHERE (t.bucket_type = 'income' AND e.kind = 'allocation' AND e.amount_paise = t.default_amount_paise AND e.income_source_type IS t.default_category)
     OR (t.bucket_type = 'expense' AND e.kind = 'spend' AND e.amount_paise = -t.default_amount_paise AND e.expense_category IS t.default_category AND e.payment_method IS t.default_payment_method)
     OR (t.bucket_type = 'investment' AND e.kind = 'spend' AND e.amount_paise = -t.default_amount_paise AND e.investment_type IS t.investment_type)
),
unique_matches AS (
  SELECT m.entry_id, m.template_id, m.occ
  FROM source_matches m
  WHERE (SELECT count(*) FROM source_matches x WHERE x.template_id = m.template_id) = 1
    AND (SELECT count(*) FROM source_matches x WHERE x.entry_id = m.entry_id) = 1
)
UPDATE `bucket_entries`
SET `recurring_template_id` = (SELECT u.template_id FROM unique_matches u WHERE u.entry_id = `bucket_entries`.`id`),
    `occurrence_date` = (SELECT u.occ FROM unique_matches u WHERE u.entry_id = `bucket_entries`.`id`),
    `is_recurring` = 1,
    `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE `id` IN (SELECT entry_id FROM unique_matches);
--> statement-breakpoint
-- Step 2: delete a PENDING row when a CONFIRMED row of the same template already settles the same occurrence.
-- Both sides use the materializer's occurrence key, coalesce(occurrence_date, date), and it must match exactly.
-- This also clears the pendings whose source entry Step 1 just linked.
DELETE FROM `bucket_entries`
WHERE `status` = 'pending'
  AND `recurring_template_id` IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM `bucket_entries` c
    WHERE c.status = 'confirmed'
      AND c.recurring_template_id = `bucket_entries`.`recurring_template_id`
      AND coalesce(c.occurrence_date, c.date) = coalesce(`bucket_entries`.`occurrence_date`, `bucket_entries`.`date`)
  );
--> statement-breakpoint
-- Step 3: when two or more PENDING rows remain for the same template and the same occurrence key, keep one and delete the rest.
-- The keeper is the row properly linked with occurrence_date set, and among equals the lowest id.
-- A row is deleted only when a strictly better pending exists for its occurrence, so the keeper always survives.
DELETE FROM `bucket_entries`
WHERE `status` = 'pending'
  AND `recurring_template_id` IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM `bucket_entries` q
    WHERE q.status = 'pending'
      AND q.id <> `bucket_entries`.`id`
      AND q.recurring_template_id = `bucket_entries`.`recurring_template_id`
      AND coalesce(q.occurrence_date, q.date) = coalesce(`bucket_entries`.`occurrence_date`, `bucket_entries`.`date`)
      AND (
        (q.occurrence_date IS NOT NULL AND `bucket_entries`.`occurrence_date` IS NULL)
        OR ((q.occurrence_date IS NULL) = (`bucket_entries`.`occurrence_date` IS NULL) AND q.id < `bucket_entries`.`id`)
      )
  );
