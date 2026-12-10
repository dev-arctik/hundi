-- Repair: recurring-confirmed investment SIP rows were stored POSITIVE
-- (placeholderValuesForTemplate only negated expense; confirm preserves sign).
-- A buy is money LEAVING the bucket — spends must be negative, like expense.
-- Flips every positive investment spend row (confirmed SIPs + any live pending
-- placeholders). Manual buys were always written negative, so they don't match.
UPDATE `bucket_entries`
SET `amount_paise` = -`amount_paise`
WHERE `bucket_type` = 'investment'
  AND `kind` = 'spend'
  AND `amount_paise` > 0;
