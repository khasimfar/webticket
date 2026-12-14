import React from 'react';
import { Link } from 'react-router-dom';
import { SEED_COMPANY_SETTINGS } from '../data/seedData';
import { PWAInstallButton } from './PWAInstallButton';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0B1D39] text-slate-300 border-t border-slate-800">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-white font-bold text-lg">
              <span className="font-display">Anam Networks</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Fiber broadband ISP, commercial &amp; residential CCTV surveillance installation, and genuine networking hardware across Thane, Mumbai, and Navi Mumbai.
            </p>
            <div className="pt-2">
              <PWAInstallButton variant="dark" />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white tracking-wide mb-3">Services &amp; Store</h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/internet" className="hover:text-cyan-300 transition-colors">Fiber Internet Plans</Link></li>
              <li><Link to="/cctv" className="hover:text-cyan-300 transition-colors">CCTV Survey &amp; AMC</Link></li>
              <li><Link to="/shop" className="hover:text-cyan-300 transition-colors">Networking Hardware Shop</Link></li>
              <li><Link to="/contact" className="hover:text-cyan-300 transition-colors">Check Service Area</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white tracking-wide mb-3">Portals</h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/login" className="hover:text-cyan-300 transition-colors">Customer Portal Login</Link></li>
              <li><Link to="/register" className="hover:text-cyan-300 transition-colors">Create Customer Account</Link></li>
              <li><Link to="/customer/tickets" className="hover:text-cyan-300 transition-colors">Report a Problem</Link></li>
              <li><Link to="/technician" className="hover:text-cyan-300 transition-colors">Technician Desk</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-white tracking-wide mb-3">Registered Office</h3>
            <p className="text-xs leading-relaxed text-slate-400">
              {SEED_COMPANY_SETTINGS.registeredAddress}
            </p>
            <p className="mt-2 text-xs text-slate-300 font-mono">
              {SEED_COMPANY_SETTINGS.supportPhone}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {SEED_COMPANY_SETTINGS.supportEmail}
            </p>
            <p className="mt-2 text-[11px] font-mono text-slate-400">
              GSTIN: {SEED_COMPANY_SETTINGS.gstin}
            </p>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Anam Networks. All rights reserved. Currency: INR · Timezone: IST (Asia/Kolkata).</p>
          <p>https://www.anamnetworks.com</p>
        </div>
      </div>
    </footer>
  );
};
