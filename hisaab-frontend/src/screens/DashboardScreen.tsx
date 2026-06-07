import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { SummaryCard } from '../components/SummaryCard';
import { CategoryBarChart } from '../components/CategoryBarChart';
import { TransactionTypeBadge } from '../components/TransactionTypeBadge';
import { CategoryChip } from '../components/CategoryChip';
import { EmptyState } from '../components/EmptyState';
import { formatPKR, formatShortDate } from '../lib/format';
import type { MonthSummary, Transaction } from '../types/transaction';
import type { ScreenId } from '../components/NavTabs';

interface DashboardScreenProps {
  summary: MonthSummary;
  monthTransactions: Transaction[];
  onNavigate: (screen: ScreenId) => void;
  onScanReceipt: () => void;
  onAddManually: () => void;
}

// Dashboard screen — Hisaab_Design_Document.md §8.2
// "The dashboard is the homepage" (PRD §9.1) — four cards, category chart,
// and a recent-transactions panel that links into the full ledger.
export function DashboardScreen({
  summary,
  monthTransactions,
  onNavigate,
  onScanReceipt,
  onAddManually,
}: DashboardScreenProps) {
  const recent = [...monthTransactions]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 5);

  if (monthTransactions.length === 0) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-10">
        <EmptyState onScanReceipt={onScanReceipt} onAddManually={onAddManually} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard kind="income" label="Total Income" value={summary.totalIncome} index={0} />
        <SummaryCard kind="expenses" label="Total Expenses" value={summary.totalExpenses} index={1} />
        <SummaryCard kind="profit" label="Net Profit" value={summary.netProfit} index={2} />
        <SummaryCard kind="count" label="Transactions" value={summary.transactionCount} index={3} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.3, ease: [0.4, 0, 0.2, 1] }}
          className="rounded-lg border border-neutral-100 bg-white p-5 shadow-card lg:col-span-2 lg:p-6"
        >
          <h2 className="font-display text-lg font-semibold text-neutral-900">Expenses by Category</h2>
          <p className="mt-0.5 font-body text-sm text-neutral-500">Where this month's money went</p>
          <div className="mt-4">
            <CategoryBarChart expensesByCategory={summary.expensesByCategory} />
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.375, ease: [0.4, 0, 0.2, 1] }}
          className="rounded-lg border border-neutral-100 bg-white p-5 shadow-card lg:p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-neutral-900">Recent Transactions</h2>
          </div>
          <ul className="mt-3 divide-y divide-neutral-100">
            {recent.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-body text-sm font-medium text-neutral-900">{t.vendor_name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="font-body text-xs text-neutral-500">{formatShortDate(t.date)}</span>
                    <CategoryChip category={t.category} />
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <TransactionTypeBadge type={t.transaction_type} />
                  <span
                    className={`font-mono text-sm font-medium tabular-nums ${
                      t.transaction_type === 'income' ? 'text-income-text' : 'text-expense-text'
                    }`}
                  >
                    {formatPKR(t.transaction_type === 'income' ? t.total_amount : -t.total_amount, { signed: true })}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="mt-3 inline-flex items-center gap-1 font-body text-sm font-semibold text-primary-700 transition-colors hover:text-primary-900"
          >
            View all <ArrowRight size={14} aria-hidden="true" />
          </button>
        </motion.section>
      </div>
    </div>
  );
}
