import React, { useEffect, useState } from 'react';
import { createUserWithEmailAndPassword, sendEmailVerification, signOut, updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Download, FileSpreadsheet, KeyRound, MessageSquareText, Send, ShieldAlert, UserPlus } from 'lucide-react';
import { StatusLabel } from '../../components/StatusLabel';
import { db, getSecondaryProvisioningAuth } from '../../firebase';
import {
  adminCreateDoc,
  adminUpdateDoc,
  adminUpsertDoc,
  createUserNotification,
} from '../../services/firestoreService';
import {
  fetchSmsGatewayStatus,
  sendFast2SmsAlert,
  SmsGatewayStatus,
} from '../../services/smsService';
import {
  Fast2SmsRoute,
  parseIndianPhoneList,
  renderSmsTemplate,
  SMS_TEMPLATES,
  SmsTemplateKey,
} from '../../utils/fast2sms';
import {
  InvoiceStatus,
  ManualPaymentStatus,
  Order,
  OrderStatus,
  Payment,
  PaymentStatus,
  UserRole,
} from '../../types/models';
import {
  buildCsvString,
  calculateInvoiceBalance,
  generateUniqueCode,
  roundMoney,
} from '../../utils/billing';
import {
  addDaysISTString,
  formatDateTimeIST,
  formatEnumLabel,
  formatINR,
  todayISTString,
} from '../../utils/formatters';
import { useAdminData } from './adminContext';

