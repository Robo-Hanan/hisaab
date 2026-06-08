import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';

// ---------------------------------------------------------------------------
// Hisaab backend — PRD §8 (System Architecture) / §10 (API & Integration).
//
// Single job: hold the Gemini API key server-side (NFR 7.4 — never exposed to
// the browser), forward the receipt image to Gemini Vision with the exact
// extraction prompt from PRD §10.2, validate the JSON it returns, and hand
// the frontend a clean transaction object. The image is held in memory only
// for the duration of the request and discarded immediately after — never
// written to disk (PRD §7.4 — "processed instantly and never stored").
// ---------------------------------------------------------------------------

const PORT = process.env.PORT || 3001;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

// PRD §10.2 — Exact system prompt. Do not modify.
const SYSTEM_PROMPT = `You are Hisaab, a bookkeeping assistant for small businesses in Pakistan.
When given an image of a receipt, bill, or invoice, extract the financial
information and return it as JSON only.

Return:
{
  "transaction_type": "expense" | "income",
  "vendor_name": "name of the shop, supplier, or client",
  "date": "date on the receipt in YYYY-MM-DD or null if unclear",
  "items": [
    {
      "description": "item or service name",
      "quantity": number or null,
      "unit_price": number or null,
      "total": number
    }
  ],
  "subtotal": number,
  "tax_amount": number or null,
  "total_amount": number,
  "currency": "PKR",
  "category": one of: "Inventory" | "Utilities" | "Transport" |
              "Equipment" | "Services" | "Salary" | "Food" | "Other",
  "notes": "anything else relevant on the receipt"
}

If an amount is unclear, include your best estimate and add
"confidence": "low" on that field. Never invent a vendor name — if
unclear, set vendor_name to "Unknown – please check".
Output ONLY valid JSON. No preamble or explanation.`;

const VALID_CATEGORIES = [
  'Inventory',
  'Utilities',
  'Transport',
  'Equipment',
  'Services',
  'Salary',
  'Food',
  'Other',
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB — generous for a phone-camera photo
});

const app = express();
app.use(cors());

class ExtractionError extends Error {
  constructor(status, userMessage) {
    super(userMessage);
    this.status = status;
    this.userMessage = userMessage;
  }
}

// PRD §10.3 — error matrix. Every failure mode maps to one of these messages;
// a transaction is never silently dropped — the frontend always offers manual entry.
const ERR = {
  unreachable: () => new ExtractionError(502, 'Could not reach AI — please try again or add manually'),
  unclear: () => new ExtractionError(422, 'AI could not read this receipt clearly — please add manually'),
};

function stripCodeFence(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

// Validates and normalizes the shape the frontend's `ExtractedReceipt` type expects.
// Anything that doesn't conform is treated as a malformed response (§10.3).
function validateExtraction(raw) {
  if (!raw || typeof raw !== 'object') throw ERR.unclear();
  if (raw.transaction_type !== 'income' && raw.transaction_type !== 'expense') throw ERR.unclear();
  if (typeof raw.vendor_name !== 'string' || !raw.vendor_name.trim()) throw ERR.unclear();
  if (!Array.isArray(raw.items)) throw ERR.unclear();
  if (typeof raw.total_amount !== 'number' || Number.isNaN(raw.total_amount)) throw ERR.unclear();

  const category = VALID_CATEGORIES.includes(raw.category) ? raw.category : 'Other';
  const unclearFields = [];

  let date = null;
  if (typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) {
    date = raw.date;
  } else {
    unclearFields.push('date');
  }

  if (raw.vendor_name === 'Unknown – please check' || raw.vendor_name === 'Unknown - please check') {
    unclearFields.push('vendor_name');
  }

  const items = raw.items.map((item) => ({
    description: typeof item?.description === 'string' ? item.description : 'Item',
    quantity: typeof item?.quantity === 'number' ? item.quantity : null,
    unit_price: typeof item?.unit_price === 'number' ? item.unit_price : null,
    total: typeof item?.total === 'number' ? item.total : 0,
  }));

  return {
    transaction_type: raw.transaction_type,
    vendor_name: raw.vendor_name.trim(),
    date,
    items,
    subtotal: typeof raw.subtotal === 'number' ? raw.subtotal : raw.total_amount,
    tax_amount: typeof raw.tax_amount === 'number' ? raw.tax_amount : null,
    total_amount: raw.total_amount,
    currency: 'PKR',
    category,
    notes: typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : null,
    ...(unclearFields.length > 0 ? { unclear_fields: unclearFields } : {}),
  };
}

async function callGeminiVision(base64Image, mimeType) {
  const body = {
    contents: [
      {
        parts: [
          { text: SYSTEM_PROMPT },
          { inline_data: { mime_type: mimeType, data: base64Image } },
        ],
      },
    ],
    generationConfig: { temperature: 0.1 },
  };

  let response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    // PRD §10.3 — network timeout: retry once, then surface manual entry.
    try {
      response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw ERR.unreachable();
    }
  }

  if (!response.ok) throw ERR.unreachable();

  const payload = await response.json().catch(() => null);
  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string' || !text.trim()) throw ERR.unclear();

  let parsed;
  try {
    parsed = JSON.parse(stripCodeFence(text));
  } catch {
    throw ERR.unclear();
  }

  return validateExtraction(parsed);
}

app.post('/api/extract-receipt', upload.single('image'), async (req, res) => {
  if (!GEMINI_API_KEY) {
    res.status(500).json({ error: 'Server is missing GEMINI_API_KEY — see server/.env.example' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'No image uploaded' });
    return;
  }

  try {
    const result = await callGeminiVision(req.file.buffer.toString('base64'), req.file.mimetype);
    res.json(result);
  } catch (err) {
    const status = err instanceof ExtractionError ? err.status : 502;
    const userMessage = err instanceof ExtractionError ? err.userMessage : ERR.unreachable().userMessage;
    res.status(status).json({ error: userMessage });
  }
  // `req.file.buffer` is GC'd once this handler returns — never persisted to disk.
});

app.listen(PORT, () => {
  console.log(`Hisaab backend listening on http://localhost:${PORT}`);
  if (!GEMINI_API_KEY) {
    console.warn('GEMINI_API_KEY is not set — /api/extract-receipt will return 500 until it is configured (see server/.env.example).');
  }
});
