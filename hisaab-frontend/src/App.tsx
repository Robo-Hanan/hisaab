import { useState } from 'react';
import { Header } from './components/Header';
import { NavTabs, type ScreenId } from './components/NavTabs';
import { FloatingActionButton } from './components/FloatingActionButton';
import { MonthSelector } from './components/MonthSelector';
import { ManualEntryModal } from './components/ManualEntryModal';
import { ScanReceiptModal } from './components/ScanReceiptModal';
import { DashboardScreen } from './screens/DashboardScreen';
import { LedgerScreen } from './screens/LedgerScreen';
import { TaxSummaryScreen } from './screens/TaxSummaryScreen';
import { ToastProvider } from './context/ToastContext';
import { useToast } from './hooks/useToast';
import { useTransactions } from './hooks/useTransactions';
import type { Transaction } from './types/transaction';

function HisaabApp() {
  const { showToast } = useToast();
  const {
    monthTransactions,
    months,
    selectedMonth,
    setSelectedMonth,
    summary,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useTransactions();

  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  const openManualEntry = (transaction?: Transaction) => {
    setEditingTransaction(transaction ?? null);
    setManualEntryOpen(true);
  };

  const closeManualEntry = () => {
    setManualEntryOpen(false);
    setEditingTransaction(null);
  };

  const handleManualSubmit = (values: {
    date: string;
    vendor_name: string;
    category: Transaction['category'];
    transaction_type: Transaction['transaction_type'];
    total_amount: number;
  }) => {
    if (editingTransaction) {
      updateTransaction(editingTransaction.id, {
        ...values,
        items: [{ description: values.vendor_name, quantity: null, unit_price: null, total: values.total_amount }],
      });
      showToast('Transaction updated.');
    } else {
      addTransaction({
        ...values,
        source: 'manual',
        items: [{ description: values.vendor_name, quantity: null, unit_price: null, total: values.total_amount }],
        tax_amount: null,
        notes: null,
      });
      showToast('Added to your ledger.');
    }
  };

  const handleScanConfirm = (
    values: Omit<Transaction, 'id' | 'created_at' | 'source' | 'tax_amount' | 'notes'> & {
      tax_amount?: number | null;
      notes?: string | null;
    },
  ) => {
    addTransaction({
      ...values,
      source: 'scan',
      tax_amount: values.tax_amount ?? null,
      notes: values.notes ?? null,
    });
    setScanModalOpen(false);
    showToast('Added to your ledger.');
  };

  const handleDelete = (transaction: Transaction) => {
    if (window.confirm(`Remove "${transaction.vendor_name}" from your ledger? This cannot be undone.`)) {
      deleteTransaction(transaction.id);
      showToast('Transaction removed.', 'error');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <Header
        selectedMonth={selectedMonth}
        months={months}
        onMonthChange={setSelectedMonth}
        onAddManually={() => openManualEntry()}
        onScanReceipt={() => setScanModalOpen(true)}
      />
      <NavTabs active={activeScreen} onChange={setActiveScreen} />

      {/* Month selector reappears below the header on mobile, where it's hidden (Design Doc §8.1) */}
      <div className="mx-auto w-full max-w-[1280px] px-4 pt-4 sm:px-6 md:hidden lg:px-10">
        <MonthSelector selectedMonth={selectedMonth} months={months} onChange={setSelectedMonth} />
      </div>

      <main className="flex-1 pb-24 sm:pb-8">
        {activeScreen === 'dashboard' && (
          <DashboardScreen
            summary={summary}
            monthTransactions={monthTransactions}
            onNavigate={setActiveScreen}
            onScanReceipt={() => setScanModalOpen(true)}
            onAddManually={() => openManualEntry()}
          />
        )}
        {activeScreen === 'ledger' && (
          <LedgerScreen
            transactions={monthTransactions}
            onEdit={openManualEntry}
            onDelete={handleDelete}
            onScanReceipt={() => setScanModalOpen(true)}
            onAddManually={() => openManualEntry()}
          />
        )}
        {activeScreen === 'tax-summary' && <TaxSummaryScreen summary={summary} selectedMonth={selectedMonth} />}
      </main>

      <FloatingActionButton onClick={() => setScanModalOpen(true)} />

      <ManualEntryModal
        open={manualEntryOpen}
        onClose={closeManualEntry}
        onSubmit={handleManualSubmit}
        initial={editingTransaction}
      />

      <ScanReceiptModal
        open={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        onConfirm={handleScanConfirm}
        onFallbackToManual={() => openManualEntry()}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <HisaabApp />
    </ToastProvider>
  );
}
