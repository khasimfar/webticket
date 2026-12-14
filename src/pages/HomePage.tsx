import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, MapPin, ShieldCheck, ShoppingBag, Wifi, Wrench } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { fetchInternetPlans, fetchProducts, fetchServiceAreas } from '../services/firestoreService';
import { InternetPlan, Product, ServiceArea } from '../types/models';
import { formatINR } from '../utils/formatters';
import { ProductVisual } from '../components/ProductVisual';
import { StatusLabel } from '../components/StatusLabel';
import { SEED_INTERNET_PLANS, SEED_PRODUCTS, SEED_SERVICE_AREAS } from '../data/seedData';

const INITIAL_PLANS: InternetPlan[] = SEED_INTERNET_PLANS.filter((p) => p.isActive)
  .slice(0, 3)
  .map((p) => ({ ...p, createdAt: '', updatedAt: '' }));
const INITIAL_PRODUCTS: Product[] = SEED_PRODUCTS.filter((p) => p.isActive && p.isFeatured)
  .slice(0, 4)
  .map((p) => ({ ...p, createdAt: '', updatedAt: '' }));
const INITIAL_AREAS: ServiceArea[] = SEED_SERVICE_AREAS.map((a) => ({
  ...a,
  createdAt: '',
  updatedAt: '',
}));

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const [plans, setPlans] = useState<InternetPlan[]>(INITIAL_PLANS);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [areas, setAreas] = useState<ServiceArea[]>(INITIAL_AREAS);
  const [pincodeQuery, setPincodeQuery] = useState('');
  const [pincodeResult, setPincodeResult] = useState<ServiceArea | null | 'none'>(null);

  useEffect(() => {
    void fetchInternetPlans().then((res) => setPlans(res.filter((p) => p.isActive).slice(0, 3)));
    void fetchProducts().then((res) =>
      setProducts(res.filter((p) => p.isActive && p.isFeatured).slice(0, 4))
    );
    void fetchServiceAreas().then(setAreas);
  }, []);

  const handlePincodeCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pincodeQuery.trim();
    if (!clean) return;
    const match = areas.find((a) => a.pincode === clean && a.isActive);
    setPincodeResult(match || 'none');
  };

  return (
    <div className="bg-white">
      {/* Split Hero Section */}
      <section className="border-b border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-[#0891B2]">
                Anam Networks · Fiber ISP, CCTV &amp; Networking Hardware
              </p>
              <h1
                className="mt-3 font-display font-bold text-[#0B1D39] tracking-tight leading-[1.12]"
                style={{ fontSize: 'clamp(2.15rem, 3.8vw, 3.35rem)', textWrap: 'balance' }}
              >
                Reliable fiber internet and CCTV security built for Indian homes and businesses.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl">
                Connect with symmetric FTTH broadband, book certified CCTV site surveys and maintenance, or order genuine surveillance and networking hardware with GST billing in INR.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/internet"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0891B2] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0E7490] transition-colors whitespace-nowrap shrink-0"
                >
                  Request Internet Connection
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/cctv"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#0B1D39] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Request CCTV Survey
                </Link>
                <Link
                  to="/customer/tickets"
                  className="inline-flex items-center gap-2 rounded-lg px-3.5 py-3 text-sm font-semibold text-slate-700 hover:text-[#0B1D39] hover:underline whitespace-nowrap shrink-0"
                >
                  Report a Problem
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] lg:min-h-[380px] overflow-hidden rounded-xl border border-slate-200 bg-[#0B1D39]">
                <img
                  src="/src/assets/images/hero_network_fiber_1797266694741.jpg"
                  alt="Anam Networks fiber optic network operations center and server racks"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            </div>
          </div>

          {/* 4-column Service Strip below Hero */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Wifi,
                title: 'Fiber Broadband',
                detail: '50 Mbps to 1 Gbps plans starting at ₹499/mo',
                to: '/internet',
              },
              {
                icon: ShieldCheck,
                title: 'CCTV Installation & AMC',
                detail: 'Site survey, IP & HD camera setup, preventive repair',
                to: '/cctv',
              },
              {
                icon: ShoppingBag,
                title: 'Hardware Store',
                detail: 'Cameras, NVRs, hard drives, Cat6 cables & PoE switches',
                to: '/shop',
              },
              {
                icon: Wrench,
                title: 'Tracked Field Support',
                detail: 'Ticket timeline, technician job codes & completion proof',
                to: '/customer/tickets',
              },
            ].map((item) => (
              <Link
                key={item.title}
                to={item.to}
                className="group rounded-xl border border-slate-200 bg-white p-5 hover:border-[#0891B2] transition-colors"
              >
                <item.icon className="h-5 w-5 text-[#0891B2]" aria-hidden="true" />
                <h2 className="mt-3 text-sm font-bold text-[#0B1D39] group-hover:text-[#0891B2] transition-colors">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.detail}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Fiber Plans */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1D39]">Popular Fiber Internet Plans</h2>
            <p className="mt-1 text-sm text-slate-600">
              Symmetric upload and download speeds with transparent FUP limits in INR.
            </p>
          </div>
          <Link
            to="/internet"
            className="text-sm font-semibold text-[#0891B2] hover:text-[#0E7490] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            View all plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="capitalize font-medium">{plan.category} Fiber</span>
                  <StatusLabel status={plan.availabilityStatus} />
                </div>
                <h3 className="mt-2 text-lg font-bold text-[#0B1D39]">{plan.name}</h3>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#0B1D39]">
                    {formatINR(plan.monthlyPriceInr)}
                  </span>
                  <span className="text-xs text-slate-500">/ month + GST</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  <strong className="font-mono text-slate-900">{plan.speedMbps} Mbps</strong> ·{' '}
                  {plan.fupDataGb.toLocaleString('en-IN')} GB FUP · Install{' '}
                  {plan.installationFeeInr === 0 ? 'Free' : formatINR(plan.installationFeeInr)}
                </p>
                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  {(plan.features || []).slice(0, 3).map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#0891B2] shrink-0" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/internet?plan=${encodeURIComponent(plan.id || '')}`)}
                className="mt-6 w-full rounded-lg bg-[#0B1D39] py-2.5 px-4 text-xs font-semibold text-white hover:bg-[#142F59] transition-colors"
              >
                Request Connection
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Featured CCTV & Networking Hardware */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1D39]">Featured CCTV &amp; Networking Hardware</h2>
            <p className="mt-1 text-sm text-slate-600">
              Genuine cameras, PoE NVRs, Wi-Fi 6 routers, and Cat6 cabling ready for delivery or Thane counter pickup.
            </p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-semibold text-[#0891B2] hover:text-[#0E7490] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Open Hardware Shop <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <div
              key={product.id}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-slate-300 transition-colors"
            >
              <Link to={`/shop/${product.id}`} className="block">
                <ProductVisual
                  imageUrl={product.imageUrls?.[0]}
                  name={product.name}
                  categoryName={product.categoryName}
                  brand={product.brand}
                  sku={product.sku}
                />
                <div className="p-4">
                  <p className="text-[11px] font-medium text-slate-500">
                    {product.brand} · {product.categoryName}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-[#0B1D39] line-clamp-2 group-hover:text-[#0891B2] transition-colors">
                    {product.name}
                  </h3>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-base font-bold font-mono tabular-nums text-[#0B1D39]">
                      {formatINR(product.priceInr)}
                    </span>
                    {product.mrpInr && product.mrpInr > product.priceInr && (
                      <span className="text-xs font-mono tabular-nums text-slate-400 line-through">
                        {formatINR(product.mrpInr)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
              <div className="px-4 pb-4">
                <button
                  type="button"
                  disabled={product.stockQuantity <= 0}
                  onClick={() => addToCart(product, 1)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 px-3 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50 disabled:opacity-50 transition-colors"
                >
                  {product.stockQuantity > 0 ? 'Add to Cart' : 'Out of Stock'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Service Coverage Checker */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <h2 className="text-xl font-bold text-[#0B1D39]">Check Service Availability by Pincode</h2>
            <p className="mt-2 text-sm text-slate-600">
              Enter your 6-digit Indian pincode (for example 400601, 400607, 400080, or 400708) to verify FTTH fiber and CCTV deployment coverage.
            </p>
            <form onSubmit={handlePincodeCheck} className="mt-4 flex flex-col sm:flex-row gap-3 max-w-lg">
              <label htmlFor="home-pincode" className="sr-only">
                6-digit Pincode
              </label>
              <input
                id="home-pincode"
                type="text"
                maxLength={6}
                value={pincodeQuery}
                onChange={(e) => setPincodeQuery(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit pincode (e.g. 400601)"
                className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-mono text-slate-900 focus:border-[#0891B2] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0B1D39] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#142F59] whitespace-nowrap shrink-0"
              >
                Check Coverage
              </button>
            </form>

            {pincodeResult && pincodeResult !== 'none' && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-white p-4 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-semibold text-emerald-700">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {pincodeResult.name}, {pincodeResult.city} ({pincodeResult.pincode})
                  </span>
                </div>
                <p className="mt-1">
                  Fiber Broadband: <strong>{pincodeResult.fiberAvailable ? `Up to ${pincodeResult.maxSpeedMbps} Mbps` : 'Feasibility Survey Required'}</strong> · CCTV Services: <strong>{pincodeResult.cctvAvailable ? 'Available' : 'On Request'}</strong> · Typical Install: {pincodeResult.estimatedInstallHours} hrs.
                </p>
              </div>
            )}

            {pincodeResult === 'none' && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-white p-4 text-xs text-slate-700">
                Pincode <strong>{pincodeQuery}</strong> is not yet on instant auto-coverage.{' '}
                <Link to="/contact" className="font-semibold text-[#0891B2] underline">
                  Submit a Service-Area Enquiry
                </Link>{' '}
                for a custom feasibility check.
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
            <Link
              to="/contact"
              className="inline-flex items-center justify-center rounded-lg bg-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490] whitespace-nowrap"
            >
              Service-Area Enquiry Form
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1D39] hover:bg-slate-50 whitespace-nowrap"
            >
              About Anam Networks
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
