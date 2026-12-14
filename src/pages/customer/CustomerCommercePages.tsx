import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, FileText, Package, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  createOrderWithInvoice,
  fetchCompanySettings,
  fetchCustomerInvoices,
  fetchCustomerOrders,
  fetchCustomerPayments,
  fetchUserAddresses,
  submitManualPayment,
  uploadFileToStorage,
} from '../../services/firestoreService';
import { SEED_COMPANY_SETTINGS } from '../../data/seedData';
import {
  Address,
  CompanySettings,
  FulfilmentType,
  Invoice,
  InvoiceStatus,
  ManualPaymentStatus,
  Order,
  OrderPaymentMethod,
  OrderStatus,
  Payment,
  PaymentStatus,
} from '../../types/models';
import {
  buildInvoiceLineItemsFromCart,
  generateUniqueCode,
} from '../../utils/billing';
import {
  addDaysISTString,
  formatDateTimeIST,
  formatINR,
  isValidIndianPhone,
  isValidIndianPincode,
  todayISTString,
} from '../../utils/formatters';
import { createExternalGatewayAdapter, createManualUpiAdapter } from '../../utils/paymentGateway';
import { StatusLabel } from '../../components/StatusLabel';
import { InvoiceModal } from '../../components/InvoiceModal';

export const CustomerCheckoutPage: React.FC = () => {
  const { firebaseUser, userAccount, customerProfile } = useAuth();
  const { items, getTotals, clearCart } = useCart();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [settings, setSettings] = useState<CompanySettings>({
    ...SEED_COMPANY_SETTINGS,
    createdAt: '',
    updatedAt: '',
  });
  const [fulfilmentType, setFulfilmentType] = useState<FulfilmentType>(FulfilmentType.DELIVERY);
  const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>(
    OrderPaymentMethod.MANUAL_UPI
  );
  const [customerName, setCustomerName] = useState(
    userAccount?.displayName || customerProfile?.fullName || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    customerProfile?.phone || userAccount?.phone || ''
  );
  const [shippingAddress, setShippingAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void fetchCompanySettings().then(setSettings);
    if (firebaseUser) {
      void fetchUserAddresses(firebaseUser.uid).then((addrs) => {
        setAddresses(addrs);
        const def = addrs.find((a) => a.isDefault) || addrs[0];
        if (def) {
          setShippingAddress(`${def.line1}${def.line2 ? `, ${def.line2}` : ''}, ${def.city}`);
          setPincode(def.pincode);
        }
      });
    }
  }, [firebaseUser?.uid]);

  const totals = getTotals(fulfilmentType);
  const upiAdapter = createManualUpiAdapter(settings.upiId, settings.upiMerchantName || settings.companyName);
  const gatewayAdapter = createExternalGatewayAdapter(
    settings.paymentGatewayProvider || 'Razorpay',
    Boolean(settings.paymentGatewayConfigured)
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || items.length === 0) return;
    setError('');

    if (customerName.trim().length < 2) {
      setError('Enter recipient name.');
      return;
    }
    if (!isValidIndianPhone(customerPhone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (fulfilmentType === FulfilmentType.DELIVERY) {
      if (shippingAddress.trim().length < 6) {
        setError('Enter delivery address.');
        return;
      }
      if (!isValidIndianPincode(pincode)) {
        setError('Enter a valid 6-digit Indian pincode.');
        return;
      }
    }
    if (paymentMethod === OrderPaymentMethod.GATEWAY && !gatewayAdapter.isConfigured) {
      setError('Online gateway requires server configuration. Select Manual UPI, Bank Transfer, or Cash on Pickup.');
      return;
    }

    setSubmitting(true);
    try {
      const orderNumber = generateUniqueCode('ORD');
      const invoiceNumber = generateUniqueCode('INV');
      const hasManualRef = Boolean(upiRef.trim()) || Boolean(receiptFile);

      let receiptUrl = '';
      if (receiptFile) {
        receiptUrl = await uploadFileToStorage(
          `receipts/${firebaseUser.uid}/${invoiceNumber}`,
          receiptFile
        );
      }

      const lineItems = buildInvoiceLineItemsFromCart(items, totals.deliveryFeeInr);

      const { orderId } = await createOrderWithInvoice(
        {
          orderNumber,
          userId: firebaseUser.uid,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: firebaseUser.email || '',
          fulfilmentType,
          shippingAddressText:
            fulfilmentType === FulfilmentType.STORE_PICKUP
              ? settings.storePickupAddress || 'Store Pickup Counter'
              : shippingAddress.trim(),
          pincode: fulfilmentType === FulfilmentType.STORE_PICKUP ? '400601' : pincode.trim(),
          items,
          subtotalInr: totals.subtotalInr,
          gstTotalInr: totals.gstTotalInr,
          deliveryFeeInr: totals.deliveryFeeInr,
          totalInr: totals.totalInr,
          paymentMethod,
          paymentStatus: hasManualRef
            ? PaymentStatus.VERIFICATION_PENDING
            : PaymentStatus.PENDING,
          orderStatus: OrderStatus.PLACED,
          trackingNote:
            fulfilmentType === FulfilmentType.STORE_PICKUP
              ? 'Order placed for Thane store counter pickup.'
              : 'Order placed. Awaiting dispatch confirmation.',
        },
        {
          invoiceNumber,
          userId: firebaseUser.uid,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerGstin: customerProfile?.gstin || '',
          sourceType: 'order',
          lineItems,
          subtotalInr: totals.subtotalInr,
          cgstInr: totals.cgstInr,
          sgstInr: totals.sgstInr,
          totalInr: totals.totalInr,
          amountPaidInr: 0,
          balanceDueInr: totals.totalInr,
          status: hasManualRef
            ? InvoiceStatus.VERIFICATION_PENDING
            : InvoiceStatus.UNPAID,
          issueDate: todayISTString(),
          dueDate: addDaysISTString(7),
          terms: settings.invoiceTerms,
        },
        hasManualRef
          ? {
              paymentNumber: generateUniqueCode('PAY'),
              userId: firebaseUser.uid,
              customerName: customerName.trim(),
              amountInr: totals.totalInr,
              method:
                paymentMethod === OrderPaymentMethod.BANK_TRANSFER
                  ? 'bank_transfer'
                  : 'upi_manual',
              upiReferenceNumber: upiRef.trim(),
              receiptImageUrl: receiptUrl,
              payerNote: `Order ${orderNumber}`,
              status: ManualPaymentStatus.SUBMITTED,
            }
          : undefined
      );

      clearCart();
      navigate(`/customer/orders?placed=${encodeURIComponent(orderId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <Package className="h-10 w-10 text-slate-300 mx-auto" />
        <h2 className="mt-3 text-lg font-bold text-[#0B1D39]">Your cart is empty</h2>
        <p className="mt-1 text-sm text-slate-600">Add networking or CCTV hardware before checking out.</p>
        <Link
          to="/shop"
          className="mt-5 inline-block rounded-lg bg-[#0B1D39] px-5 py-2.5 text-xs font-semibold text-white"
        >
          Browse Shop
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0B1D39]">1. Fulfilment Method</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFulfilmentType(FulfilmentType.DELIVERY)}
              className={`rounded-lg border p-4 text-left transition-colors ${
                fulfilmentType === FulfilmentType.DELIVERY
                  ? 'border-[#0891B2] bg-cyan-50/40'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-[#0B1D39]">Local Courier Delivery</p>
              <p className="text-xs text-slate-600 mt-1">Free above ₹5,000, otherwise ₹199</p>
            </button>
            <button
              type="button"
              onClick={() => setFulfilmentType(FulfilmentType.STORE_PICKUP)}
              className={`rounded-lg border p-4 text-left transition-colors ${
                fulfilmentType === FulfilmentType.STORE_PICKUP
                  ? 'border-[#0891B2] bg-cyan-50/40'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-[#0B1D39]">Store Pickup (Thane West)</p>
              <p className="text-xs text-slate-600 mt-1">Free pickup at Sapphire IT Arcade counter</p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="chk-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Recipient Name
              </label>
              <input
                id="chk-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="chk-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                id="chk-phone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {fulfilmentType === FulfilmentType.DELIVERY ? (
            <div className="space-y-3">
              {addresses.length > 0 && (
                <div>
                  <label htmlFor="chk-saved-addr" className="block text-xs font-semibold text-slate-700 mb-1">
                    Use Saved Address
                  </label>
                  <select
                    id="chk-saved-addr"
                    onChange={(e) => {
                      const a = addresses.find((x) => x.id === e.target.value);
                      if (a) {
                        setShippingAddress(`${a.line1}${a.line2 ? `, ${a.line2}` : ''}, ${a.city}`);
                        setPincode(a.pincode);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Choose saved address...</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.line1}, {a.pincode}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="chk-addr" className="block text-xs font-semibold text-slate-700 mb-1">
                    Delivery Address
                  </label>
                  <input
                    id="chk-addr"
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="chk-pin" className="block text-xs font-semibold text-slate-700 mb-1">
                    Pincode
                  </label>
                  <input
                    id="chk-pin"
                    type="text"
                    maxLength={6}
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700">
              <strong className="text-[#0B1D39]">Pickup Location:</strong> {settings.storePickupAddress}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0B1D39]">2. Payment Method</h2>
          <div className="space-y-2.5 text-sm">
            {[
              { id: OrderPaymentMethod.MANUAL_UPI, label: upiAdapter.label },
              { id: OrderPaymentMethod.BANK_TRANSFER, label: 'NEFT / IMPS Bank Transfer (Manual Verification)' },
              { id: OrderPaymentMethod.CASH_ON_PICKUP, label: 'Pay at Store Counter / Cash on Pickup' },
              {
                id: OrderPaymentMethod.GATEWAY,
                label: gatewayAdapter.isConfigured
                  ? gatewayAdapter.label
                  : `${gatewayAdapter.label} — Configuration required`,
              },
            ].map((m) => (
              <label
                key={m.id}
                className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="radio"
                  name="payMethod"
                  checked={paymentMethod === m.id}
                  onChange={() => setPaymentMethod(m.id)}
                  className="text-[#0891B2]"
                />
                <span className="text-xs font-semibold text-slate-800">{m.label}</span>
              </label>
            ))}
          </div>

          {(paymentMethod === OrderPaymentMethod.MANUAL_UPI ||
            paymentMethod === OrderPaymentMethod.BANK_TRANSFER) && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              {paymentMethod === OrderPaymentMethod.MANUAL_UPI ? (
                <div>
                  <p className="font-semibold text-[#0B1D39]">
                    Pay via UPI ID: <span className="font-mono text-[#0891B2]">{settings.upiId}</span>
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    Merchant: {settings.upiMerchantName}. You can enter your UTR reference now or submit payment later from Invoices.
                  </p>
                </div>
              ) : (
                <div className="font-mono text-slate-700 space-y-0.5">
                  <p>{settings.bankAccountName}</p>
                  <p>{settings.bankName} · A/C: {settings.bankAccountNumber} · IFSC: {settings.bankIfsc}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="chk-utr" className="block font-semibold text-slate-700 mb-1">
                    UPI / UTR Reference (Optional now)
                  </label>
                  <input
                    id="chk-utr"
                    type="text"
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    placeholder="432819048211"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="chk-receipt" className="block font-semibold text-slate-700 mb-1">
                    Receipt Screenshot (Optional)
                  </label>
                  <input
                    id="chk-receipt"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0B1D39]">Order Summary</h2>
        <ul className="divide-y divide-slate-100 text-xs">
          {items.map((item) => (
            <li key={item.productId} className="py-2.5 flex justify-between gap-3">
              <span className="text-slate-700">
                {item.name} × <strong className="font-mono">{item.quantity}</strong>
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                {formatINR(item.priceInr * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs text-slate-600">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums text-slate-900">{formatINR(totals.subtotalInr, true)}</span>
          </div>
          <div className="flex justify-between">
            <span>CGST + SGST</span>
            <span className="font-mono tabular-nums text-slate-900">{formatINR(totals.gstTotalInr, true)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery Fee</span>
            <span className="font-mono tabular-nums text-slate-900">
              {totals.deliveryFeeInr === 0 ? 'Free' : formatINR(totals.deliveryFeeInr, true)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#0B1D39]">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">{formatINR(totals.totalInr, true)}</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#0891B2] py-3 px-4 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
        >
          {submitting ? 'Placing Order & Generating Invoice...' : 'Place Hardware Order'}
        </button>
      </div>
    </form>
  );
};

export const CustomerOrdersPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    fetchCustomerOrders(firebaseUser.uid)
      .then(setOrders)
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#0B1D39]">Order History &amp; Tracking</h2>
          <p className="text-xs text-slate-600">Track fulfilment, dispatch notes, and payment status for hardware orders.</p>
        </div>
        <Link to="/shop" className="rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white">
          Shop Hardware
        </Link>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          No hardware orders placed yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-sm font-bold text-[#0B1D39]">{order.orderNumber}</span>
                  <span className="ml-3 text-xs text-slate-500">
                    {formatDateTimeIST(order.createdAt)} · {order.fulfilmentType === FulfilmentType.STORE_PICKUP ? 'Store Pickup' : 'Delivery'}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <StatusLabel status={order.orderStatus} />
                  <StatusLabel status={order.paymentStatus} />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="text-slate-600 space-y-1">
                  <p>
                    {order.items.map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                  </p>
                  {order.trackingNote && <p className="text-slate-500">Update: {order.trackingNote}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-base font-bold font-mono tabular-nums text-[#0B1D39]">
                    {formatINR(order.totalInr, true)}
                  </p>
                  <Link
                    to="/customer/invoices"
                    className="text-xs font-semibold text-[#0891B2] hover:underline"
                  >
                    View GST Invoice &amp; Pay
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const CustomerInvoicesPage: React.FC = () => {
  const { firebaseUser, userAccount } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<CompanySettings>({
    ...SEED_COMPANY_SETTINGS,
    createdAt: '',
    updatedAt: '',
  });
  const [loading, setLoading] = useState(true);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);

  const [amountInr, setAmountInr] = useState('');
  const [method, setMethod] = useState<'upi_manual' | 'bank_transfer'>('upi_manual');
  const [upiRef, setUpiRef] = useState('');
  const [payerNote, setPayerNote] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const loadAll = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [invs, pays, cfg] = await Promise.all([
        fetchCustomerInvoices(firebaseUser.uid),
        fetchCustomerPayments(firebaseUser.uid),
        fetchCompanySettings(),
      ]);
      setInvoices(invs);
      setPayments(pays);
      setSettings(cfg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [firebaseUser?.uid]);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !payingInvoice?.id) return;
    setErrMsg('');
    const amt = Number(amountInr);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrMsg('Enter a valid INR payment amount.');
      return;
    }
    if (!upiRef.trim()) {
      setErrMsg('Please enter your UPI UTR or bank transaction reference number.');
      return;
    }

    setSubmitting(true);
    try {
      let receiptImageUrl = '';
      if (receiptFile) {
        receiptImageUrl = await uploadFileToStorage(
          `receipts/${firebaseUser.uid}/${payingInvoice.invoiceNumber}`,
          receiptFile
        );
      }

      await submitManualPayment({
        paymentNumber: generateUniqueCode('PAY'),
        invoiceId: payingInvoice.id,
        orderId: payingInvoice.sourceType === 'order' ? payingInvoice.sourceId : '',
        userId: firebaseUser.uid,
        customerName: userAccount?.displayName || firebaseUser.email || 'Customer',
        amountInr: amt,
        method,
        upiReferenceNumber: method === 'upi_manual' ? upiRef.trim() : '',
        bankReference: method === 'bank_transfer' ? upiRef.trim() : '',
        receiptImageUrl,
        payerNote: payerNote.trim(),
        status: ManualPaymentStatus.SUBMITTED,
      });

      setMsg(`Payment reference submitted for ${payingInvoice.invoiceNumber}. Admin will verify shortly.`);
      setPayingInvoice(null);
      setUpiRef('');
      setPayerNote('');
      setReceiptFile(null);
      await loadAll();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to submit payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#0B1D39]">Invoices &amp; Manual UPI Payments</h2>
        <p className="text-xs text-slate-600">
          Download GST tax invoices and submit UPI UTR references or bank transfer receipts for verification.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {payingInvoice && (
        <form onSubmit={handlePaymentSubmit} className="rounded-xl border border-[#0891B2] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0B1D39]">
              Record Payment for {payingInvoice.invoiceNumber}
            </h3>
            <button
              type="button"
              onClick={() => setPayingInvoice(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1">
            <p>
              UPI ID: <strong className="font-mono text-[#0891B2]">{settings.upiId}</strong> ({settings.upiMerchantName})
            </p>
            <p>
              Bank Transfer: {settings.bankName} · A/C <span className="font-mono">{settings.bankAccountNumber}</span> · IFSC <span className="font-mono">{settings.bankIfsc}</span>
            </p>
          </div>

          {errMsg && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {errMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pay-method" className="block text-xs font-semibold text-slate-700 mb-1">
                Method
              </label>
              <select
                id="pay-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as 'upi_manual' | 'bank_transfer')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="upi_manual">Manual UPI</option>
                <option value="bank_transfer">NEFT / IMPS Bank</option>
              </select>
            </div>
            <div>
              <label htmlFor="pay-amt" className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Paid (INR)
              </label>
              <input
                id="pay-amt"
                type="number"
                step="0.01"
                required
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="pay-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                UPI UTR / Bank Ref Number
              </label>
              <input
                id="pay-ref"
                type="text"
                required
                value={upiRef}
                onChange={(e) => setUpiRef(e.target.value)}
                placeholder="432819048211"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pay-note" className="block text-xs font-semibold text-slate-700 mb-1">
                Payer Note (Optional)
              </label>
              <input
                id="pay-note"
                type="text"
                value={payerNote}
                onChange={(e) => setPayerNote(e.target.value)}
                placeholder="Paid via GPay"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pay-file" className="block text-xs font-semibold text-slate-700 mb-1">
                Upload Payment Receipt (JPG/PNG/PDF)
              </label>
              <input
                id="pay-file"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0891B2] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {submitting ? 'Submitting...' : 'Submit Payment for Verification'}
          </button>
        </form>
      )}

      {/* Invoices Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#0B1D39]">Tax Invoices</h3>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">No invoices issued yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice #</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Balance Due</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-[#0B1D39]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{inv.issueDate}</td>
                    <td className="px-4 py-3 font-mono text-right tabular-nums text-slate-900">
                      {formatINR(inv.totalInr, true)}
                    </td>
                    <td className="px-4 py-3 font-mono text-right tabular-nums font-semibold text-slate-900">
                      {formatINR(inv.balanceDueInr, true)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={inv.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setPreviewInvoice(inv)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <FileText className="h-3 w-3" /> View / Download
                      </button>
                      {inv.balanceDueInr > 0 && inv.status !== InvoiceStatus.VOID && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingInvoice(inv);
                            setAmountInr(String(inv.balanceDueInr));
                          }}
                          className="inline-flex items-center rounded bg-[#0891B2] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0E7490]"
                        >
                          Submit Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Submissions */}
      {payments.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#0B1D39]">Submitted Payment Records</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Payment #</th>
                  <th className="px-4 py-2.5 font-semibold">Reference / UTR</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-800">{p.paymentNumber}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">
                      {p.upiReferenceNumber || p.bankReference || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums">
                      {formatINR(p.amountInr, true)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusLabel status={p.status} />
                      {p.rejectionReason && (
                        <span className="block text-[11px] text-red-600 mt-0.5">{p.rejectionReason}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <InvoiceModal
        invoice={previewInvoice}
        settings={settings}
        onClose={() => setPreviewInvoice(null)}
      />
    </div>
  );
};
