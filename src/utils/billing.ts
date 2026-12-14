import {
  CartItem,
  FulfilmentType,
  InvoiceLineItem,
  InvoiceStatus,
} from '../types/models';

export const FREE_DELIVERY_THRESHOLD_INR = 5000;
export const STANDARD_DELIVERY_FEE_INR = 199;

export interface CartTotals {
  subtotalInr: number;
  gstTotalInr: number;
  cgstInr: number;
  sgstInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  itemCount: number;
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateCartTotals(
  items: CartItem[],
  fulfilmentType: FulfilmentType = FulfilmentType.DELIVERY
): CartTotals {
  let subtotalInr = 0;
  let gstTotalInr = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty === 0) continue;
    const lineSubtotal = roundMoney(item.priceInr * qty);
    const lineGst = roundMoney((lineSubtotal * item.gstRatePercent) / 100);
    subtotalInr = roundMoney(subtotalInr + lineSubtotal);
    gstTotalInr = roundMoney(gstTotalInr + lineGst);
    itemCount += qty;
  }

  const cgstInr = roundMoney(gstTotalInr / 2);
  const sgstInr = roundMoney(gstTotalInr - cgstInr);

  const deliveryFeeInr =
    itemCount === 0 ||
    fulfilmentType === FulfilmentType.STORE_PICKUP ||
    subtotalInr >= FREE_DELIVERY_THRESHOLD_INR
      ? 0
      : STANDARD_DELIVERY_FEE_INR;

  const totalInr = roundMoney(subtotalInr + gstTotalInr + deliveryFeeInr);

  return {
    subtotalInr,
    gstTotalInr,
    cgstInr,
    sgstInr,
    deliveryFeeInr,
    totalInr,
    itemCount,
  };
}

export function buildInvoiceLineItemsFromCart(
  items: CartItem[],
  deliveryFeeInr: number
): InvoiceLineItem[] {
  const lines: InvoiceLineItem[] = items
    .filter((i) => i.quantity > 0)
    .map((item) => {
      const taxableValueInr = roundMoney(item.priceInr * item.quantity);
      const gstAmountInr = roundMoney((taxableValueInr * item.gstRatePercent) / 100);
      return {
        description: `${item.name} (${item.sku})`,
        hsnSac: '8517',
        quantity: item.quantity,
        unitPriceInr: item.priceInr,
        gstRatePercent: item.gstRatePercent,
        taxableValueInr,
        gstAmountInr,
        totalInr: roundMoney(taxableValueInr + gstAmountInr),
      };
    });

  if (deliveryFeeInr > 0) {
    lines.push({
      description: 'Standard Local Courier & Handling',
      hsnSac: '9968',
      quantity: 1,
      unitPriceInr: deliveryFeeInr,
      gstRatePercent: 0,
      taxableValueInr: deliveryFeeInr,
      gstAmountInr: 0,
      totalInr: deliveryFeeInr,
    });
  }

  return lines;
}

export function calculateInvoiceBalance(
  totalInr: number,
  verifiedAmounts: number[],
  hasPendingVerification = false
): {
  amountPaidInr: number;
  balanceDueInr: number;
  status: InvoiceStatus;
} {
  const paid = roundMoney(
    verifiedAmounts.reduce((sum, amt) => sum + Math.max(0, amt), 0)
  );
  const clampedPaid = Math.min(roundMoney(totalInr), paid);
  const balanceDueInr = roundMoney(Math.max(0, totalInr - clampedPaid));

  let status: InvoiceStatus;
  if (balanceDueInr <= 0 && totalInr > 0) {
    status = InvoiceStatus.PAID;
  } else if (hasPendingVerification) {
    status = InvoiceStatus.VERIFICATION_PENDING;
  } else if (clampedPaid > 0) {
    status = InvoiceStatus.PARTIALLY_PAID;
  } else {
    status = InvoiceStatus.UNPAID;
  }

  return {
    amountPaidInr: clampedPaid,
    balanceDueInr,
    status,
  };
}

export function generateUniqueCode(prefix: string): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ANM-${prefix}-${yy}${mm}${dd}-${rand}`;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize CSV formula injection in spreadsheet applications
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvString(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}
