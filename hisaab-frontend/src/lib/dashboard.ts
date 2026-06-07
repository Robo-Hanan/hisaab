import { EXPENSE_CATEGORIES, type MonthSummary, type Transaction } from '../types/transaction';

/** "2026-05-01" -> "2026-05" */
export function monthKeyOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function transactionsForMonth(transactions: Transaction[], monthKey: string): Transaction[] {
  return transactions.filter((t) => monthKeyOf(t.date) === monthKey);
}

const emptyExpensesByCategory = () =>
  Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, 0])) as MonthSummary['expensesByCategory'];

// PRD §11.2 — Dashboard State is computed from the ledger, never stored,
// so every screen (cards, chart, tax summary) always agrees with each other.
export function summarizeMonth(transactions: Transaction[], monthKey: string): MonthSummary {
  const monthly = transactionsForMonth(transactions, monthKey);
  const expensesByCategory = emptyExpensesByCategory();

  let totalIncome = 0;
  let totalExpenses = 0;

  for (const t of monthly) {
    if (t.transaction_type === 'income') {
      totalIncome += t.total_amount;
    } else {
      totalExpenses += t.total_amount;
      if (t.category in expensesByCategory) {
        expensesByCategory[t.category as keyof typeof expensesByCategory] += t.total_amount;
      }
    }
  }

  return {
    totalIncome,
    totalExpenses,
    netProfit: totalIncome - totalExpenses,
    transactionCount: monthly.length,
    expensesByCategory,
  };
}

/** Months that actually have transactions, newest first — drives the month selector. */
export function availableMonths(transactions: Transaction[]): string[] {
  const keys = new Set(transactions.map((t) => monthKeyOf(t.date)));
  return Array.from(keys).sort((a, b) => (a < b ? 1 : -1));
}
