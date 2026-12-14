import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Shield, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createCctvRequest } from '../services/firestoreService';
import {
  CctvPropertyType,
  CctvRequestStatus,
  CctvRequestType,
} from '../types/models';
import { isValidIndianPhone, isValidIndianPincode } from '../utils/formatters';

export const CctvServicesPage: React.FC = () => {
  const { firebaseUser, isEmailVerified, userAccount } = useAuth();
  const [requestType, setRequestType] = useState<CctvRequestType>(CctvRequestType.SURVEY);
  const [propertyType, setPropertyType] = useState<CctvPropertyType>(CctvPropertyType.HOME);
  const [cameraCount, setCameraCount] = useState<number>(4);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pincode, setPincode] = useState('');
  const [addressText, setAddressText] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [referenceId, setReferenceId] = useState('');

  useEffect(() => {
    if (userAccount) {
      setCustomerName((prev) => prev || userAccount.displayName || '');
      setEmail((prev) => prev || userAccount.email || '');
      setPhone((prev) => prev || userAccount.phone || '');
    }
  }, [userAccount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (customerName.trim().length < 2) {
      setError('Please enter your contact name.');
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
    if (addressText.trim().length < 8) {
      setError('Please enter the site address.');
      return;
    }

    setSubmitting(true);
    try {
      if (firebaseUser && isEmailVerified) {
        const id = await createCctvRequest({
          userId: firebaseUser.uid,
          customerName: customerName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          requestType,
          propertyType,
          cameraCountEstimate: Number(cameraCount) || 4,
          addressText: addressText.trim(),
          pincode: pincode.trim(),
          description: description.trim(),
          status: CctvRequestStatus.PENDING,
        });
        setReferenceId(id);
      } else {
        const resp = await fetch('/api/public-enquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'cctv_survey',
            name: customerName.trim(),
            phone: phone.trim(),
            email: email.trim(),
            pincode: pincode.trim(),
            address: addressText.trim(),
            requestType,
            propertyType,
            cameraCountEstimate: cameraCount,
            description: description.trim(),
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Could not submit request');
        setReferenceId(data.referenceId || 'CCTV-REQ');
      }
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit CCTV request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-slate-50 border-b border-slate-200 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#0891B2]">CCTV Surveillance Engineering</p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-[#0B1D39]">
              Site Surveys, Camera Installation &amp; AMC Maintenance
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              From blind-spot assessments and structured Cat6 PoE cabling to NVR hard-drive upgrades and Annual Maintenance Contracts, Anam Networks technicians deliver clean, documented deployments.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon: Camera, title: '01. Free Site Survey', desc: 'Camera angle, lens, and storage sizing.' },
                { icon: Shield, title: '02. Clean Installation', desc: 'Conduit routing, PoE power & mobile NVR app setup.' },
                { icon: Wrench, title: '03. Repair & AMC', desc: 'Signal loss, SMPS replacement, HDD health checks.' },
              ].map((s) => (
                <div key={s.title} className="rounded-lg border border-slate-200 bg-white p-4">
                  <s.icon className="h-4 w-4 text-[#0891B2]" aria-hidden="true" />
                  <h2 className="mt-2 text-xs font-bold text-[#0B1D39]">{s.title}</h2>
                  <p className="mt-1 text-xs text-slate-600">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
              <img
                src="/src/assets/images/service_cctv_camera_1797266695625.jpg"
                alt="Dome and bullet IP security cameras installed cleanly under concrete overhang"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold text-[#0B1D39]">Request CCTV Survey, Installation or Repair</h2>
          <p className="mt-1 text-sm text-slate-600">
            Select your service type and property details. Our field engineer will inspect and issue an itemized quote in INR.
          </p>

          {referenceId ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-6 space-y-3">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>CCTV Service Request Logged</span>
              </div>
              <p className="text-sm text-slate-700">
                Reference ID: <strong className="font-mono">{referenceId}</strong>. We will reach out shortly to confirm your survey or repair visit.
              </p>
              <div className="flex flex-wrap gap-3">
                {firebaseUser && isEmailVerified ? (
                  <Link
                    to="/customer/requests"
                    className="rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white"
                  >
                    View Request Status
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Login to Portal
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setReferenceId('')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  New Request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="cctv-type" className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Type
                  </label>
                  <select
                    id="cctv-type"
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value as CctvRequestType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  >
                    <option value={CctvRequestType.SURVEY}>Site Survey</option>
                    <option value={CctvRequestType.INSTALLATION}>New Installation</option>
                    <option value={CctvRequestType.REPAIR}>Repair / No Signal</option>
                    <option value={CctvRequestType.AMC}>Annual Maintenance (AMC)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cctv-prop" className="block text-xs font-semibold text-slate-700 mb-1">
                    Property Type
                  </label>
                  <select
                    id="cctv-prop"
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value as CctvPropertyType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  >
                    <option value={CctvPropertyType.HOME}>Home / Society</option>
                    <option value={CctvPropertyType.SHOP}>Retail Shop</option>
                    <option value={CctvPropertyType.OFFICE}>Office / Clinic</option>
                    <option value={CctvPropertyType.WAREHOUSE}>Warehouse / Factory</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cctv-cams" className="block text-xs font-semibold text-slate-700 mb-1">
                    Estimated Cameras
                  </label>
                  <input
                    id="cctv-cams"
                    type="number"
                    min={1}
                    max={128}
                    value={cameraCount}
                    onChange={(e) => setCameraCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono focus:border-[#0891B2] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cctv-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Name
                  </label>
                  <input
                    id="cctv-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Sneha Deshmukh"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cctv-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number
                  </label>
                  <input
                    id="cctv-phone"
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
                  <label htmlFor="cctv-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    id="cctv-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.in"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cctv-pincode" className="block text-xs font-semibold text-slate-700 mb-1">
                    Site Pincode
                  </label>
                  <input
                    id="cctv-pincode"
                    type="text"
                    maxLength={6}
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                    placeholder="400607"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0891B2] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cctv-address" className="block text-xs font-semibold text-slate-700 mb-1">
                  Site Address
                </label>
                <input
                  id="cctv-address"
                  type="text"
                  required
                  value={addressText}
                  onChange={(e) => setAddressText(e.target.value)}
                  placeholder="Shop 12, Ground Floor, Highland Corporate Park, Thane"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cctv-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Requirements or Issue Description
                </label>
                <textarea
                  id="cctv-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Need 4 outdoor cameras covering entry gate and parking, plus 30 days backup."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0891B2] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#0891B2] py-3 px-4 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting CCTV Request...' : 'Request CCTV Service'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
