// src/db/migrate.ts
// DB bootstrap: runs the bundled Drizzle migrations at startup, then seeds the two singleton rows (idempotent insert-if-absent) per 02-data-model.md §Seed Data — profile (id=1, name='', onboarding_completed=false) and app_settings (id=1, 60/30/10 + v3 notification defaults).
// useDbBootstrap() returns {ready, error} so the app shell can gate rendering on it.

import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import migrations from './migrations/migrations';
import { appSettings, categories, profile } from './schema';

// Insert the singleton defaults only if absent — safe to run on every boot.
// Default split is 60-30-10; notification toggles + threshold come from column
// defaults, so the seed need not set them explicitly.
function seedDefaults() {
  const now = new Date().toISOString();
  // onConflictDoNothing on the id=1 primary key makes this idempotent.
  db.insert(profile)
    .values({ id: 1, name: '', onboardingCompleted: false, createdAt: now, updatedAt: now })
    .onConflictDoNothing()
    .run();
  db.insert(appSettings)
    .values({ id: 1, expensesPct: 60, investmentsPct: 30, savingsPct: 10, updatedAt: now })
    .onConflictDoNothing()
    .run();
  // Taxonomy seeds — minimal per product decision; users add the rest via the
  // Add Category sheets. Idempotent via the unique (taxonomy, name) index.
  // Remaining taxonomies (spend_reason, investment_type) seed with their builds.
  db.insert(categories)
    .values([
      { taxonomy: 'income', name: 'Salary', icon: 'payments', isSeed: true, createdAt: now },
      { taxonomy: 'income', name: 'Freelance', icon: 'work', isSeed: true, createdAt: now },
      { taxonomy: 'expense', name: 'Food & Dining', icon: 'restaurant', isSeed: true, createdAt: now },
      { taxonomy: 'expense', name: 'Groceries', icon: 'shopping_cart', isSeed: true, createdAt: now },
      { taxonomy: 'expense', name: 'Bills', icon: 'receipt_long', isSeed: true, createdAt: now },
      { taxonomy: 'expense', name: 'Shopping', icon: 'shopping_bag', isSeed: true, createdAt: now },
      { taxonomy: 'payment_method', name: 'GPay', icon: 'account_balance_wallet', isSeed: true, createdAt: now },
      { taxonomy: 'payment_method', name: 'Cash', icon: 'money', isSeed: true, createdAt: now },
      { taxonomy: 'payment_method', name: 'UPI', icon: 'currency_rupee', isSeed: true, createdAt: now },
      { taxonomy: 'payment_method', name: 'Debit Card', icon: 'credit_card', isSeed: true, createdAt: now },
      { taxonomy: 'payment_method', name: 'Credit Card', icon: 'credit_score', isSeed: true, createdAt: now },
      { taxonomy: 'spend_reason', name: 'Medical', icon: 'medical_services', isSeed: true, createdAt: now },
      { taxonomy: 'spend_reason', name: 'Car repair', icon: 'car_repair', isSeed: true, createdAt: now },
      { taxonomy: 'spend_reason', name: 'Family help', icon: 'volunteer_activism', isSeed: true, createdAt: now },
      { taxonomy: 'spend_reason', name: 'Home repair', icon: 'home_repair_service', isSeed: true, createdAt: now },
      { taxonomy: 'spend_reason', name: 'Education', icon: 'school', isSeed: true, createdAt: now },
      { taxonomy: 'investment_type', name: 'Stocks', icon: 'candlestick_chart', isSeed: true, createdAt: now },
      { taxonomy: 'investment_type', name: 'Mutual Fund', icon: 'trending_up', isSeed: true, createdAt: now },
      { taxonomy: 'investment_type', name: 'SmallCase', icon: 'auto_graph', isSeed: true, createdAt: now },
      { taxonomy: 'investment_type', name: 'ETF', icon: 'bar_chart', isSeed: true, createdAt: now },
      { taxonomy: 'investment_type', name: 'Bonds', icon: 'receipt_long', isSeed: true, createdAt: now },
      { taxonomy: 'investment_type', name: 'Other', icon: 'more_horiz', isSeed: true, createdAt: now },
    ])
    .onConflictDoNothing()
    .run();
}

type BootstrapState = { ready: boolean; error: Error | undefined };

/**
 * Runs migrations, then seeds once they succeed.
 * Returns the bootstrap status so the root layout can show a loading state until `ready`.
 */
export function useDbBootstrap(): BootstrapState {
  const [state, setState] = useState<BootstrapState>({ ready: false, error: undefined });

  // Drizzle's migrate() is the same call its useMigrations hook makes; chaining the seed onto it flips `ready` once, after both finish.
  // A seed failure therefore surfaces as `error`, exactly like a migration failure.
  useEffect(() => {
    migrate(db, migrations)
      .then(() => {
        seedDefaults();
        setState({ ready: true, error: undefined });
      })
      .catch((error: Error) => setState({ ready: false, error }));
  }, []);

  return state;
}
