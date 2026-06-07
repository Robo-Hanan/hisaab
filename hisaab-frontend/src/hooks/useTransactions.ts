import { useCallback, useMemo, useState } from 'react';
import { demoTransactions } from '../data/demoTransactions';
import { availableMonths, summarizeMonth } from '../lib/dashboard';
import type { Transaction } from '../types/transaction';

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `txn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Owns the in-session ledger (PRD §8.2 — React state, no backend persistence
 * for the MVP). `addTransaction` is the single entry point used by both the
 * manual-entry form and the AI review-card confirm action, so every write
 * path produces a fully-shaped `Transaction` and the dashboard stays in sync.
 */
export function useTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>(demoTransactions);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const months = availableMonths(demoTransactions);
    return months[0] ?? new Date().toISOString().slice(0, 7);
  });

  const months = useMemo(() => availableMonths(transactions), [transactions]);

  const addTransaction = useCallback(
    (input: Omit<Transaction, 'id' | 'created_at'>) => {
      const transaction: Transaction = {
        ...input,
        id: newId(),
        created_at: new Date().toISOString(),
      };
      setTransactions((prev) => [transaction, ...prev]);
      return transaction;
    },
    [],
  );

  const updateTransaction = useCallback((id: string, patch: Partial<Transaction>) => {
    setTransactions((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const summary = useMemo(() => summarizeMonth(transactions, selectedMonth), [transactions, selectedMonth]);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.date.slice(0, 7) === selectedMonth),
    [transactions, selectedMonth],
  );

  return {
    transactions,
    monthTransactions,
    months,
    selectedMonth,
    setSelectedMonth,
    summary,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  };
}

export type UseTransactionsReturn = ReturnType<typeof useTransactions>;
