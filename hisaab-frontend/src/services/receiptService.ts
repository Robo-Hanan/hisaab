import type { ExtractedReceipt } from '../types/transaction';

// ---------------------------------------------------------------------------
// Receipt extraction service — PRD §10.1.
//
// POSTs the image to the backend (server/index.js), which holds the Gemini
// API key server-side, calls Gemini Vision with the §10.2 system prompt, and
// returns the validated JSON shape defined by `ExtractedReceipt`. The image
// is sent as multipart form data and is never persisted — by either side.
// ---------------------------------------------------------------------------

export class ReceiptExtractionError extends Error {
  userMessage: string;

  constructor(userMessage: string) {
    super(userMessage);
    this.name = 'ReceiptExtractionError';
    this.userMessage = userMessage;
  }
}

const UNREACHABLE_MESSAGE = 'Could not reach AI — please try again or add manually';
const UNCLEAR_MESSAGE = 'AI could not read this receipt clearly — please add manually';

async function postReceipt(image: File): Promise<Response> {
  const formData = new FormData();
  formData.append('image', image);
  return fetch('/api/extract-receipt', { method: 'POST', body: formData });
}

/**
 * Sends a receipt image to the backend for Gemini Vision extraction.
 * PRD §10.3 — every failure mode surfaces a clear message and never silently
 * drops the transaction; the caller always has a path to manual entry.
 */
export async function extractReceipt(image: File): Promise<ExtractedReceipt> {
  let response: Response;
  try {
    response = await postReceipt(image);
  } catch {
    // Network error / timeout — retry once before surfacing manual entry (§10.3).
    try {
      response = await postReceipt(image);
    } catch {
      throw new ReceiptExtractionError(UNREACHABLE_MESSAGE);
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = typeof body?.error === 'string' ? body.error : UNREACHABLE_MESSAGE;
    throw new ReceiptExtractionError(message);
  }

  const result = await response.json().catch(() => null);
  if (!result || typeof result !== 'object') {
    throw new ReceiptExtractionError(UNCLEAR_MESSAGE);
  }

  return result as ExtractedReceipt;
}
