import React, { useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CheckCircle2,
  FileText,
  Home,
  Package,
  PlusCircle,
  Ticket as TicketIcon,
  User,
  Wifi,
} from 'lucide-react';
import { PortalShell, PortalNavItem } from '../../components/PortalShell';
import { StatusLabel } from '../../components/StatusLabel';
import { useAuth } from '../../context/AuthContext';
import {
  confirmJobCompletionByCustomer,
  createAddress,
  deleteAddress,
  fetchCustomerAppointments,
  fetchCustomerCctvRequests,
  fetchCustomerConnectionRequests,
  fetchCustomerInvoices,
  fetchCustomerJobsForConfirmation,
  fetchCustomerOrders,
  fetchCustomerSubscriptions,
  fetchCustomerTickets,
  fetchUserAddresses,
  fetchUserNotifications,
  markNotificationRead,
  requestFcmToken,
  saveCustomerProfile,
} from '../../services/firestoreService';
import {
  Address,
  Appointment,
  CctvRequest,
  ConnectionRequest,
  Invoice,
  Order,
  PortalNotification,
  Subscription,
  TechnicianJob,
  Ticket,
  TicketStatus,
} from '../../types/models';
import {
  formatDateTimeIST,
  formatEnumLabel,
  formatINR,
  isValidGstin,
  isValidIndianPhone,
  isValidIndianPincode,
} from '../../utils/formatters';
import { CustomerTicketsPage } from './CustomerTicketsPage';
import {
  CustomerCheckoutPage,
  CustomerInvoicesPage,
  CustomerOrdersPage,
} from './CustomerCommercePages';

const NAV_ITEMS: PortalNavItem[] = [
  { to: '/customer', label: 'Overview', icon: Home, end: true },
  { to: '/customer/subscriptions', label: 'Internet Plan', icon: Wifi },
  { to: '/customer/requests', label: 'Service Requests', icon: PlusCircle },
  { to: '/customer/tickets', label: 'Support Tickets', icon: TicketIcon },
  { to: '/customer/appointments', label: 'Appointments', icon: Calendar },
  { to: '/customer/orders', label: 'Hardware Orders', icon: Package },
  { to: '/customer/invoices', label: 'Invoices & Pay', icon: FileText },
  { to: '/customer/profile', label: 'Profile & Addresses', icon: User },
  { to: '/customer/notifications', label: 'Notifications', icon: Bell },
];