export const AdminOrdersBillingPage: React.FC = () => {
  const { actor, users, orders, invoices, payments, settings, refreshAll, audit } = useAdminData();
  const customers = users.filter((u) => u.role === UserRole.CUSTOMER);

  const [invUserId, setInvUserId] = useState(customers[0]?.uid || '');
  const [invSourceType, setInvSourceType] = useState<
    'subscription' | 'cctv_service' | 'installation' | 'order'
  >('subscription');
  const [invDesc, setInvDesc] = useState('Monthly Fiber Broadband Renewal');
  const [invUnitPrice, setInvUnitPrice] = useState('699');
  const [invGstRate, setInvGstRate] = useState('18');
  const [creatingInv, setCreatingInv] = useState(false);

  const [trackingNotes, setTrackingNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');

  const handleUpdateOrder = async (order: Order & { id: string }, orderStatus: OrderStatus) => {
    setBusyId(order.id);
    try {
      const note = trackingNotes[order.id] ?? order.trackingNote ?? '';
      await adminUpdateDoc(
        'orders',
        order.id,
        { orderStatus, trackingNote: note },
        actor.uid
      );
      await createUserNotification(
        {
          userId: order.userId,
          title: `Order ${order.orderNumber} Updated`,
          body: `Order status is now ${formatEnumLabel(orderStatus)}.`,
          category: 'order',
          linkPath: '/customer/orders',
          isRead: false,
        },
        actor.uid
      );
      await audit('UPDATE_ORDER', 'orders', order.id, `${order.orderNumber} -> ${orderStatus}`);
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyPayment = async (
    pay: Payment & { id: string },
    decision: ManualPaymentStatus.VERIFIED | ManualPaymentStatus.REJECTED
  ) => {
    setBusyId(pay.id);
    setBanner('');
    try {
      await adminUpdateDoc(
        'payments',
        pay.id,
        {
          status: decision,
          verifiedBy: actor.uid,
          rejectionReason:
            decision === ManualPaymentStatus.REJECTED
              ? 'Reference number could not be matched in bank/UPI statement.'
              : '',
        },
        actor.uid
      );

      const inv = invoices.find((i) => i.id === pay.invoiceId);
      if (inv) {
        const verifiedAmounts = payments
          .filter(
            (p) =>
              p.invoiceId === inv.id &&
              (p.id === pay.id
                ? decision === ManualPaymentStatus.VERIFIED
                : p.status === ManualPaymentStatus.VERIFIED)
          )
          .map((p) => p.amountInr);

        const stillPending = payments.some(
          (p) => p.invoiceId === inv.id && p.id !== pay.id && p.status === ManualPaymentStatus.SUBMITTED
        );

        const nextBal = calculateInvoiceBalance(inv.totalInr, verifiedAmounts, stillPending);
        await adminUpdateDoc(
          'invoices',
          inv.id,
          {
            amountPaidInr: nextBal.amountPaidInr,
            balanceDueInr: nextBal.balanceDueInr,
            status: nextBal.status,
          },
          actor.uid
        );

        if (pay.orderId) {
          await adminUpdateDoc(
            'orders',
            pay.orderId,
            {
              paymentStatus:
                nextBal.status === InvoiceStatus.PAID
                  ? PaymentStatus.PAID
                  : decision === ManualPaymentStatus.REJECTED
                    ? PaymentStatus.FAILED
                    : PaymentStatus.PENDING,
            },
            actor.uid
          );
        }
      }

      await createUserNotification(
        {
          userId: pay.userId,
          title:
            decision === ManualPaymentStatus.VERIFIED
              ? `Payment Verified (${pay.paymentNumber})`
              : `Payment Rejected (${pay.paymentNumber})`,
          body:
            decision === ManualPaymentStatus.VERIFIED
              ? `We verified your payment of ${formatINR(pay.amountInr)}.`
              : `Payment of ${formatINR(pay.amountInr)} was rejected. Please re-submit with valid UPI UTR.`,
          category: 'payment',
          linkPath: '/customer/invoices',
          isRead: false,
        },
        actor.uid
      );

      await audit(
        decision === ManualPaymentStatus.VERIFIED ? 'VERIFY_PAYMENT' : 'REJECT_PAYMENT',
        'payments',
        pay.id,
        `${pay.paymentNumber} (${formatINR(pay.amountInr)}) -> ${decision}`
      );
      setBanner(`Payment ${pay.paymentNumber} marked as ${decision}.`);
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const customer = users.find((u) => u.uid === invUserId);
    if (!customer) return;
    setCreatingInv(true);
    try {
      const taxable = roundMoney(Number(invUnitPrice) || 0);
      const gstRate = Number(invGstRate) || 0;
      const gstAmt = roundMoney((taxable * gstRate) / 100);
      const cgstInr = roundMoney(gstAmt / 2);
      const sgstInr = roundMoney(gstAmt - cgstInr);
      const totalInr = roundMoney(taxable + gstAmt);
      const invoiceNumber = generateUniqueCode('INV');
      const id = `inv_${Date.now()}`;

      await adminCreateDoc(
        'invoices',
        id,
        {
          invoiceNumber,
          userId: customer.uid,
          customerName: customer.displayName,
          customerPhone: customer.phone || '',
          sourceType: invSourceType,
          lineItems: [
            {
              description: invDesc.trim(),
              hsnSac: '9984',
              quantity: 1,
              unitPriceInr: taxable,
              gstRatePercent: gstRate,
              taxableValueInr: taxable,
              gstAmountInr: gstAmt,
              totalInr,
            },
          ],
          subtotalInr: taxable,
          cgstInr,
          sgstInr,
          totalInr,
          amountPaidInr: 0,
          balanceDueInr: totalInr,
          status: InvoiceStatus.UNPAID,
          issueDate: todayISTString(),
          dueDate: addDaysISTString(7),
          terms: settings.invoiceTerms || '',
        },
        actor.uid
      );

      await createUserNotification(
        {
          userId: customer.uid,
          title: `New Invoice Generated: ${invoiceNumber}`,
          body: `Amount due ${formatINR(totalInr)} due by ${addDaysISTString(7)}.`,
          category: 'payment',
          linkPath: '/customer/invoices',
          isRead: false,
        },
        actor.uid
      );
      await audit('GENERATE_INVOICE', 'invoices', id, `Generated ${invoiceNumber} for ${customer.displayName}`);
      setBanner(`Generated invoice ${invoiceNumber} (${formatINR(totalInr)}).`);
      await refreshAll();
    } finally {
      setCreatingInv(false);
    }
  };

  return (
    <div className="space-y-8">
      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {banner}
        </div>
      )}

      {/* Manual Payment Verification Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-[#0B1D39]">
            Payments &amp; UPI Verification Queue ({payments.length})
          </h2>
        </div>
        {payments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No payments submitted yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Payment # &amp; Customer</th>
                  <th className="px-4 py-3 font-semibold">Method &amp; UTR / Ref</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Receipt</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-[#0B1D39]">{p.paymentNumber}</div>
                      <div className="text-slate-600">{p.customerName || p.userId}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <div>{formatEnumLabel(p.method)}</div>
                      <div className="text-slate-600">
                        {p.upiReferenceNumber || p.bankReference || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{formatINR(p.amountInr)}</td>
                    <td className="px-4 py-3">
                      {p.receiptImageUrl ? (
                        <a
                          href={p.receiptImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0891B2] font-semibold hover:underline"
                        >
                          View Receipt
                        </a>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {p.status === ManualPaymentStatus.SUBMITTED && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => void handleVerifyPayment(p, ManualPaymentStatus.VERIFIED)}
                            className="rounded bg-emerald-700 px-2.5 py-1 text-white font-semibold hover:bg-emerald-800"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => void handleVerifyPayment(p, ManualPaymentStatus.REJECTED)}
                            className="rounded border border-red-300 px-2.5 py-1 text-red-700 font-semibold hover:bg-red-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Orders Fulfilment */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-[#0B1D39]">Hardware Orders ({orders.length})</h2>
        </div>
        {orders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No hardware orders yet.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {orders.map((o) => (
              <div key={o.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-[#0B1D39]">{o.orderNumber}</span>
                    <StatusLabel status={o.orderStatus} />
                    <StatusLabel status={o.paymentStatus} />
                  </div>
                  <p className="text-xs text-slate-700">
                    {o.customerName} • {formatEnumLabel(o.fulfilmentType)} •{' '}
                    <span className="font-semibold tabular-nums">{formatINR(o.totalInr)}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Tracking / Pickup note"
                    value={trackingNotes[o.id] ?? o.trackingNote ?? ''}
                    onChange={(e) =>
                      setTrackingNotes((prev) => ({ ...prev, [o.id]: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <select
                    disabled={busyId === o.id}
                    value={o.orderStatus}
                    onChange={(e) => void handleUpdateOrder(o, e.target.value as OrderStatus)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {Object.values(OrderStatus).map((st) => (
                      <option key={st} value={st}>
                        {formatEnumLabel(st)}
                      </option>
                    ))}
                  </select>
                  {o.customerPhone && (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={async () => {
                        setBusyId(o.id);
                        setBanner('');
                        try {
                          const res = await sendFast2SmsAlert({
                            numbers: [o.customerPhone || ''],
                            message: renderSmsTemplate('order_dispatched', {
                              code: o.orderNumber,
                              status: formatEnumLabel(o.orderStatus),
                            }),
                          });
                          await audit(
                            'SEND_SMS_ALERT',
                            'orders',
                            o.id,
                            `Dispatched order SMS to ${o.customerPhone} (${res.requestId || 'ok'})`
                          );
                          setBanner(`SMS dispatched via Fast2SMS to ${o.customerPhone}.`);
                        } catch (err) {
                          setBanner(err instanceof Error ? err.message : 'SMS send failed.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50"
                    >
                      <Send className="w-3 h-3 text-[#0891B2]" aria-hidden="true" />
                      Send SMS
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Custom Invoice Generator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerateInvoice}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0B1D39]">Generate GST Tax Invoice</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Customer</label>
            <select
              required
              value={invUserId}
              onChange={(e) => setInvUserId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Select customer...</option>
              {customers.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.displayName} ({c.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Source Type</label>
            <select
              value={invSourceType}
              onChange={(e) =>
                setInvSourceType(
                  e.target.value as 'subscription' | 'cctv_service' | 'installation' | 'order'
                )
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="subscription">Fiber Subscription Renewal</option>
              <option value="cctv_service">CCTV Service / AMC</option>
              <option value="installation">Installation Fee</option>
              <option value="order">Hardware Order</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Line Item Description</label>
            <input
              type="text"
              required
              value={invDesc}
              onChange={(e) => setInvDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Taxable ₹</label>
              <input
                type="number"
                required
                value={invUnitPrice}
                onChange={(e) => setInvUnitPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GST %</label>
              <select
                value={invGstRate}
                onChange={(e) => setInvGstRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
              >
                <option value="0">0%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingInv || !invUserId}
            className="w-full rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-50"
          >
            {creatingInv ? 'Generating...' : 'Generate Invoice'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-[#0B1D39]">Invoices ({invoices.length})</h3>
          </div>
          <div className="divide-y divide-slate-200 max-h-80 overflow-y-auto">
            {invoices.map((inv) => (
              <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-mono font-semibold text-[#0B1D39]">{inv.invoiceNumber}</span>
                  <p className="text-slate-700">{inv.customerName || inv.userId}</p>
                  <p className="text-slate-500">Issued {inv.issueDate}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold tabular-nums">{formatINR(inv.totalInr)}</p>
                  <StatusLabel status={inv.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export const AdminStaffPage: React.FC = () => {
  const { actor, users, customerProfiles, staffInvites, refreshAll, audit } = useAdminData();

  const [techName, setTechName] = useState('');
  const [techEmail, setTechEmail] = useState('');
  const [techPhone, setTechPhone] = useState('');
  const [techPassword, setTechPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleCreateTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setStatusMsg('');
    setErrorMsg('');

    try {
      const secondaryAuth = getSecondaryProvisioningAuth();
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        techEmail.trim(),
        techPassword
      );
      await updateProfile(cred.user, { displayName: techName.trim() });
      await sendEmailVerification(cred.user);

      // Admin's primary Firestore session writes users/{uid} with role = technician
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: techEmail.trim().toLowerCase(),
        displayName: techName.trim(),
        phone: techPhone.trim(),
        role: UserRole.TECHNICIAN,
        isActive: true,
        fcmTokens: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });

      await signOut(secondaryAuth);
      await audit(
        'CREATE_TECHNICIAN',
        'users',
        cred.user.uid,
        `Created technician account for ${techEmail.trim()}`
      );
      setStatusMsg(
        `Technician account created for ${techEmail.trim()}. A verification email has been sent to their inbox.`
      );
      setTechName('');
      setTechEmail('');
      setTechPhone('');
      setTechPassword('');
      await refreshAll();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create technician account.';
      if (message.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Configuration required: Enable Email/Password authentication in Firebase Console -> Authentication -> Sign-in method before creating technician passwords.'
        );
      } else {
        setErrorMsg(message);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleRoleOrActiveChange = async (
    uid: string,
    updates: { role?: UserRole; isActive?: boolean }
  ) => {
    await adminUpdateDoc('users', uid, updates, actor.uid);
    await audit('UPDATE_USER_ACCESS', 'users', uid, JSON.stringify(updates));
    await refreshAll();
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateTechnician}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0B1D39] flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
            Create Technician Account
          </h2>
          <p className="text-xs text-slate-600">
            Creates an authenticated technician login using a secondary session without interrupting your admin login.
          </p>

          {statusMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={techName}
              onChange={(e) => setTechName(e.target.value)}
              placeholder="Karthik Gowda"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
            <input
              type="email"
              required
              value={techEmail}
              onChange={(e) => setTechEmail(e.target.value)}
              placeholder="karthik.tech@anamnetworks.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
            <input
              type="tel"
              required
              value={techPhone}
              onChange={(e) => setTechPhone(e.target.value)}
              placeholder="+91 98450 11122"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Temporary Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={techPassword}
              onChange={(e) => setTechPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-lg bg-[#0891B2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            {creating ? 'Provisioning Account...' : 'Create Technician'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#0B1D39]">
                Portal Users &amp; Staff Roles ({users.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name &amp; Email</th>
                    <th className="px-4 py-3 font-semibold">Phone</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold text-right">Account Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{u.displayName}</div>
                        <div className="text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{u.phone || '—'}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            void handleRoleOrActiveChange(u.uid, { role: e.target.value as UserRole })
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value={UserRole.CUSTOMER}>Customer</option>
                          <option value={UserRole.TECHNICIAN}>Technician</option>
                          <option value={UserRole.ADMIN}>Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void handleRoleOrActiveChange(u.uid, { isActive: !u.isActive })
                          }
                          className={`text-xs font-semibold ${
                            u.isActive ? 'text-emerald-700' : 'text-red-700'
                          } hover:underline`}
                        >
                          {u.isActive ? 'Active (Disable)' : 'Suspended (Enable)'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-xs font-bold text-[#0B1D39] uppercase tracking-wide mb-2">
              Customer Directory ({customerProfiles.length}) &amp; Staff Invites ({staffInvites.length})
            </h3>
            <p className="text-xs text-slate-600">
              {customerProfiles.length} verified customer billing profiles stored. Customers can update phone numbers and GSTIN in their Customer Portal profile.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminSettingsExportsPage: React.FC = () => {
  const {
    actor,
    settings,
    customerProfiles,
    tickets,
    orders,
    products,
    payments,
    auditLogs,
    refreshAll,
    audit,
  } = useAdminData();

  const [form, setForm] = useState({
    companyName: settings.companyName,
    domain: settings.domain,
    gstin: settings.gstin,
    supportEmail: settings.supportEmail,
    salesEmail: settings.salesEmail || '',
    supportPhone: settings.supportPhone,
    whatsappPhone: settings.whatsappPhone || '',
    registeredAddress: settings.registeredAddress || '',
    storePickupAddress: settings.storePickupAddress || '',
    upiId: settings.upiId,
    upiMerchantName: settings.upiMerchantName || '',
    bankName: settings.bankName || '',
    bankAccountName: settings.bankAccountName || '',
    bankAccountNumber: settings.bankAccountNumber || '',
    bankIfsc: settings.bankIfsc || '',
    invoiceTerms: settings.invoiceTerms || '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await adminUpsertDoc('settings', 'company', form, actor.uid);
      await audit('UPDATE_SETTINGS', 'settings', 'company', 'Updated company profile & UPI/bank configuration');
      await refreshAll();
      setMsg('Company configuration saved to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const downloadCsv = (filename: string, csvText: string) => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportCustomers = () => {
    const csv = buildCsvString(
      ['User ID', 'Full Name', 'Email', 'Phone', 'Type', 'GSTIN'],
      customerProfiles.map((c) => [c.userId, c.fullName, c.email, c.phone, c.customerType, c.gstin])
    );
    downloadCsv('anam-customers.csv', csv);
  };

  const exportTickets = () => {
    const csv = buildCsvString(
      ['Ticket #', 'Customer', 'Category', 'Priority', 'Status', 'Subject'],
      tickets.map((t) => [t.ticketNumber, t.customerName, t.category, t.priority, t.status, t.subject])
    );
    downloadCsv('anam-tickets.csv', csv);
  };

  const exportSales = () => {
    const csv = buildCsvString(
      ['Order #', 'Customer', 'Fulfilment', 'Subtotal INR', 'GST INR', 'Total INR', 'Payment Status', 'Order Status'],
      orders.map((o) => [
        o.orderNumber,
        o.customerName,
        o.fulfilmentType,
        o.subtotalInr,
        o.gstTotalInr,
        o.totalInr,
        o.paymentStatus,
        o.orderStatus,
      ])
    );
    downloadCsv('anam-sales-orders.csv', csv);
  };

  const exportStock = () => {
    const csv = buildCsvString(
      ['SKU', 'Product Name', 'Category', 'Brand', 'Price INR', 'GST %', 'Stock Qty', 'Low Alert'],
      products.map((p) => [
        p.sku,
        p.name,
        p.categoryName,
        p.brand,
        p.priceInr,
        p.gstRatePercent,
        p.stockQuantity,
        p.lowStockThreshold,
      ])
    );
    downloadCsv('anam-inventory-stock.csv', csv);
  };

  const exportPayments = () => {
    const csv = buildCsvString(
      ['Payment #', 'Customer', 'Amount INR', 'Method', 'UPI/Bank Ref', 'Status'],
      payments.map((p) => [
        p.paymentNumber,
        p.customerName,
        p.amountInr,
        p.method,
        p.upiReferenceNumber || p.bankReference,
        p.status,
      ])
    );
    downloadCsv('anam-payments.csv', csv);
  };

  const fcmConfigured = Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY);
  const [smsStatus, setSmsStatus] = useState<SmsGatewayStatus>({
    provider: 'fast2sms',
    configured: false,
    dltConfigured: false,
    senderIdConfigured: false,
    status: 'Checking...',
  });
  const [smsRoute, setSmsRoute] = useState<Fast2SmsRoute>('q');
  const [smsTemplate, setSmsTemplate] = useState<SmsTemplateKey>('custom');
  const [smsPhones, setSmsPhones] = useState('');
  const [smsMessage, setSmsMessage] = useState(SMS_TEMPLATES.custom.body);
  const [smsTemplateId, setSmsTemplateId] = useState('');
  const [smsVars, setSmsVars] = useState('');
  const [smsSending, setSmsSending] = useState(false);
  const [smsNotice, setSmsNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    void fetchSmsGatewayStatus().then(setSmsStatus).catch(() => {});
  }, []);

  const handleTemplateSelect = (key: SmsTemplateKey) => {
    setSmsTemplate(key);
    setSmsMessage(SMS_TEMPLATES[key].body);
  };

  const handleDispatchSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsNotice(null);
    const parsed = parseIndianPhoneList(smsPhones);
    if (parsed.invalid.length > 0) {
      setSmsNotice({
        kind: 'err',
        text: `Invalid Indian mobile number(s): ${parsed.invalid.join(', ')}`,
      });
      return;
    }
    if (parsed.valid.length === 0) {
      setSmsNotice({
        kind: 'err',
        text: 'Enter at least one valid 10-digit Indian mobile number.',
      });
      return;
    }

    setSmsSending(true);
    try {
      const result = await sendFast2SmsAlert({
        numbers: parsed.valid,
        message: smsMessage,
        route: smsRoute,
        templateId: smsTemplateId.trim() || undefined,
        variablesValues: smsVars.trim() || undefined,
      });
      await audit(
        'SEND_SMS_ALERT',
        'settings',
        'fast2sms',
        `Sent ${smsRoute.toUpperCase()} SMS to ${result.recipientCount || parsed.valid.length} recipient(s)`
      );
      await refreshAll();
      setSmsNotice({
        kind: 'ok',
        text: `Fast2SMS queued SMS (${result.requestId || 'accepted'}) for ${result.recipientCount || parsed.valid.length} recipient(s).`,
      });
    } catch (err) {
      setSmsNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed sending SMS.',
      });
    } finally {
      setSmsSending(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Integration Status Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0B1D39]">External Integration Configuration Status</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900">Manual UPI &amp; Receipt Payment</p>
            <p className="text-emerald-700 font-semibold">Active ({form.upiId})</p>
            <p className="text-slate-500">Ready for customer payments &amp; admin verification.</p>
          </div>
          <div
            className={`rounded-lg border p-3.5 space-y-1 ${
              smsStatus.configured
                ? 'border-emerald-200 bg-emerald-50/50'
                : 'border-amber-200 bg-amber-50/60'
            }`}
          >
            <p className="font-semibold text-slate-900">Fast2SMS SMS Gateway</p>
            <p className={smsStatus.configured ? 'text-emerald-700 font-semibold' : 'text-amber-800 font-semibold'}>
              {smsStatus.configured ? 'Configured' : 'Configuration required'}
            </p>
            <p className="text-slate-600">
              Set <code className="font-mono">FAST2SMS_API_KEY</code> in server Secrets.
            </p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900">Indian Payment Gateway</p>
            <p className="text-amber-800 font-semibold">Configuration required</p>
            <p className="text-slate-600">
              Set <code className="font-mono">RAZORPAY_KEY_ID</code> &amp;{' '}
              <code className="font-mono">RAZORPAY_KEY_SECRET</code> in server environment.
            </p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900">Firebase Cloud Messaging (Push)</p>
            <p className={fcmConfigured ? 'text-emerald-700 font-semibold' : 'text-amber-800 font-semibold'}>
              {fcmConfigured ? 'Configured' : 'Configuration required'}
            </p>
            <p className="text-slate-600">
              Set <code className="font-mono">VITE_FIREBASE_VAPID_KEY</code> for browser push tokens.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5 space-y-1">
            <p className="font-semibold text-slate-900">Auth Providers</p>
            <p className="text-slate-700 font-medium flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              Verify in Firebase Console
            </p>
            <p className="text-slate-600">
              Enable Email/Password &amp; Google Sign-In in Firebase Console Authentication tab.
            </p>
          </div>
        </div>
      </section>

      {/* Fast2SMS Dispatch Console */}
      <form
        onSubmit={handleDispatchSms}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0B1D39]">Fast2SMS Dispatch Console (India)</h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Status: <strong className="text-slate-800">{smsStatus.status}</strong>
          </span>
        </div>

        {smsNotice && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-xs ${
              smsNotice.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {smsNotice.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Recipient Mobile(s)</label>
            <input
              type="text"
              required
              value={smsPhones}
              onChange={(e) => setSmsPhones(e.target.value)}
              placeholder="9820411220, +91 9845011122"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Fast2SMS Route</label>
            <select
              value={smsRoute}
              onChange={(e) => setSmsRoute(e.target.value as Fast2SmsRoute)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="q">Quick SMS (q)</option>
              <option value="dlt">TRAI DLT Template (dlt)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Preset Template</label>
            <select
              value={smsTemplate}
              onChange={(e) => handleTemplateSelect(e.target.value as SmsTemplateKey)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {(Object.keys(SMS_TEMPLATES) as SmsTemplateKey[]).map((key) => (
                <option key={key} value={key}>
                  {SMS_TEMPLATES[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {smsRoute === 'dlt' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">DLT Template ID</label>
              <input
                type="text"
                required
                value={smsTemplateId}
                onChange={(e) => setSmsTemplateId(e.target.value)}
                placeholder="6-digit Fast2SMS DLT message ID"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Variables Values (pipe-separated)
              </label>
              <input
                type="text"
                value={smsVars}
                onChange={(e) => setSmsVars(e.target.value)}
                placeholder="ANM-FIB-101|Anam Fiber Home 100"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
        ) : (
          <div className="text-xs">
            <label className="block font-semibold text-slate-700 mb-1">
              SMS Message ({smsMessage.length}/480 chars)
            </label>
            <textarea
              rows={2}
              required
              maxLength={480}
              value={smsMessage}
              onChange={(e) => setSmsMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            API key stays strictly on the Node.js server (<code className="font-mono">FAST2SMS_API_KEY</code>).
          </p>
          <button
            type="submit"
            disabled={smsSending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            {smsSending ? 'Sending SMS...' : 'Send via Fast2SMS'}
          </button>
        </div>
      </form>

      {/* CSV Exports */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#0B1D39]">CSV Operational Exports</h2>
        </div>
        <div className="flex flex-wrap gap-3">
          {[
            { label: 'Export Customers CSV', fn: exportCustomers },
            { label: 'Export Tickets CSV', fn: exportTickets },
            { label: 'Export Sales Orders CSV', fn: exportSales },
            { label: 'Export Stock / SKUs CSV', fn: exportStock },
            { label: 'Export Payments CSV', fn: exportPayments },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.fn}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5 text-[#0891B2]" aria-hidden="true" />
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* Company, GST & Bank Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-sm font-bold text-[#0B1D39]">Company Profile, GSTIN &amp; Payment Settings</h2>
        {msg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
            {msg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Company Name</label>
            <input
              type="text"
              required
              value={form.companyName}
              onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Domain</label>
            <input
              type="text"
              required
              value={form.domain}
              onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">GSTIN</label>
            <input
              type="text"
              required
              value={form.gstin}
              onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Support Email</label>
            <input
              type="email"
              required
              value={form.supportEmail}
              onChange={(e) => setForm((f) => ({ ...f, supportEmail: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Support Phone</label>
            <input
              type="text"
              required
              value={form.supportPhone}
              onChange={(e) => setForm((f) => ({ ...f, supportPhone: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">UPI ID (Manual Payments)</label>
            <input
              type="text"
              required
              value={form.upiId}
              onChange={(e) => setForm((f) => ({ ...f, upiId: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
            <input
              type="text"
              value={form.bankName}
              onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Account Number</label>
            <input
              type="text"
              value={form.bankAccountNumber}
              onChange={(e) => setForm((f) => ({ ...f, bankAccountNumber: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">IFSC Code</label>
            <input
              type="text"
              value={form.bankIfsc}
              onChange={(e) => setForm((f) => ({ ...f, bankIfsc: e.target.value.toUpperCase() }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Registered Office Address</label>
            <textarea
              rows={2}
              value={form.registeredAddress}
              onChange={(e) => setForm((f) => ({ ...f, registeredAddress: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Store Pickup Address</label>
            <textarea
              rows={2}
              value={form.storePickupAddress}
              onChange={(e) => setForm((f) => ({ ...f, storePickupAddress: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-semibold text-slate-700 mb-1">Invoice Terms &amp; Conditions</label>
          <textarea
            rows={2}
            value={form.invoiceTerms}
            onChange={(e) => setForm((f) => ({ ...f, invoiceTerms: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0891B2] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            {saving ? 'Saving Settings...' : 'Save Company Settings'}
          </button>
        </div>
      </form>

      {/* Audit Log Viewer */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-[#0B1D39]">Admin Activity &amp; Audit Log ({auditLogs.length})</h2>
        </div>
        {auditLogs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No admin actions recorded yet.</div>
        ) : (
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Timestamp (IST)</th>
                  <th className="px-4 py-2.5 font-semibold">Actor</th>
                  <th className="px-4 py-2.5 font-semibold">Action</th>
                  <th className="px-4 py-2.5 font-semibold">Target</th>
                  <th className="px-4 py-2.5 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                      {formatDateTimeIST(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">{log.actorEmail || log.actorUid}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#0B1D39]">{log.action}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">
                      {log.targetCollection}/{log.targetId}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
