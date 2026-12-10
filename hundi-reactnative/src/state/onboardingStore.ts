// src/state/onboardingStore.ts
// Zustand store for the entire onboarding flow — the RN realization of
// 03-onboarding-flow.md §OnboardingState Model + §Onboarding State Controller.
// In-memory only; nothing is persisted until submit() runs the Done-screen
// transaction. expensesPct is DERIVED (selector below), never stored. Screens
// (Pass 2) call the setters; Done calls submit().

import { create } from 'zustand';

import { runOnboardingTransaction } from '@/db';

// ₹1,00,000 in paise — visual base for rupee amounts on the Split screen when
// salary was skipped. A module constant, NOT state (state stays clean).
export const placeholderIncomeForVisual = 10000000;

type OnboardingState = {
  // Personal Info
  name: string;
  age: number | null;
  workProfile: string | null;
  howHeard: string | null;
  // Salary
  monthlyIncomeInPaise: number;
  salaryDay: number; // 1–31; default 25
  salarySkipped: boolean;
  // Split (expensesPct is derived). Defaults = the "Balanced" preset (50/30/20):
  // expenses 50 (derived) / investments 30 / savings 20, so the Split screen opens
  // with the Balanced chip pre-selected.
  investmentsPct: number; // default 30
  savingsPct: number; // default 20
  // Submission
  isSubmitting: boolean;
  submitError: string | null;

  // Setters (mirror the controller).
  setName: (value: string) => void;
  setAge: (value: number) => void;
  setWorkProfile: (value: string) => void;
  setHowHeard: (value: string) => void;
  setMonthlyIncome: (paise: number) => void;
  setSalaryDay: (day: number) => void;
  skipSalary: () => void;
  setSplit: (investmentsPct: number, savingsPct: number) => void;
  submit: () => void;
};

// Derived expensesPct — always computed, never stored.
export const selectExpensesPct = (s: Pick<OnboardingState, 'investmentsPct' | 'savingsPct'>): number =>
  100 - s.investmentsPct - s.savingsPct;

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  name: '',
  age: null,
  workProfile: null,
  howHeard: null,
  monthlyIncomeInPaise: 0,
  salaryDay: 25,
  salarySkipped: false,
  investmentsPct: 30,
  savingsPct: 20,
  isSubmitting: false,
  submitError: null,

  setName: (value) => set({ name: value.trim() }),
  setAge: (value) => {
    // Validates 12–99; the caller validates before calling too.
    if (value < 12 || value > 99) throw new Error(`setAge: ${value} out of range 12–99`);
    set({ age: value });
  },
  setWorkProfile: (value) => set({ workProfile: value }),
  setHowHeard: (value) => set({ howHeard: value }),
  // Setting income clears the skip flag (the user provided a real value).
  setMonthlyIncome: (paise) => set({ monthlyIncomeInPaise: paise, salarySkipped: false }),
  setSalaryDay: (day) => {
    if (day < 1 || day > 31) throw new Error(`setSalaryDay: ${day} out of range 1–31`);
    set({ salaryDay: day });
  },
  skipSalary: () => set({ salarySkipped: true }),
  setSplit: (investmentsPct, savingsPct) => {
    if (investmentsPct + savingsPct > 100) {
      throw new Error(`setSplit: investments + savings (${investmentsPct + savingsPct}) > 100`);
    }
    set({ investmentsPct, savingsPct });
  },

  // Runs the full Done-screen transaction. Guards against double-submit. On
  // success the profile row commits → the route guard reacts and routes to /home.
  submit: () => {
    const s = get();
    if (s.isSubmitting) return; // double-tap guard

    // Required-field guard — name + age must be present/valid before any write.
    // This is an invalid-state case (e.g. the in-memory store reset on app
    // restart while sitting on Done), NOT a DB failure: show a friendly message
    // and return without running the transaction or logging an error (no red box).
    const nameValid = s.name.trim().length > 0;
    const ageValid = s.age != null && Number.isInteger(s.age) && s.age >= 12 && s.age <= 99;
    if (!nameValid || !ageValid) {
      set({ isSubmitting: false, submitError: 'Please complete your profile to continue.' });
      return;
    }

    set({ isSubmitting: true, submitError: null });
    try {
      runOnboardingTransaction({
        name: s.name,
        age: s.age,
        workProfile: s.workProfile,
        howHeard: s.howHeard,
        monthlyIncomeInPaise: s.monthlyIncomeInPaise,
        salaryDay: s.salaryDay,
        salarySkipped: s.salarySkipped,
        expensesPct: selectExpensesPct(s),
        investmentsPct: s.investmentsPct,
        savingsPct: s.savingsPct,
      });
      // No explicit navigation — the profile change drives the route guard.
      set({ isSubmitting: false });
    } catch (error) {
      // Simple console logger for now (no logger module yet — see report).
      console.error('onboarding_db_write_failed', error);
      set({ isSubmitting: false, submitError: 'Could not save your profile. Tap to try again.' });
    }
  },
}));
