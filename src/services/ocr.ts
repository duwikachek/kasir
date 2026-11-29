import { createWorker, Worker } from 'tesseract.js';
import { ReceiptOcrData } from '../types/sales';
import { parseIndonesianReceiptText } from './receiptParser';

let workerPromise: Promise<Worker> | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker('eng').catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/**
 * Converts any image dataUrl (including SVG samples or phone photos) into a
 * high-contrast PNG dataUrl on canvas for cleaner Tesseract OCR recognition.
 */
async function preprocessForOcr(dataUrl: string): Promise<string> {
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = img.width < 600 ? 2 : 1;
      const width = Math.min(1800, Math.round(img.width * scale));
      const height = Math.min(2400, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Runs real client-side OCR using Tesseract.js in the browser.
 * Never sends images to external AI APIs; returns empty fields on failure
 * so the transaction is safely routed to "Perlu dicek".
 */
export async function runBrowserOcr(
  fileName: string,
  _buyerName: string,
  dataUrl: string
): Promise<ReceiptOcrData> {
  try {
    const preparedImage = await preprocessForOcr(dataUrl);
    const worker = await getOcrWorker();
    const {
      data: { text },
    } = await worker.recognize(preparedImage);

    return parseIndonesianReceiptText(text || '', fileName);
  } catch {
    // PRD: if OCR fails to read, leave fields empty -> routed to "Perlu dicek"
    return {
      nominal: null,
      transferDateTime: '',
      senderName: '',
      recipientName: '',
      sourceBank: '',
      destBank: '',
      referenceNumber: '',
      transferStatusText: '',
    };
  }
}
