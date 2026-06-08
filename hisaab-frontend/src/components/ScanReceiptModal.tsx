import { useState } from 'react';
import { Modal } from './Modal';
import { ReceiptUploadArea } from './ReceiptUploadArea';
import { ReceiptReviewCard } from './ReceiptReviewCard';
import { extractReceipt, ReceiptExtractionError } from '../services/receiptService';
import type { Category, ExtractedReceipt, Transaction, TransactionType } from '../types/transaction';

interface ScanReceiptModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (values: Omit<Transaction, 'id' | 'created_at' | 'source' | 'tax_amount' | 'notes'> & { tax_amount?: number | null; notes?: string | null }) => void;
  /** Lets the user fall back to the manual-entry form if AI extraction fails (PRD §7.2 / Risk matrix). */
  onFallbackToManual: () => void;
}

type Stage = 'upload' | 'processing' | 'review' | 'error';

// Orchestrates the scan -> AI extraction -> review -> confirm flow.
// PRD §10.3 error matrix: any extraction failure surfaces a clear message
// and a path to manual entry — a transaction is never silently dropped.
export function ScanReceiptModal({ open, onClose, onConfirm, onFallbackToManual }: ScanReceiptModalProps) {
  const [stage, setStage] = useState<Stage>('upload');
  const [extracted, setExtracted] = useState<ExtractedReceipt | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Reset to the upload stage whenever the modal opens — adjusted during
  // render (not an effect) per https://react.dev/learn/you-might-not-need-an-effect,
  // since the modal stays mounted across opens/closes for its exit animation.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStage('upload');
      setExtracted(null);
      setErrorMessage('');
    }
  }

  const handleFile = async (file: File) => {
    setStage('processing');
    try {
      const result = await extractReceipt(file);
      setExtracted(result);
      setStage('review');
    } catch (err) {
      setErrorMessage(
        err instanceof ReceiptExtractionError
          ? err.userMessage
          : 'Could not reach AI — please try again or add manually',
      );
      setStage('error');
    }
  };

  const handleConfirm = (values: {
    vendor_name: string;
    date: string;
    category: Category;
    transaction_type: TransactionType;
    total_amount: number;
  }) => {
    if (!extracted) return;
    onConfirm({
      ...values,
      items: extracted.items,
    });
  };

  const title = stage === 'review' ? 'Confirm Receipt Details' : 'Scan a Receipt';

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClassName="max-w-[640px]">
      {stage === 'review' && extracted ? (
        <ReceiptReviewCard extracted={extracted} onConfirm={handleConfirm} onDiscard={onClose} />
      ) : (
        <div className="space-y-4">
          <ReceiptUploadArea
            status={stage === 'processing' ? 'processing' : stage === 'error' ? 'error' : 'idle'}
            errorMessage={errorMessage}
            onFileSelected={handleFile}
            onRetry={() => setStage('upload')}
          />
          {stage === 'error' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onFallbackToManual();
              }}
              className="block w-full text-center font-body text-sm font-semibold text-primary-700 underline-offset-2 hover:underline"
            >
              Add this transaction manually instead
            </button>
          )}
          <p className="text-center font-body text-xs text-neutral-500">
            Your receipt is processed instantly and never stored.
          </p>
        </div>
      )}
    </Modal>
  );
}
