import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { fetchCompanySettings, fetchServiceAreas } from '../services/firestoreService';
import { CompanySettings, ServiceArea } from '../types/models';
import { SEED_COMPANY_SETTINGS, SEED_SERVICE_AREAS } from '../data/seedData';
import { isValidIndianPhone, isValidIndianPincode } from '../utils/formatters';
import { StatusLabel } from '../components/StatusLabel';

export const ContactPage: React.FC = () => {
  const [settings, setSettings] = useState<CompanySettings>({
    ...SEED_COMPANY_SETTINGS,
    createdAt: '',
    updatedAt: '',
  });
  const [areas, setAreas] = useState<ServiceArea[]>(
    SEED_SERVICE_AREAS.filter((a) => a.isActive).map((a) => ({
      ...a,
      createdAt: '',
      updatedAt: '',
    }))
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pincode, setPincode] = useState('');
  const [serviceInterest, setServiceInterest] = useState('Fiber Internet Connection');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRef, setSubmittedRef] = useState('');

  useEffect(() => {
    void fetchCompanySettings().then(setSettings);
    void fetchServiceAreas().then((a) => setAreas(a.filter((item) => item.isActive)));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isValidIndianPincode(pincode)) {
      setError('Enter a valid 6-digit Indian pincode.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/public-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'service_area_enquiry',
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          pincode: pincode.trim(),
          serviceInterest,
          message: message.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not submit enquiry');
      setSubmittedRef(data.referenceId || 'ENQ-OK');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-slate-50 border-b border-slate-200 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-[#0891B2]">Contact &amp; Coverage</p>
          <h1 className="mt-2 text-3xl font-bold text-[#0B1D39]">
            Contact Anam Networks &amp; Check Service Areas
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            Reach our support desk in Thane West or submit a service-area enquiry for your building, society, or commercial site.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Office Details & Service Areas */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#0B1D39]">Office &amp; Pickup Counter</h2>
            <div className="space-y-3 text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-[#0891B2] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Registered Office</p>
                  <p>{settings.registeredAddress}</p>
                  <p className="mt-1 text-xs text-slate-500">Store Pickup: {settings.storePickupAddress}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-[#0891B2] shrink-0" aria-hidden="true" />
                <span className="font-mono text-slate-900">{settings.supportPhone}</span>
                <span className="text-xs text-slate-500">(Mon–Sat, 09:00–20:00 IST)</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#0891B2] shrink-0" aria-hidden="true" />
                <span>{settings.supportEmail} · {settings.salesEmail}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#0B1D39]">Active Service Areas</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Area / City</th>
                    <th className="px-4 py-2.5 font-semibold">Pincode</th>
                    <th className="px-4 py-2.5 font-semibold">Fiber</th>
                    <th className="px-4 py-2.5 font-semibold">CCTV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {areas.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {a.name}
                        <span className="block text-[11px] text-slate-500">{a.city}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{a.pincode}</td>
                      <td className="px-4 py-2.5">
                        <StatusLabel status={a.fiberAvailable ? 'available' : 'limited'} />
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusLabel status={a.cctvAvailable ? 'available' : 'limited'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Service-Area Enquiry Form */}
        <div className="lg:col-span-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#0B1D39]">Service-Area Enquiry Form</h2>
            <p className="mt-1 text-sm text-slate-600">
              Ask about fiber feasibility in your building, bulk society plans, CCTV AMC, or hardware availability.
            </p>

            {submittedRef ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-6 space-y-3">
                <div className="flex items-center gap-2 font-bold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Enquiry Submitted</span>
                </div>
                <p className="text-sm text-slate-700">
                  Reference ID: <strong className="font-mono">{submittedRef}</strong>. Our local team will contact you during IST business hours.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef('')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Send Another Enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {error && (
                  <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="enq-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      id="enq-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Amit Joshi"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="enq-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <input
                      id="enq-phone"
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
                    <label htmlFor="enq-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email (Optional)
                    </label>
                    <input
                      id="enq-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="enq-pincode" className="block text-xs font-semibold text-slate-700 mb-1">
                      Pincode
                    </label>
                    <input
                      id="enq-pincode"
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
                  <label htmlFor="enq-interest" className="block text-xs font-semibold text-slate-700 mb-1">
                    Enquiry Category
                  </label>
                  <select
                    id="enq-interest"
                    value={serviceInterest}
                    onChange={(e) => setServiceInterest(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  >
                    <option>Fiber Internet Connection</option>
                    <option>Business Leased Line</option>
                    <option>CCTV Survey &amp; Installation</option>
                    <option>CCTV Repair / AMC</option>
                    <option>Bulk Hardware Quote</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="enq-msg" className="block text-xs font-semibold text-slate-700 mb-1">
                    Address / Message
                  </label>
                  <textarea
                    id="enq-msg"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your building name, area, and requirement."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#0891B2] py-3 px-4 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Submitting...' : 'Submit Service-Area Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
