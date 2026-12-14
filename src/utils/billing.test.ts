import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatINR,
  formatDateIST,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidGstin,
  isValidUpiId,
} from './formatters';
import {
  calculateCartTotals,
  calculateInvoiceBalance,
  buildCsvString,
  FREE_DELIVERY_THRESHOLD_INR,
  STANDARD_DELIVERY_FEE_INR,
} from './billing';
import { FulfilmentType, InvoiceStatus } from '../types/models';

test('formatINR formats Indian numbering system cleanly', () => {
  assert.equal(formatINR(1499), '₹1,499');
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(999.5, true), '₹999.50');
});

test('formatDateIST renders DD/MM/YYYY in Asia/Kolkata timezone', () => {
  // 2026-03-14T20:00:00Z is 2026-03-15 01:30 AM IST -> 15/03/2026
  assert.equal(formatDateIST('2026-03-14T20:00:00.000Z'), '15/03/2026');
  assert.equal(formatDateIST(null), '—');
});

test('Indian phone, pincode, GSTIN, and UPI validators enforce format', () => {
  assert.equal(isValidIndianPhone('9820411220'), true);
  assert.equal(isValidIndianPhone('+91 98204 11220'), true);
  assert.equal(isValidIndianPhone('12345'), false);

  assert.equal(isValidIndianPincode('400601'), true);
  assert.equal(isValidIndianPincode('000601'), false);

  assert.equal(isValidGstin('27AABCA9482K1Z5'), true);
  assert.equal(isValidGstin('INVALIDGST'), false);

  assert.equal(isValidUpiId('anamnetworks@icici'), true);
  assert.equal(isValidUpiId('not-a-upi'), false);
});

test('calculateCartTotals computes GST and delivery fee thresholds', () => {
  const smallCart = [
    {
      productId: 'p1',
      sku: 'SKU1',
      name: 'Dome Camera',
      brand: 'CP Plus',
      priceInr: 1000,
      gstRatePercent: 18,
      quantity: 2,
    },
  ];

  const deliveryTotals = calculateCartTotals(smallCart, FulfilmentType.DELIVERY);
  assert.equal(deliveryTotals.subtotalInr, 2000);
  assert.equal(deliveryTotals.gstTotalInr, 360);
  assert.equal(deliveryTotals.cgstInr, 180);
  assert.equal(deliveryTotals.sgstInr, 180);
  assert.equal(deliveryTotals.deliveryFeeInr, STANDARD_DELIVERY_FEE_INR);
  assert.equal(deliveryTotals.totalInr, 2360 + STANDARD_DELIVERY_FEE_INR);

  const pickupTotals = calculateCartTotals(smallCart, FulfilmentType.STORE_PICKUP);
  assert.equal(pickupTotals.deliveryFeeInr, 0);
  assert.equal(pickupTotals.totalInr, 2360);

  const freeDeliveryCart = [
    {
      productId: 'p2',
      sku: 'SKU2',
      name: 'NVR',
      brand: 'Hikvision',
      priceInr: FREE_DELIVERY_THRESHOLD_INR,
      gstRatePercent: 18,
      quantity: 1,
    },
  ];
  const freeTotals = calculateCartTotals(freeDeliveryCart, FulfilmentType.DELIVERY);
  assert.equal(freeTotals.deliveryFeeInr, 0);
  assert.equal(freeTotals.totalInr, 5900);
});

test('calculateInvoiceBalance derives unpaid, partial, pending verification, and paid states', () => {
  assert.deepEqual(calculateInvoiceBalance(1000, [], false), {
    amountPaidInr: 0,
    balanceDueInr: 1000,
    status: InvoiceStatus.UNPAID,
  });

  assert.deepEqual(calculateInvoiceBalance(1000, [400], false), {
    amountPaidInr: 400,
    balanceDueInr: 600,
    status: InvoiceStatus.PARTIALLY_PAID,
  });

  assert.deepEqual(calculateInvoiceBalance(1000, [400], true), {
    amountPaidInr: 400,
    balanceDueInr: 600,
    status: InvoiceStatus.VERIFICATION_PENDING,
  });

  assert.deepEqual(calculateInvoiceBalance(1000, [400, 600], false), {
    amountPaidInr: 1000,
    balanceDueInr: 0,
    status: InvoiceStatus.PAID,
  });
});

test('buildCsvString escapes quotes and neutralizes formula prefixes', () => {
  const csv = buildCsvString(
    ['Customer', 'Amount', 'Note'],
    [
      ['Rohan, Sharma', 1499, '=CMD()'],
      ['Priya "Tech"', 2500, 'OK'],
    ]
  );
  assert.equal(
    csv,
    'Customer,Amount,Note\r\n"Rohan, Sharma",1499,\'=CMD()\r\n"Priya ""Tech""",2500,OK'
  );
});
