import React from 'react';
import { Link } from 'react-router-dom';
import { SEED_COMPANY_SETTINGS } from '../data/seedData';

export const AboutPage: React.FC = () => {
  return (
    <div className="bg-white">
      <section className="bg-slate-50 border-b border-slate-200 py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-[#0891B2]">About Anam Networks</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-[#0B1D39]">
            Local Fiber Infrastructure, Certified CCTV Engineering &amp; Genuine Hardware
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            Anam Networks operates fiber-to-the-home (FTTH) broadband networks, commercial CCTV surveillance systems, and a dedicated hardware supply desk serving residences, clinics, retail stores, and warehouses across Thane, Mumbai, and Navi Mumbai.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: '01. Symmetric Fiber Delivery',
              body: 'Every residential and business broadband connection is terminated using optical fusion splicing and verified power-level testing before handover.',
            },
            {
              title: '02. Documented CCTV Craft',
              body: 'Technicians capture before-and-after site photos, record device serial numbers, and confirm storage retention before closing any installation job.',
            },
            {
              title: '03. Transparent INR & GST Billing',
              body: 'Whether paying for monthly fiber rentals or purchasing hardware, every transaction generates a unique GST-ready tax invoice with verifiable payment tracking.',
            },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-slate-200 p-6">
              <h2 className="text-base font-bold text-[#0B1D39]">{item.title}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 text-sm text-slate-700">
            <h2 className="text-lg font-bold text-[#0B1D39]">Company Registration &amp; Support Desk</h2>
            <p>{SEED_COMPANY_SETTINGS.registeredAddress}</p>
            <p className="font-mono text-xs text-slate-600">
              GSTIN: {SEED_COMPANY_SETTINGS.gstin} · Domain: {SEED_COMPANY_SETTINGS.domain}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/internet"
              className="rounded-lg bg-[#0B1D39] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#142F59]"
            >
              Request Internet Connection
            </Link>
            <Link
              to="/cctv"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50"
            >
              Request CCTV Survey
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
