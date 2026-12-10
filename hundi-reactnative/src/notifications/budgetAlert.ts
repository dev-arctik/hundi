// src/notifications/budgetAlert.ts
// Pure decision for the budget-low alert — no RN/expo/DB imports, so it's
// unit-testable in isolation. Given whether the alert is enabled, whether the
// Expense balance is below the user's threshold, and the persisted latch
// (budgetAlertActive), it returns the single action the bridge should take.
// Edge-triggered: 'fire' happens only on the above→below crossing; 'reset'
// clears the latch when the balance recovers (or the alert is disabled).

export type BudgetAlertAction =
  | 'fire' // warn now + set the latch (we've told them about this episode)
  | 'reset' // clear the latch (recovered above threshold, or alert disabled)
  | 'none'; // nothing to do (steady state)

export function decideBudgetAlert(args: {
  enabled: boolean;
  belowThreshold: boolean;
  latched: boolean;
  // Whether a push can go out right now (notification permission granted).
  canDeliver: boolean;
}): BudgetAlertAction {
  const { enabled, belowThreshold, latched, canDeliver } = args;

  // Disabled — drop any latch so re-enabling can warn again, else nothing.
  if (!enabled) return latched ? 'reset' : 'none';

  // Crossed below for this episode → warn once.
  // Without permission the warning can't reach the user, so the latch stays open and the re-grant warns about the episode still running (F-83).
  if (belowThreshold && !latched) return canDeliver ? 'fire' : 'none';

  // Recovered above the threshold → re-arm for the next episode.
  if (!belowThreshold && latched) return 'reset';

  // Steady state: below+latched (already warned) or above+unlatched (fine).
  return 'none';
}
