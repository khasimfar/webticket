import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, Edit3, Package, Plus, Trash2, Upload } from 'lucide-react';
import { StatusLabel } from '../../components/StatusLabel';
import {
  adminCreateDoc,
  adminDeleteDoc,
  adminRecordInventoryChange,
  adminUpdateDoc,
  seedCatalogToFirestore,
  uploadFileToStorage,
} from '../../services/firestoreService';
import {
  CctvRequestStatus,
  ConnectionRequestStatus,
  ManualPaymentStatus,
  PlanAvailability,
  PlanCategory,
  Product,
  SubscriptionStatus,
  TechnicianJobStatus,
  TicketStatus,
  UserRole,
} from '../../types/models';
import { formatEnumLabel, formatINR } from '../../utils/formatters';
import { useAdminData } from './adminContext';

export const AdminDashboardPage: React.FC = () => {
  const {
    actor,
    loading,
    errorMsg,
    users,
    subscriptions,
    connectionRequests,
    cctvRequests,
    tickets,
    technicianJobs,
    products,
    orders,
    payments,
    refreshAll,
    audit,
  } = useAdminData();

  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  const customerCount = users.filter((u) => u.role === UserRole.CUSTOMER).length;
  const activeSubs = subscriptions.filter((s) => s.status === SubscriptionStatus.ACTIVE).length;
  const pendingConn = connectionRequests.filter(
    (r) => r.status === ConnectionRequestStatus.PENDING || r.status === ConnectionRequestStatus.FEASIBILITY_CHECK
  ).length;
  const pendingCctv = cctvRequests.filter(
    (r) => r.status === CctvRequestStatus.PENDING || r.status === CctvRequestStatus.SURVEY_SCHEDULED
  ).length;
  const openTickets = tickets.filter(
    (t) => t.status !== TicketStatus.RESOLVED && t.status !== TicketStatus.CLOSED
  ).length;
  const activeJobs = technicianJobs.filter(
    (j) => j.status !== TechnicianJobStatus.COMPLETED && j.status !== TechnicianJobStatus.CANCELLED
  ).length;
  const lowStockProducts = products.filter((p) => p.stockQuantity <= p.lowStockThreshold);

  const totalSalesInr = orders
    .filter((o) => o.orderStatus !== 'cancelled')
    .reduce((sum, o) => sum + o.totalInr, 0);
  const verifiedPaymentsInr = payments
    .filter((p) => p.status === ManualPaymentStatus.VERIFIED)
    .reduce((sum, p) => sum + p.amountInr, 0);
  const pendingPaymentsCount = payments.filter(
    (p) => p.status === ManualPaymentStatus.SUBMITTED
  ).length;

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMessage('');
    try {
      const count = await seedCatalogToFirestore(actor.uid);
      await audit('SEED_CATALOG', 'products', 'seed_batch', `Seeded ${count} catalog & config docs`);
      await refreshAll();
      setSeedMessage(`Seeded ${count} company settings, service areas, fiber plans, categories, and hardware SKUs to Firestore.`);
    } catch (err) {
      setSeedMessage(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Loading operational telemetry and Firestore collections...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-sm font-bold text-[#0B1D39]">Anam Networks Command Center</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Live overview of fiber activations, CCTV surveys, support tickets, hardware orders, and manual UPI verification.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSeed()}
          disabled={seeding}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B1D39] hover:bg-slate-50 disabled:opacity-60"
        >
          <Database className="w-3.5 h-3.5 text-[#0891B2]" aria-hidden="true" />
          {seeding ? 'Seeding Catalog...' : 'Seed Sample Catalog to Firestore'}
        </button>
      </div>

      {seedMessage && (
        <div className="rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-xs text-[#0B1D39]">
          {seedMessage}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Registered Customers</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D39] tabular-nums">{customerCount}</p>
          <p className="mt-1 text-xs text-slate-500">{activeSubs} active fiber connections</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Service Requests</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {pendingConn + pendingCctv}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pendingConn} fiber • {pendingCctv} CCTV
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Open Tickets & Field Jobs</p>
          <p className="mt-2 text-2xl font-bold text-[#0891B2] tabular-nums">
            {openTickets} / {activeJobs}
          </p>
          <p className="mt-1 text-xs text-slate-500">Open tickets / active technician jobs</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Sales & Verified Payments</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            {formatINR(totalSalesInr)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verified: {formatINR(verifiedPaymentsInr)} ({pendingPaymentsCount} awaiting check)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Low Stock Alert List */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B1D39]">
              Low-Stock Products ({lowStockProducts.length})
            </h3>
            <Link to="/admin/catalog" className="text-xs font-semibold text-[#0891B2] hover:underline">
              Manage Stock
            </Link>
          </div>
          {lowStockProducts.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              All catalog products are above their low-stock thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {lowStockProducts.slice(0, 6).map((p) => (
                <div key={p.id} className="px-6 py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="font-mono text-slate-500">{p.sku}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-bold text-red-700">{p.stockQuantity}</span>
                    <span className="text-slate-500"> / min {p.lowStockThreshold}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Payments & Quick Links */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B1D39]">
              Recent Orders & Payment Queue
            </h3>
            <Link to="/admin/orders-billing" className="text-xs font-semibold text-[#0891B2] hover:underline">
              Billing Queue
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No hardware orders recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {orders.slice(0, 6).map((o) => (
                <div key={o.id} className="px-6 py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-[#0B1D39]">{o.orderNumber}</p>
                    <p className="text-slate-500">{o.customerName || 'Customer'}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatINR(o.totalInr)}
                    </span>
                    <StatusLabel status={o.paymentStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminAreasPlansPage: React.FC = () => {
  const { actor, serviceAreas, internetPlans, refreshAll, audit } = useAdminData();

  // Area form
  const [areaName, setAreaName] = useState('');
  const [areaCity, setAreaCity] = useState('Bengaluru');
  const [areaPincode, setAreaPincode] = useState('');
  const [fiberAvail, setFiberAvail] = useState(true);
  const [cctvAvail, setCctvAvail] = useState(true);
  const [maxSpeed, setMaxSpeed] = useState('300');
  const [savingArea, setSavingArea] = useState(false);

  // Plan form
  const [planName, setPlanName] = useState('');
  const [planCat, setPlanCat] = useState<PlanCategory>(PlanCategory.HOME);
  const [speedMbps, setSpeedMbps] = useState('100');
  const [monthlyPriceInr, setMonthlyPriceInr] = useState('699');
  const [installFeeInr, setInstallFeeInr] = useState('500');
  const [fupDataGb, setFupDataGb] = useState('3300');
  const [savingPlan, setSavingPlan] = useState(false);

  const handleAddArea = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingArea(true);
    try {
      const id = `area_${areaPincode.trim()}_${Date.now()}`;
      await adminCreateDoc(
        'serviceAreas',
        id,
        {
          name: areaName.trim(),
          city: areaCity.trim(),
          pincode: areaPincode.trim(),
          fiberAvailable: fiberAvail,
          cctvAvailable: cctvAvail,
          maxSpeedMbps: Number(maxSpeed) || 300,
          estimatedInstallHours: 24,
          isActive: true,
        },
        actor.uid
      );
      await audit('CREATE_SERVICE_AREA', 'serviceAreas', id, `Added service area ${areaName} (${areaPincode})`);
      setAreaName('');
      setAreaPincode('');
      await refreshAll();
    } finally {
      setSavingArea(false);
    }
  };

  const handleToggleArea = async (id: string, currentActive: boolean) => {
    await adminUpdateDoc('serviceAreas', id, { isActive: !currentActive }, actor.uid);
    await audit('TOGGLE_SERVICE_AREA', 'serviceAreas', id, `Set area isActive=${!currentActive}`);
    await refreshAll();
  };

  const handleAddPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlan(true);
    try {
      const slug = planName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const id = `plan_${slug.replace(/-/g, '_')}_${Date.now()}`;
      await adminCreateDoc(
        'internetPlans',
        id,
        {
          name: planName.trim(),
          slug,
          category: planCat,
          speedMbps: Number(speedMbps) || 100,
          uploadMbps: Number(speedMbps) || 100,
          monthlyPriceInr: Number(monthlyPriceInr) || 699,
          installationFeeInr: Number(installFeeInr) || 0,
          fupDataGb: Number(fupDataGb) || 3300,
          postFupSpeedMbps: 10,
          availabilityStatus: PlanAvailability.AVAILABLE,
          description: `${speedMbps} Mbps symmetric fiber broadband`,
          features: ['Dual-band Wi-Fi ONT', 'Zero throttling up to FUP'],
          isActive: true,
        },
        actor.uid
      );
      await audit('CREATE_INTERNET_PLAN', 'internetPlans', id, `Added plan ${planName}`);
      setPlanName('');
      await refreshAll();
    } finally {
      setSavingPlan(false);
    }
  };

  const handleTogglePlan = async (id: string, currentActive: boolean) => {
    await adminUpdateDoc(
      'internetPlans',
      id,
      {
        isActive: !currentActive,
        availabilityStatus: !currentActive ? PlanAvailability.AVAILABLE : PlanAvailability.DISCONTINUED,
      },
      actor.uid
    );
    await audit('TOGGLE_INTERNET_PLAN', 'internetPlans', id, `Set plan active=${!currentActive}`);
    await refreshAll();
  };

  return (
    <div className="space-y-8">
      {/* Service Areas */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddArea}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0B1D39]">Add Service Area</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Locality / Area Name</label>
            <input
              type="text"
              required
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              placeholder="Indiranagar 100ft Road"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                required
                value={areaCity}
                onChange={(e) => setAreaCity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
              <input
                type="text"
                required
                value={areaPincode}
                onChange={(e) => setAreaPincode(e.target.value)}
                placeholder="560038"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Max Fiber Speed (Mbps)</label>
            <input
              type="number"
              value={maxSpeed}
              onChange={(e) => setMaxSpeed(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
            />
          </div>
          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={fiberAvail} onChange={(e) => setFiberAvail(e.target.checked)} />
              Fiber Available
            </label>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={cctvAvail} onChange={(e) => setCctvAvail(e.target.checked)} />
              CCTV Field Team
            </label>
          </div>
          <button
            type="submit"
            disabled={savingArea}
            className="w-full rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            {savingArea ? 'Adding...' : 'Add Service Area'}
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-[#0B1D39]">Configured Service Areas ({serviceAreas.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Area & City</th>
                  <th className="px-4 py-3 font-semibold">Pincode</th>
                  <th className="px-4 py-3 font-semibold">Services</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {serviceAreas.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{a.name}</div>
                      <div className="text-slate-500">{a.city}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">{a.pincode}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {a.fiberAvailable ? `Fiber (${a.maxSpeedMbps || 300} Mbps)` : 'No Fiber'} •{' '}
                      {a.cctvAvailable ? 'CCTV' : 'No CCTV'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={a.isActive ? 'active' : 'suspended'} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleArea(a.id, a.isActive)}
                        className="text-xs font-semibold text-[#0891B2] hover:underline"
                      >
                        {a.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteDoc('serviceAreas', a.id);
                          await audit('DELETE_SERVICE_AREA', 'serviceAreas', a.id, `Deleted area ${a.name}`);
                          await refreshAll();
                        }}
                        aria-label={`Delete ${a.name}`}
                        className="text-red-600 hover:text-red-700 align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Internet Plans */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddPlan}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0B1D39]">Add Fiber Internet Plan</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Name</label>
            <input
              type="text"
              required
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="Anam Fiber Express 150"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={planCat}
                onChange={(e) => setPlanCat(e.target.value as PlanCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value={PlanCategory.HOME}>Home</option>
                <option value={PlanCategory.BUSINESS}>Business</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Speed (Mbps)</label>
              <input
                type="number"
                required
                value={speedMbps}
                onChange={(e) => setSpeedMbps(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly ₹</label>
              <input
                type="number"
                required
                value={monthlyPriceInr}
                onChange={(e) => setMonthlyPriceInr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Install ₹</label>
              <input
                type="number"
                required
                value={installFeeInr}
                onChange={(e) => setInstallFeeInr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">FUP (GB)</label>
              <input
                type="number"
                required
                value={fupDataGb}
                onChange={(e) => setFupDataGb(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingPlan}
            className="w-full rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            {savingPlan ? 'Saving Plan...' : 'Publish Fiber Plan'}
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-[#0B1D39]">Internet Plans ({internetPlans.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Speed / FUP</th>
                  <th className="px-4 py-3 font-semibold">Monthly / Install</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {internetPlans.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-slate-500">{formatEnumLabel(p.category)}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {p.speedMbps} Mbps • {p.fupDataGb} GB
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className="font-semibold">{formatINR(p.monthlyPriceInr)}</span>
                      <span className="text-slate-500"> / {formatINR(p.installationFeeInr)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={p.availabilityStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleTogglePlan(p.id, p.isActive)}
                        className="text-xs font-semibold text-[#0891B2] hover:underline"
                      >
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};

export const AdminCatalogPage: React.FC = () => {
  const { actor, categories, products, inventoryTx, refreshAll, audit } = useAdminData();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Hikvision');
  const [categoryName, setCategoryName] = useState(categories[0]?.name || 'CCTV Cameras');
  const [priceInr, setPriceInr] = useState('2499');
  const [mrpInr, setMrpInr] = useState('3299');
  const [gstRatePercent, setGstRatePercent] = useState('18');
  const [stockQuantity, setStockQuantity] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('3');
  const [shortDescription, setShortDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  const [catName, setCatName] = useState('');
  const [stockAdjustMap, setStockAdjustMap] = useState<Record<string, string>>({});

  const resetForm = () => {
    setEditingId(null);
    setSku('');
    setName('');
    setBrand('Hikvision');
    setPriceInr('2499');
    setMrpInr('3299');
    setGstRatePercent('18');
    setStockQuantity('10');
    setLowStockThreshold('3');
    setShortDescription('');
    setImageUrl('');
  };

  const loadForEdit = (p: Product & { id: string }) => {
    setEditingId(p.id);
    setSku(p.sku);
    setName(p.name);
    setBrand(p.brand);
    setCategoryName(p.categoryName);
    setPriceInr(String(p.priceInr));
    setMrpInr(String(p.mrpInr || p.priceInr));
    setGstRatePercent(String(p.gstRatePercent));
    setStockQuantity(String(p.stockQuantity));
    setLowStockThreshold(String(p.lowStockThreshold));
    setShortDescription(p.shortDescription || '');
    setImageUrl(p.imageUrls?.[0] || '');
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadFileToStorage(`products/${editingId || 'new'}`, file);
      setImageUrl(url);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProd(true);
    try {
      const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const payload = {
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        slug,
        categoryName,
        brand: brand.trim(),
        priceInr: Number(priceInr) || 0,
        mrpInr: Number(mrpInr) || Number(priceInr) || 0,
        gstRatePercent: Number(gstRatePercent) || 18,
        stockQuantity: Math.max(0, Number(stockQuantity) || 0),
        lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 3),
        unit: 'pcs',
        imageUrls: imageUrl.trim() ? [imageUrl.trim()] : [],
        shortDescription: shortDescription.trim(),
        description: shortDescription.trim(),
        isActive: true,
        isFeatured: true,
      };
      if (editingId) {
        await adminUpdateDoc('products', editingId, payload, actor.uid);
        await audit('UPDATE_PRODUCT', 'products', editingId, `Updated SKU ${payload.sku}`);
      } else {
        const newId = `prod_${slug.replace(/-/g, '_').slice(0, 40)}_${Date.now().toString().slice(-4)}`;
        await adminCreateDoc('products', newId, payload, actor.uid);
        await audit('CREATE_PRODUCT', 'products', newId, `Created SKU ${payload.sku}`);
      }
      resetForm();
      await refreshAll();
    } finally {
      setSavingProd(false);
    }
  };

  const handleAdjustStock = async (p: Product & { id: string }, sign: 1 | -1) => {
    const qty = Math.max(1, Math.floor(Number(stockAdjustMap[p.id] || '1')));
    await adminRecordInventoryChange(
      p,
      sign * qty,
      sign > 0 ? 'purchase' : 'adjustment',
      sign > 0 ? 'Stock restock recorded by admin' : 'Manual stock reduction',
      p.sku,
      actor.uid
    );
    await audit('STOCK_ADJUST', 'products', p.id, `${sign > 0 ? '+' : '-'}${qty} units on ${p.sku}`);
    await refreshAll();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const slug = catName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const id = `cat_${slug.replace(/-/g, '_')}`;
    await adminCreateDoc(
      'productCategories',
      id,
      {
        name: catName.trim(),
        slug,
        sortOrder: categories.length + 1,
        isActive: true,
      },
      actor.uid
    );
    setCatName('');
    await refreshAll();
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Product Editor */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B1D39]">
                {editingId ? 'Edit Hardware SKU' : 'Add Hardware Product'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SKU</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="ANM-CAM-4MP"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="4MP ColorVu Bullet IP Camera"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  {categories.length === 0 && (
                    <>
                      <option value="CCTV Cameras">CCTV Cameras</option>
                      <option value="DVRs & NVRs">DVRs &amp; NVRs</option>
                      <option value="Routers & Switches">Routers &amp; Switches</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GST Rate (%)</label>
                <select
                  value={gstRatePercent}
                  onChange={(e) => setGstRatePercent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                >
                  <option value="0">0%</option>
                  <option value="5">5%</option>
                  <option value="12">12%</option>
                  <option value="18">18%</option>
                  <option value="28">28%</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Price ₹</label>
                <input
                  type="number"
                  required
                  value={priceInr}
                  onChange={(e) => setPriceInr(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">MRP ₹</label>
                <input
                  type="number"
                  value={mrpInr}
                  onChange={(e) => setMrpInr(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Stock</label>
                <input
                  type="number"
                  required
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Min Alert</label>
                <input
                  type="number"
                  required
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Short Description</label>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Image URL or Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or upload image"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <label className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImg ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProd}
              className="w-full rounded-lg bg-[#0891B2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
            >
              {savingProd ? 'Saving...' : editingId ? 'Update Product' : 'Add Product to Catalog'}
            </button>
          </form>

          {/* Categories Quick Add */}
          <form
            onSubmit={handleAddCategory}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-xs font-bold text-[#0B1D39] uppercase tracking-wide">
              Categories ({categories.length})
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="New category name"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </form>
        </div>

        {/* Product List & Inventory Transactions */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0B1D39] flex items-center gap-2">
                <Package className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
                Hardware Catalog ({products.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">SKU & Product</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Stock Adjust</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-slate-500 font-mono">
                          {p.sku} • {p.brand} • {p.gstRatePercent}% GST
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-semibold">
                        {formatINR(p.priceInr)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-bold tabular-nums w-8 ${
                              p.stockQuantity <= p.lowStockThreshold ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {p.stockQuantity}
                          </span>
                          <input
                            type="number"
                            min={1}
                            value={stockAdjustMap[p.id] || '1'}
                            onChange={(e) =>
                              setStockAdjustMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            className="w-12 rounded border border-slate-300 px-1.5 py-0.5 text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAdjustStock(p, 1)}
                            className="rounded border border-slate-300 px-1.5 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-50"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAdjustStock(p, -1)}
                            className="rounded border border-slate-300 px-1.5 py-0.5 font-semibold text-red-700 hover:bg-red-50"
                          >
                            -
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => loadForEdit(p)}
                          aria-label={`Edit ${p.name}`}
                          className="text-[#0891B2] hover:text-[#0E7490]"
                        >
                          <Edit3 className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminUpdateDoc('products', p.id, { isActive: !p.isActive }, actor.uid);
                            await refreshAll();
                          }}
                          className="text-[11px] font-semibold text-slate-600 hover:underline"
                        >
                          {p.isActive ? 'Hide' : 'Show'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200">
              <h3 className="text-xs font-bold text-[#0B1D39] uppercase tracking-wide">
                Recent Inventory Transactions ({inventoryTx.length})
              </h3>
            </div>
            {inventoryTx.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">No inventory movements logged yet.</div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-56 overflow-y-auto">
                {inventoryTx.slice(0, 12).map((tx) => (
                  <div key={tx.id} className="px-5 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{tx.productName || tx.sku}</span>
                      <span className="text-slate-500"> — {tx.reason || tx.type}</span>
                    </div>
                    <span className="font-mono font-semibold tabular-nums">
                      {tx.quantityDelta > 0 ? `+${tx.quantityDelta}` : tx.quantityDelta} ({tx.previousStock}→{tx.newStock})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
