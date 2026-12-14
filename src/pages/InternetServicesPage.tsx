import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Wifi } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createConnectionRequest,
  fetchInternetPlans,
  fetchServiceAreas,
} from '../services/firestoreService';
import {
  ConnectionRequestStatus,
  InternetPlan,
  PlanCategory,
  ServiceArea,
} from '../types/models';
import {
  formatINR,
  isValidIndianPhone,
  isValidIndianPincode,
} from '../utils/formatters';
import { StatusLabel } from '../components/StatusLabel';
import { SEED_INTERNET_PLANS, SEED_SERVICE_AREAS } from '../data/seedData';

const INITIAL_PLANS: InternetPlan[] = SEED_INTERNET_PLANS.filter((p) => p.isActive).map((p) => ({
  ...p,
  createdAt: '',
  updatedAt: '',
}));
const INITIAL_AREAS: ServiceArea[] = SEED_SERVICE_AREAS.map((a) => ({
  ...a,
  createdAt: '',
  updatedAt: '',
}));

export const InternetServicesPage: React.FC = () => {
  const { firebaseUser, isEmailVerified, userAccount } = useAuth();
  const [searchParams] = useSearchParams();
  const [plans, setPlans] = useState<InternetPlan[]>(INITIAL_PLANS);
  const [areas, setAreas] = useState<ServiceArea[]>(INITIAL_AREAS);
  const [categoryFilter, setCategoryFilter] = useState<'all' | PlanCategory>('all');
  const [selectedPlan, setSelectedPlan] = useState<InternetPlan | null>(() => {
    const paramPlan = searchParams.get('plan');
    return paramPlan ? INITIAL_PLANS.find((p) => p.id === paramPlan) || null : null;
  });

  // Request Form State
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [addressText, setAddressText] = useState('');
  const [pincode, setPincode] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('Morning (10 AM - 1 PM)');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedRef, setSubmittedRef] = useState('');

  useEffect(() => {
    void fetchInternetPlans().then((loaded) => {
      const active = loaded.filter((p) => p.isActive);
      setPlans(active);
      const paramPlan = searchParams.get('plan');
      if (paramPlan) {
        const found = active.find((p) => p.id === paramPlan);
        if (found) setSelectedPlan(found);
      }
    });
    void fetchServiceAreas().then(setAreas);
  }, [searchParams]);

  useEffect(() => {
    if (userAccount) {
      setCustomerName((prev) => prev || userAccount.displayName || '');
      setEmail((prev) => prev || userAccount.email || '');
      setPhone((prev) => prev || userAccount.phone || '');
    }
  }, [userAccount]);

  const filteredPlans = useMemo(() => {
    if (categoryFilter === 'all') return plans;
    return plans.filter((p) => p.category === categoryFilter);
  }, [plans, categoryFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedPlan) {
      setFormError('Please select an internet plan.');
      return;
    }
    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      setFormError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isValidIndianPincode(pincode)) {
      setFormError('Enter a valid 6-digit Indian pincode.');
      return;
    }
    if (addressText.trim().length < 8) {
      setFormError('Please provide your complete installation address.');
      return;
    }

    setSubmitting(true);
    try {
      const matchingArea = areas.find((a) => a.pincode === pincode.trim());
      if (firebaseUser && isEmailVerified) {
        const reqId = await createConnectionRequest({
          userId: firebaseUser.uid,
          customerName: customerName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          addressText: addressText.trim(),
          pincode: pincode.trim(),
          serviceAreaId: matchingArea?.id || '',
          planId: selectedPlan.id || selectedPlan.slug,
          planName: selectedPlan.name,
          preferredSlot,
          status: ConnectionRequestStatus.PENDING,
        });
        setSubmittedRef(reqId);
      } else {
        const resp = await fetch('/api/public-enquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'internet_connection',
            name: customerName.trim(),
            phone: phone.trim(),
            email: email.trim(),
            pincode: pincode.trim(),
            address: addressText.trim(),
            planName: selectedPlan.name,
            preferredSlot,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Could not submit enquiry');
        setSubmittedRef(data.referenceId || 'REQ-SUBMITTED');
      }
      setAddressText('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-slate-50 border-b border-slate-200 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-[#0891B2]">FTTH Fiber Broadband</p>
              <h1 className="mt-2 text-3xl font-bold text-[#0B1D39]">
                High-Speed Internet Plans
              </h1>
              <p className="mt-2 text-sm text-slate-600 max-w-2xl">
                Symmetric fiber broadband for homes and offices with transparent monthly INR rentals, FUP limits, and local NOC support.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
              {[
                { key: 'all', label: 'All Plans' },
                { key: PlanCategory.HOME, label: 'Home Fiber' },
                { key: PlanCategory.BUSINESS, label: 'Business' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategoryFilter(tab.key as 'all' | PlanCategory)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === tab.key
                      ? 'bg-white text-[#0B1D39]'
                      : 'text-slate-600 hover:text-[#0B1D39]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPlans.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-xl border p-6 transition-colors ${
                selectedPlan?.id === plan.id
                  ? 'border-[#0891B2] bg-cyan-50/20'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="capitalize font-medium">{plan.category} Broadband</span>
                  <StatusLabel status={plan.availabilityStatus} />
                </div>
                <h2 className="mt-2 text-lg font-bold text-[#0B1D39]">{plan.name}</h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{plan.description}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#0B1D39]">
                    {formatINR(plan.monthlyPriceInr)}
                  </span>
                  <span className="text-xs text-slate-500">/ month + 18% GST</span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-y-2 gap-x-4 border-t border-b border-slate-100 py-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Download / Upload</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {plan.speedMbps} / {plan.uploadMbps || plan.speedMbps} Mbps
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Monthly FUP</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {plan.fupDataGb.toLocaleString('en-IN')} GB
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Post-FUP Speed</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {plan.postFupSpeedMbps || 4} Mbps
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Installation Fee</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {plan.installationFeeInr === 0 ? 'Free' : formatINR(plan.installationFeeInr)}
                    </dd>
                  </div>
                </dl>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {(plan.features || []).map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#0891B2] shrink-0" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={plan.availabilityStatus === 'discontinued'}
                onClick={() => {
                  setSelectedPlan(plan);
                  setSubmittedRef('');
                  document.getElementById('connection-request-form')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-6 w-full rounded-lg bg-[#0B1D39] py-2.5 px-4 text-xs font-semibold text-white hover:bg-[#142F59] disabled:opacity-50 transition-colors"
              >
                Request Internet Connection
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Connection Request Form */}
      <section id="connection-request-form" className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-2.5">
              <Wifi className="h-5 w-5 text-[#0891B2]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#0B1D39]">Request New Internet Connection</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {firebaseUser && isEmailVerified
                ? 'Your request will be linked directly to your Customer Portal account for live activation tracking.'
                : 'Submit your address and preferred plan below, or sign in to track installation status in your portal.'}
            </p>

            {submittedRef ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-6 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Connection Request Received</span>
                </div>
                <p className="text-sm text-slate-700">
                  Reference ID: <strong className="font-mono">{submittedRef}</strong>. Our field engineering team will confirm fiber feasibility and schedule your installation slot.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  {firebaseUser && isEmailVerified ? (
                    <Link
                      to="/customer/requests"
                      className="rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Track in Customer Portal
                    </Link>
                  ) : (
                    <Link
                      to="/register"
                      className="rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Create Customer Portal Account
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setSubmittedRef('')}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Submit Another Request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {formError && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label htmlFor="req-plan" className="block text-xs font-semibold text-slate-700 mb-1">
                    Selected Fiber Plan
                  </label>
                  <select
                    id="req-plan"
                    value={selectedPlan?.id || ''}
                    onChange={(e) => setSelectedPlan(plans.find((p) => p.id === e.target.value) || null)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none"
                  >
                    <option value="">Select a fiber plan</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.speedMbps} Mbps ({formatINR(p.monthlyPriceInr)}/mo)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="req-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      id="req-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Rohan Kulkarni"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="req-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile Number (India)
                    </label>
                    <input
                      id="req-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9820411220"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0891B2] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="req-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      id="req-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="req-pincode" className="block text-xs font-semibold text-slate-700 mb-1">
                      Installation Pincode
                    </label>
                    <input
                      id="req-pincode"
                      type="text"
                      maxLength={6}
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                      placeholder="400601"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0891B2] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="req-address" className="block text-xs font-semibold text-slate-700 mb-1">
                    Installation Address (Flat / Building / Street / Landmark)
                  </label>
                  <textarea
                    id="req-address"
                    rows={3}
                    required
                    value={addressText}
                    onChange={(e) => setAddressText(e.target.value)}
                    placeholder="Flat 402, Emerald Residency, Pokhran Road No. 2, Thane West"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="req-slot" className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Visit Slot
                  </label>
                  <select
                    id="req-slot"
                    value={preferredSlot}
                    onChange={(e) => setPreferredSlot(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  >
                    <option>Morning (10 AM - 1 PM)</option>
                    <option>Afternoon (2 PM - 5 PM)</option>
                    <option>Evening (5 PM - 7:30 PM)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#0891B2] py-3 px-4 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Submitting Request...' : 'Submit Connection Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
