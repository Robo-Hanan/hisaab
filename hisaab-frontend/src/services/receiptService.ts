import type { ExtractedReceipt } from '../types/transaction';

// ---------------------------------------------------------------------------
// Receipt extraction service — INTEGRATION POINT FOR THE BACKEND.
//
// PRD §10.1: the real flow POSTs the image to a backend route, which calls
// Gemini Vision server-side (the API key must never reach the browser) and
// returns the JSON shape defined in §10.2 / `ExtractedReceipt`.
//
// For the frontend build we simulate that round trip so every screen
// (upload area -> processing state -> review card -> ledger) works end to
// end on its own. Swap `mockExtractReceipt` below for a real
// `fetch('/api/extract-receipt', { method: 'POST', body: formData })`
// once the backend route exists — the rest of the UI does not need to change.
// ---------------------------------------------------------------------------

const SAMPLE_RESULTS: ExtractedReceipt[] = [
  // PRD Appendix A — exact sample extraction response
  {
    transaction_type: 'expense',
    vendor_name: 'Habib Flour Mills',
    date: '2026-05-01',
    items: [
      { description: 'Atta 50kg bag', quantity: 3, unit_price: 3800, total: 11400 },
      { description: 'Delivery charge', quantity: null, unit_price: null, total: 200 },
    ],
    subtotal: 11600,
    tax_amount: null,
    total_amount: 11600,
    currency: 'PKR',
    category: 'Inventory',
    notes: 'Paid in cash. Receipt stamp dated 1 May 2026.',
  },
  // A receipt with an unclear field — exercises the "Unclear — please verify" path
  {
    transaction_type: 'expense',
    vendor_name: 'Unknown – please check',
    date: null,
    items: [{ description: 'Assorted grocery items', quantity: null, unit_price: null, total: 4200 }],
    subtotal: 4200,
    tax_amount: null,
    total_amount: 4200,
    currency: 'PKR',
    category: 'Inventory',
    notes: 'Receipt was partially smudged — vendor name and date could not be read clearly.',
    unclear_fields: ['vendor_name', 'date'],
  },
  {
    transaction_type: 'income',
    vendor_name: 'Fatima Catering — Bulk Order',
    date: '2026-06-03',
    items: [{ description: 'Catering supplies — bulk order', quantity: null, unit_price: null, total: 18500 }],
    subtotal: 18500,
    tax_amount: null,
    total_amount: 18500,
    currency: 'PKR',
    category: 'Sales',
    notes: 'Cash receipt for bulk grocery order.',
  },
];

export class ReceiptExtractionError extends Error {
  userMessage: string;

  constructor(userMessage: string) {
    super(userMessage);
    this.name = 'ReceiptExtractionError';
    this.userMessage = userMessage;
  }
}

let callCount = 0;

/**
 * Simulates POSTing a receipt image to the backend and getting structured
 * JSON back from Gemini Vision. Cycles through canned responses so the
 * review-card flow (including the "unclear field" warning state) can be
 * demoed without a live AI call. Replace with a real API call — see header.
 */
export async function extractReceipt(image: File): Promise<ExtractedReceipt> {
  void image; // kept in the signature — the real fetch() call (see header) sends it as form data
  await new Promise((resolve) => setTimeout(resolve, 1800));

  const result = SAMPLE_RESULTS[callCount % SAMPLE_RESULTS.length];
  callCount += 1;

  // PRD §10.3 — surfaces the malformed-response path roughly 1 in 6 calls
  // so the manual-entry fallback can be exercised during rehearsal.
  if (callCount % 6 === 0) {
    throw new ReceiptExtractionError('AI could not read this receipt clearly — please add manually');
  }

  return result;
}