const CustomerDashboardHome: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    Promise.all([
      fetchCustomerSubscriptions(firebaseUser.uid),
      fetchCustomerInvoices(firebaseUser.uid),
      fetchCustomerTickets(firebaseUser.uid),
      fetchCustomerOrders(firebaseUser.uid),
    ])
      .then(([s, i, t, o]) => {
        setSubs(s);
        setInvoices(i);
        setTickets(t);
        setOrders(o);
      })
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  const activeSub = subs.find((s) => s.status === 'active') || subs[0];
  const amountDue = invoices.reduce((sum, inv) => sum + (inv.balanceDueInr || 0), 0);
  const openTickets = tickets.filter(
    (t) => t.status !== TicketStatus.RESOLVED && t.status !== TicketStatus.CLOSED
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Connection Status</p>
          <div className="mt-2">
            {loading ? (
              <div className="h-6 w-24 bg-slate-100 rounded animate-pulse" />
            ) : activeSub ? (
              <>
                <StatusLabel status={activeSub.status} />
                <p className="mt-1 text-xs font-mono text-slate-600">{activeSub.connectionCode}</p>
              </>
            ) : (
              <p className="text-sm font-bold text-slate-800">No active connection</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Current Fiber Plan</p>
          <p className="mt-2 text-base font-bold text-[#0B1D39] truncate">
            {activeSub ? activeSub.planName : 'Not subscribed'}
          </p>
          <p className="mt-0.5 text-xs font-mono text-slate-600">
            {activeSub ? `${formatINR(activeSub.monthlyFeeInr)}/mo` : 'Explore plans'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Amount Due</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0B1D39]">
            {formatINR(amountDue, true)}
          </p>
          <Link to="/customer/invoices" className="mt-1 inline-block text-xs font-semibold text-[#0891B2] hover:underline">
            View Invoices
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Open Support Tickets</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0B1D39]">
            {openTickets.length}
          </p>
          <Link to="/customer/tickets" className="mt-1 inline-block text-xs font-semibold text-[#0891B2] hover:underline">
            Manage Tickets
          </Link>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0B1D39]">Need a service or upgrade?</h2>
          <p className="text-xs text-slate-600">Request a fiber connection, book a CCTV site survey, or raise a support ticket.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/internet" className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490]">
            Request Internet Connection
          </Link>
          <Link to="/cctv" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50">
            Request CCTV Survey
          </Link>
          <Link to="/customer/tickets" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50">
            Report a Problem
          </Link>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0B1D39]">Recent Hardware Orders</h2>
          <Link to="/customer/orders" className="text-xs font-semibold text-[#0891B2] hover:underline">
            View All
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No hardware orders placed yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {orders.slice(0, 4).map((o) => (
              <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-mono font-bold text-[#0B1D39]">{o.orderNumber}</span>
                  <span className="ml-2 text-slate-500">{formatDateTimeIST(o.createdAt)}</span>
                </div>
                <div className="flex items-center gap-4">
                  <StatusLabel status={o.orderStatus} />
                  <span className="font-mono font-semibold tabular-nums">{formatINR(o.totalInr)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const CustomerProfilePage: React.FC = () => {
  const { firebaseUser, userAccount, customerProfile } = useAuth();
  const [fullName, setFullName] = useState(customerProfile?.fullName || userAccount?.displayName || '');
  const [phone, setPhone] = useState(customerProfile?.phone || userAccount?.phone || '');
  const [alternatePhone, setAlternatePhone] = useState(customerProfile?.alternatePhone || '');
  const [customerType, setCustomerType] = useState<'residential' | 'commercial'>(
    customerProfile?.customerType || 'residential'
  );
  const [gstin, setGstin] = useState(customerProfile?.gstin || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Thane');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [addingAddr, setAddingAddr] = useState(false);

  const loadAddresses = async () => {
    if (!firebaseUser) return;
    const list = await fetchUserAddresses(firebaseUser.uid);
    setAddresses(list);
  };

  useEffect(() => {
    void loadAddresses();
  }, [firebaseUser?.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrMsg('');
    setSavedMsg('');
    if (!isValidIndianPhone(phone)) {
      setErrMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (gstin.trim() && !isValidGstin(gstin)) {
      setErrMsg('Invalid GSTIN format (15-character Indian GST number).');
      return;
    }
    setSaving(true);
    try {
      await saveCustomerProfile(
        firebaseUser.uid,
        {
          fullName: fullName.trim(),
          email: firebaseUser.email || '',
          phone: phone.trim(),
          alternatePhone: alternatePhone.trim(),
          customerType,
          gstin: gstin.trim().toUpperCase(),
        },
        Boolean(customerProfile)
      );
      setSavedMsg('Customer profile updated.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!isValidIndianPincode(pincode)) {
      setErrMsg('Enter a valid 6-digit pincode for the address.');
      return;
    }
    setAddingAddr(true);
    try {
      await createAddress(firebaseUser.uid, {
        label: addrLabel,
        line1,
        city,
        state: stateName,
        pincode,
        isDefault: addresses.length === 0,
      });
      setLine1('');
      setPincode('');
      await loadAddresses();
    } finally {
      setAddingAddr(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSaveProfile} className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0B1D39]">Customer Profile</h2>
        {errMsg && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{errMsg}</div>}
        {savedMsg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">{savedMsg}</div>}

        <div>
          <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
          <input id="prof-name" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
            <input id="prof-phone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono" />
          </div>
          <div>
            <label htmlFor="prof-alt" className="block text-xs font-semibold text-slate-700 mb-1">Alternate Phone</label>
            <input id="prof-alt" type="tel" value={alternatePhone} onChange={(e) => setAlternatePhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-type" className="block text-xs font-semibold text-slate-700 mb-1">Account Type</label>
            <select id="prof-type" value={customerType} onChange={(e) => setCustomerType(e.target.value as 'residential' | 'commercial')} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="residential">Residential</option>
              <option value="commercial">Commercial / Business</option>
            </select>
          </div>
          <div>
            <label htmlFor="prof-gst" className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (Optional)</label>
            <input id="prof-gst" type="text" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="27AABCA9482K1Z5" className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono" />
          </div>
        </div>
        <button type="submit" disabled={saving} className="rounded-lg bg-[#0B1D39] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#142F59]">
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      <div className="lg:col-span-6 space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0B1D39]">Saved Addresses</h2>
          {addresses.length === 0 ? (
            <p className="text-xs text-slate-500">No saved addresses yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {addresses.map((a) => (
                <li key={a.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">{a.label}</p>
                    <p className="text-slate-600 mt-0.5">{a.line1}, {a.city}, {a.state} - <span className="font-mono">{a.pincode}</span></p>
                  </div>
                  <button
                    type="button"
                    onClick={() => a.id && void deleteAddress(a.id).then(loadAddresses)}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddAddress} className="border-t border-slate-100 pt-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-800">Add New Address</h3>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (Home / Office)" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input type="text" maxLength={6} required value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))} placeholder="Pincode (400601)" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono" />
            </div>
            <input type="text" required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Flat, Building, Street" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <input type="text" required value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <button type="submit" disabled={addingAddr} className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white">
              {addingAddr ? 'Adding...' : 'Add Address'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const CustomerSubscriptionsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    fetchCustomerSubscriptions(firebaseUser.uid)
      .then(setSubs)
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#0B1D39]">Internet Subscriptions</h2>
          <p className="text-xs text-slate-600">View your connection code, activation date, renewal date, and router details.</p>
        </div>
        <Link to="/internet" className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white">
          Browse Plans
        </Link>
      </div>
      {loading ? (
        <div className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : subs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          No active broadband subscriptions linked yet. Submit a new connection request to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {subs.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#0891B2]">{s.connectionCode}</span>
                <StatusLabel status={s.status} />
              </div>
              <h3 className="text-lg font-bold text-[#0B1D39]">{s.planName}</h3>
              <dl className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                <div>
                  <dt className="text-slate-500">Monthly Rental</dt>
                  <dd className="font-mono font-semibold text-slate-900">{formatINR(s.monthlyFeeInr)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Activation Date</dt>
                  <dd className="font-mono text-slate-900">{s.activationDate || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Next Renewal</dt>
                  <dd className="font-mono text-slate-900">{s.renewalDate || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Static IP / ONT Serial</dt>
                  <dd className="font-mono text-slate-900">{s.staticIp || s.routerSerial || 'Dynamic'}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const CustomerRequestsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [connReqs, setConnReqs] = useState<ConnectionRequest[]>([]);
  const [cctvReqs, setCctvReqs] = useState<CctvRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    Promise.all([
      fetchCustomerConnectionRequests(firebaseUser.uid),
      fetchCustomerCctvRequests(firebaseUser.uid),
    ])
      .then(([c1, c2]) => {
        setConnReqs(c1);
        setCctvReqs(c2);
      })
      .finally(() => setLoading(false));
  }, [firebaseUser?.uid]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Link to="/internet" className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white">
          New Internet Connection Request
        </Link>
        <Link to="/cctv" className="rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white">
          New CCTV Survey / Repair Request
        </Link>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#0B1D39]">Internet Connection Requests</h2>
            </div>
            {connReqs.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">No internet connection requests submitted.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {connReqs.map((r) => (
                  <div key={r.id} className="p-4 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0B1D39]">{r.planName}</span>
                      <StatusLabel status={r.status} />
                    </div>
                    <p className="text-slate-600">{r.addressText} ({r.pincode})</p>
                    {r.adminNotes && <p className="text-slate-500">Note: {r.adminNotes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#0B1D39]">CCTV Service Requests</h2>
            </div>
            {cctvReqs.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">No CCTV service requests submitted.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {cctvReqs.map((r) => (
                  <div key={r.id} className="p-4 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0B1D39]">
                        {formatEnumLabel(r.requestType)} · {formatEnumLabel(r.propertyType)}
                      </span>
                      <StatusLabel status={r.status} />
                    </div>
                    <p className="text-slate-600">{r.addressText} ({r.pincode})</p>
                    {r.quotedAmountInr && (
                      <p className="font-mono font-semibold text-slate-900">
                        Quoted Estimate: {formatINR(r.quotedAmountInr)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const CustomerAppointmentsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [jobs, setJobs] = useState<TechnicianJob[]>([]);
  const [confirmNote, setConfirmNote] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [apts, jbs] = await Promise.all([
        fetchCustomerAppointments(firebaseUser.uid),
        fetchCustomerJobsForConfirmation(firebaseUser.uid),
      ]);
      setAppointments(apts);
      setJobs(jbs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [firebaseUser?.uid]);

  const handleConfirm = async (jobId: string) => {
    if (!firebaseUser) return;
    await confirmJobCompletionByCustomer(jobId, firebaseUser.uid, confirmNote || 'Work verified at site.');
    setConfirmNote('');
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-[#0B1D39]">Scheduled Service Appointments</h2>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading appointments...</div>
        ) : appointments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No scheduled service visits yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {appointments.map((a) => (
              <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-bold text-[#0B1D39]">
                    {a.scheduledDate} · {a.timeSlot}
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    {formatEnumLabel(a.relatedType)} Visit · Technician: {a.technicianName || 'Assigned shortly'}
                  </p>
                </div>
                <StatusLabel status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {jobs.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#0B1D39]">Field Technician Work Sign-Off</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {jobs.map((job) => (
              <div key={job.id} className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#0B1D39]">{job.jobNumber}</span>
                  <StatusLabel status={job.status} />
                </div>
                <p className="text-slate-600">{formatEnumLabel(job.jobType)} · Technician: {job.technicianName || 'Field Engineer'}</p>
                {job.installationDetails && <p className="text-slate-700">Details: {job.installationDetails}</p>}
                {job.customerConfirmed ? (
                  <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Completion confirmed by you
                  </p>
                ) : (job.status === 'work_started' || job.status === 'completed') && job.id ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={confirmNote}
                      onChange={(e) => setConfirmNote(e.target.value)}
                      placeholder="Optional sign-off note (e.g. Speed & cameras verified)"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => job.id && void handleConfirm(job.id)}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                    >
                      Confirm Work Completed
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const CustomerNotificationsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<PortalNotification[]>([]);
  const [fcmStatus, setFcmStatus] = useState('');

  const load = async () => {
    if (!firebaseUser) return;
    const list = await fetchUserNotifications(firebaseUser.uid);
    setItems(list);
  };

  useEffect(() => {
    void load();
  }, [firebaseUser?.uid]);

  const handleEnablePush = async () => {
    const res = await requestFcmToken();
    if (res.token) {
      setFcmStatus('Browser push notifications enabled.');
    } else {
      setFcmStatus(res.reason || 'Configuration required for Firebase Cloud Messaging.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B1D39]">Notifications</h2>
          <p className="text-xs text-slate-600">Alerts for ticket updates, technician visits, orders, and verified payments.</p>
        </div>
        <button
          type="button"
          onClick={() => void handleEnablePush()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50"
        >
          Enable Push Alerts (FCM)
        </button>
      </div>

      {fcmStatus && (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          {fcmStatus}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No notifications yet.</div>
        ) : (
          items.map((n) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-4 text-xs ${n.isRead ? 'opacity-75' : 'bg-cyan-50/30'}`}>
              <div>
                <p className="font-bold text-[#0B1D39]">{n.title}</p>
                <p className="text-slate-600 mt-0.5">{n.body}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-1">{formatDateTimeIST(n.createdAt)}</p>
              </div>
              {!n.isRead && n.id && firebaseUser && (
                <button
                  type="button"
                  onClick={() => n.id && void markNotificationRead(n.id, firebaseUser.uid).then(load)}
                  className="text-xs font-semibold text-[#0891B2] hover:underline shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const CustomerPortal: React.FC = () => {
  const location = useLocation();
  const titleMap: Record<string, string> = {
    '/customer': 'Customer Overview',
    '/customer/subscriptions': 'Internet Plan & Subscription',
    '/customer/requests': 'Service Requests',
    '/customer/tickets': 'Support Tickets',
    '/customer/appointments': 'Appointments & Confirmation',
    '/customer/checkout': 'Hardware Checkout',
    '/customer/orders': 'Order History & Tracking',
    '/customer/invoices': 'Invoices & Payments',
    '/customer/profile': 'Profile & Saved Addresses',
    '/customer/notifications': 'Notifications',
  };

  return (
    <PortalShell
      title={titleMap[location.pathname] || 'Customer Portal'}
      portalLabel="Customer Portal"
      navItems={NAV_ITEMS}
    >
      <Routes>
        <Route index element={<CustomerDashboardHome />} />
        <Route path="subscriptions" element={<CustomerSubscriptionsPage />} />
        <Route path="requests" element={<CustomerRequestsPage />} />
        <Route path="tickets" element={<CustomerTicketsPage />} />
        <Route path="appointments" element={<CustomerAppointmentsPage />} />
        <Route path="checkout" element={<CustomerCheckoutPage />} />
        <Route path="orders" element={<CustomerOrdersPage />} />
        <Route path="invoices" element={<CustomerInvoicesPage />} />
        <Route path="profile" element={<CustomerProfilePage />} />
        <Route path="notifications" element={<CustomerNotificationsPage />} />
      </Routes>
    </PortalShell>
  );
};
