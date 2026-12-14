import React, { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  HardHat,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { PortalNavItem, PortalShell } from '../../components/PortalShell';
import { StatusLabel } from '../../components/StatusLabel';
import { useAuth } from '../../context/AuthContext';
import {
  adminUpdateDoc,
  fetchTechnicianAppointments,
  fetchTechnicianJobs,
  fetchTechnicianTickets,
  fetchTicketMessagesForRole,
  sendTicketMessage,
  updateTechnicianJobProgress,
  uploadFileToStorage,
} from '../../services/firestoreService';
import {
  Appointment,
  AppointmentStatus,
  MaterialUsedItem,
  TechnicianJob,
  TechnicianJobStatus,
  Ticket,
  TicketMessage,
  TicketStatus,
  UserRole,
} from '../../types/models';
import { formatDateTimeIST, formatEnumLabel } from '../../utils/formatters';

const TECH_NAV: PortalNavItem[] = [
  { to: '/technician', label: 'Dashboard', icon: HardHat, end: true },
  { to: '/technician/jobs', label: 'Assigned Jobs', icon: ClipboardList },
  { to: '/technician/tickets', label: 'Assigned Tickets', icon: MessageSquare },
  { to: '/technician/appointments', label: 'Appointments', icon: Calendar },
];

export const TechnicianPortal: React.FC = () => {
  const { firebaseUser, userAccount } = useAuth();
  const uid = firebaseUser?.uid || '';
  const techName = userAccount?.displayName || 'Technician';

  const [jobs, setJobs] = useState<Array<TechnicianJob & { id: string }>>([]);
  const [tickets, setTickets] = useState<Array<Ticket & { id: string }>>([]);
  const [appointments, setAppointments] = useState<Array<Appointment & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [j, t, a] = await Promise.all([
        fetchTechnicianJobs(uid),
        fetchTechnicianTickets(uid),
        fetchTechnicianAppointments(uid),
      ]);
      setJobs(j as Array<TechnicianJob & { id: string }>);
      setTickets(t as Array<Ticket & { id: string }>);
      setAppointments(a as Array<Appointment & { id: string }>);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not load assigned jobs. Ensure your technician account is active.'
      );
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <Routes>
      <Route
        index
        element={
          <PortalShell title="Field Dashboard" portalLabel="Technician Portal" navItems={TECH_NAV}>
            <TechDashboard
              jobs={jobs}
              tickets={tickets}
              appointments={appointments}
              loading={loading}
              errorMsg={errorMsg}
            />
          </PortalShell>
        }
      />
      <Route
        path="jobs"
        element={
          <PortalShell title="Assigned Field Jobs" portalLabel="Technician Portal" navItems={TECH_NAV}>
            <TechJobsPage
              uid={uid}
              jobs={jobs}
              loading={loading}
              onRefresh={loadData}
            />
          </PortalShell>
        }
      />
      <Route
        path="tickets"
        element={
          <PortalShell title="Assigned Support Tickets" portalLabel="Technician Portal" navItems={TECH_NAV}>
            <TechTicketsPage
              uid={uid}
              techName={techName}
              role={userAccount?.role || UserRole.TECHNICIAN}
              tickets={tickets}
              loading={loading}
              onRefresh={loadData}
            />
          </PortalShell>
        }
      />
      <Route
        path="appointments"
        element={
          <PortalShell title="Service Appointments" portalLabel="Technician Portal" navItems={TECH_NAV}>
            <TechAppointmentsPage
              uid={uid}
              appointments={appointments}
              loading={loading}
              onRefresh={loadData}
            />
          </PortalShell>
        }
      />
    </Routes>
  );
};

const TechDashboard: React.FC<{
  jobs: Array<TechnicianJob & { id: string }>;
  tickets: Array<Ticket & { id: string }>;
  appointments: Array<Appointment & { id: string }>;
  loading: boolean;
  errorMsg: string;
}> = ({ jobs, tickets, appointments, loading, errorMsg }) => {
  const activeJobs = jobs.filter(
    (j) =>
      j.status !== TechnicianJobStatus.COMPLETED &&
      j.status !== TechnicianJobStatus.CANCELLED
  );
  const waitingMaterial = jobs.filter(
    (j) => j.status === TechnicianJobStatus.WAITING_FOR_MATERIAL
  );
  const completedJobs = jobs.filter((j) => j.status === TechnicianJobStatus.COMPLETED);
  const openTickets = tickets.filter(
    (t) => t.status !== TicketStatus.RESOLVED && t.status !== TicketStatus.CLOSED
  );
  const upcomingAppts = appointments.filter(
    (a) => a.status === AppointmentStatus.SCHEDULED || a.status === AppointmentStatus.RESCHEDULED
  );

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Loading assigned technician schedule...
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active Assigned Jobs</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D39] tabular-nums">{activeJobs.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {waitingMaterial.length} waiting for material
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Completed Jobs</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            {completedJobs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {completedJobs.filter((j) => j.customerConfirmed).length} customer confirmed
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Open Support Tickets</p>
          <p className="mt-2 text-2xl font-bold text-[#0891B2] tabular-nums">{openTickets.length}</p>
          <p className="mt-1 text-xs text-slate-500">Assigned for field resolution</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Scheduled Visits</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D39] tabular-nums">
            {upcomingAppts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Confirmed customer slots</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-[#0B1D39]">Priority Active Jobs</h2>
        </div>
        {activeJobs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No active jobs currently assigned to your queue.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {activeJobs.slice(0, 6).map((job) => (
              <div
                key={job.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-[#0B1D39]">
                      {job.jobNumber}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {formatEnumLabel(job.jobType)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{job.customerName}</p>
                  <p className="text-xs text-slate-600">{job.serviceAddress}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <a
                    href={`tel:${job.customerPhone}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0891B2] hover:underline tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    {job.customerPhone}
                  </a>
                  <StatusLabel status={job.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const TechJobsPage: React.FC<{
  uid: string;
  jobs: Array<TechnicianJob & { id: string }>;
  loading: boolean;
  onRefresh: () => Promise<void>;
}> = ({ uid, jobs, loading, onRefresh }) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');

  const filtered = jobs.filter((j) => {
    if (statusFilter === 'active') {
      return (
        j.status !== TechnicianJobStatus.COMPLETED &&
        j.status !== TechnicianJobStatus.CANCELLED
      );
    }
    if (statusFilter === 'completed') {
      return j.status === TechnicianJobStatus.COMPLETED;
    }
    return true;
  });

  const selected = filtered.find((j) => j.id === selectedId) || filtered[0] || null;

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Loading jobs...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(['all', 'active', 'completed'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors ${
              statusFilter === tab
                ? 'bg-[#0B1D39] text-white border-[#0B1D39]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {tab === 'all' ? 'All Jobs' : tab === 'active' ? 'Active' : 'Completed'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No jobs found in this filter. Only jobs assigned to your account appear here.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2">
            {filtered.map((job) => {
              const active = selected?.id === job.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedId(job.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors ${
                    active
                      ? 'bg-[#0B1D39] text-white border-[#0B1D39]'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        active ? 'text-cyan-300' : 'text-[#0891B2]'
                      }`}
                    >
                      {job.jobNumber}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {formatEnumLabel(job.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold truncate">{job.customerName}</p>
                  <p
                    className={`mt-0.5 text-xs truncate ${
                      active ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {formatEnumLabel(job.jobType)} • {job.serviceAddress}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            {selected && (
              <JobWorkOrderEditor
                key={selected.id}
                uid={uid}
                job={selected}
                onSaved={onRefresh}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const JobWorkOrderEditor: React.FC<{
  uid: string;
  job: TechnicianJob & { id: string };
  onSaved: () => Promise<void>;
}> = ({ uid, job, onSaved }) => {
  const isTerminal =
    job.status === TechnicianJobStatus.COMPLETED ||
    job.status === TechnicianJobStatus.CANCELLED;

  const [status, setStatus] = useState<TechnicianJobStatus>(job.status);
  const [workNotes, setWorkNotes] = useState(job.workNotes || '');
  const [installationDetails, setInstallationDetails] = useState(
    job.installationDetails || ''
  );
  const [materials, setMaterials] = useState<MaterialUsedItem[]>(job.materialsUsed || []);
  const [serials, setSerials] = useState<string[]>(job.deviceSerialNumbers || []);
  const [beforeUrls, setBeforeUrls] = useState<string[]>(job.beforeImageUrls || []);
  const [afterUrls, setAfterUrls] = useState<string[]>(job.afterImageUrls || []);

  const [newMatName, setNewMatName] = useState('');
  const [newMatQty, setNewMatQty] = useState('1');
  const [newMatUnit, setNewMatUnit] = useState('pcs');
  const [newSerial, setNewSerial] = useState('');

  const [uploadingBefore, setUploadingBefore] = useState(false);
  const [uploadingAfter, setUploadingAfter] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handlePhotoUpload = async (
    kind: 'before' | 'after',
    file: File | null
  ) => {
    if (!file || isTerminal) return;
    setErrMsg('');
    if (kind === 'before') setUploadingBefore(true);
    else setUploadingAfter(true);
    try {
      const url = await uploadFileToStorage(`jobs/${job.id}/${kind}`, file);
      if (kind === 'before') {
        setBeforeUrls((prev) => [...prev, url].slice(0, 5));
      } else {
        setAfterUrls((prev) => [...prev, url].slice(0, 5));
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      if (kind === 'before') setUploadingBefore(false);
      else setUploadingAfter(false);
    }
  };

  const addMaterial = () => {
    if (!newMatName.trim()) return;
    const qty = Math.max(1, Number(newMatQty) || 1);
    setMaterials((prev) =>
      [...prev, { name: newMatName.trim(), quantity: qty, unit: newMatUnit.trim() || 'pcs' }].slice(
        0,
        15
      )
    );
    setNewMatName('');
    setNewMatQty('1');
  };

  const addSerial = () => {
    if (!newSerial.trim()) return;
    setSerials((prev) => [...prev, newSerial.trim()].slice(0, 15));
    setNewSerial('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTerminal) return;
    setSaving(true);
    setMsg('');
    setErrMsg('');
    try {
      await updateTechnicianJobProgress(job.id, uid, {
        status,
        workNotes: workNotes.trim().slice(0, 2000),
        installationDetails: installationDetails.trim().slice(0, 1500),
        materialsUsed: materials,
        deviceSerialNumbers: serials,
        beforeImageUrls: beforeUrls,
        afterImageUrls: afterUrls,
      });
      await onSaved();
      setMsg('Work order progress saved.');
    } catch (err) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : 'Unable to update job. Verify your account has active technician permissions.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#0B1D39] font-mono">{job.jobNumber}</h2>
            <StatusLabel status={job.status} />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {formatEnumLabel(job.jobType)} • Updated {formatDateTimeIST(job.updatedAt)}
          </p>
        </div>
        <div className="text-right">
          {job.customerConfirmed ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Customer Confirmed Completion
            </span>
          ) : (
            <span className="text-xs text-slate-500">Customer confirmation pending</span>
          )}
        </div>
      </div>

      {/* Customer & Address */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">Customer Contact</p>
          <p className="text-sm font-semibold text-slate-900">{job.customerName}</p>
          <a
            href={`tel:${job.customerPhone}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0891B2] hover:underline tabular-nums"
          >
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            {job.customerPhone}
          </a>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">Service Address</p>
          <p className="text-xs text-slate-700 leading-relaxed flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{job.serviceAddress}</span>
          </p>
        </div>
      </div>

      {job.customerConfirmationNote && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <strong>Customer Confirmation Note:</strong> {job.customerConfirmationNote}
        </div>
      )}

      {isTerminal && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
          This job is locked in terminal status ({formatEnumLabel(job.status)}). Contact an admin if a correction is needed.
        </div>
      )}

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {errMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Job Status</label>
          <select
            disabled={isTerminal}
            value={status}
            onChange={(e) => setStatus(e.target.value as TechnicianJobStatus)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          >
            {Object.values(TechnicianJobStatus).map((st) => (
              <option key={st} value={st}>
                {formatEnumLabel(st)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Field Work Notes
        </label>
        <textarea
          disabled={isTerminal}
          rows={3}
          value={workNotes}
          onChange={(e) => setWorkNotes(e.target.value)}
          placeholder="Document optical power readings (-18 dBm), cable route, camera angles, or blockers..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Installation & Network Configuration Details
        </label>
        <textarea
          disabled={isTerminal}
          rows={2}
          value={installationDetails}
          onChange={(e) => setInstallationDetails(e.target.value)}
          placeholder="ONT PON ID, Wi-Fi SSID/channel, NVR IP, HDD capacity formatted, handover summary..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
        />
      </div>

      {/* Materials Used */}
      <div className="space-y-3 border-t border-slate-200 pt-4">
        <h3 className="text-xs font-bold text-[#0B1D39] uppercase tracking-wide">
          Materials Used ({materials.length}/15)
        </h3>
        {materials.length > 0 && (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {materials.map((m, idx) => (
              <div
                key={`${m.name}-${idx}`}
                className="px-3 py-2 flex items-center justify-between text-xs"
              >
                <span className="font-medium text-slate-800">{m.name}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-slate-600 tabular-nums">
                    {m.quantity} {m.unit}
                  </span>
                  {!isTerminal && (
                    <button
                      type="button"
                      onClick={() => setMaterials((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${m.name}`}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {!isTerminal && (
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newMatName}
              onChange={(e) => setNewMatName(e.target.value)}
              placeholder="Material name (e.g. Cat6 Cable, BNC Connector)"
              className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              min={1}
              value={newMatQty}
              onChange={(e) => setNewMatQty(e.target.value)}
              className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
            />
            <input
              type="text"
              value={newMatUnit}
              onChange={(e) => setNewMatUnit(e.target.value)}
              placeholder="Unit (mtr, pcs)"
              className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={addMaterial}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        )}
      </div>

      {/* Device Serial Numbers */}
      <div className="space-y-3 border-t border-slate-200 pt-4">
        <h3 className="text-xs font-bold text-[#0B1D39] uppercase tracking-wide">
          Device Serial Numbers ({serials.length}/15)
        </h3>
        {serials.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {serials.map((sn, idx) => (
              <div
                key={`${sn}-${idx}`}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-mono text-slate-800"
              >
                <span>{sn}</span>
                {!isTerminal && (
                  <button
                    type="button"
                    onClick={() => setSerials((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Remove serial ${sn}`}
                    className="text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {!isTerminal && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newSerial}
              onChange={(e) => setNewSerial(e.target.value)}
              placeholder="ONT / Router / NVR / Camera Serial Number"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={addSerial}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Serial
            </button>
          </div>
        )}
      </div>

      {/* Before / After Photos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-slate-200 pt-4">
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#0B1D39]">Before Photos ({beforeUrls.length}/5)</p>
          <div className="grid grid-cols-3 gap-2">
            {beforeUrls.map((url, idx) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block aspect-square rounded-lg border border-slate-200 overflow-hidden bg-slate-100"
              >
                <img src={url} alt={`Before work ${idx + 1}`} className="w-full h-full object-cover" />
              </a>
            ))}
          </div>
          {!isTerminal && beforeUrls.length < 5 && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploadingBefore ? 'Uploading...' : 'Upload Before Photo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhotoUpload('before', e.target.files?.[0] || null)}
              />
            </label>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#0B1D39]">After Photos ({afterUrls.length}/5)</p>
          <div className="grid grid-cols-3 gap-2">
            {afterUrls.map((url, idx) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block aspect-square rounded-lg border border-slate-200 overflow-hidden bg-slate-100"
              >
                <img src={url} alt={`After work ${idx + 1}`} className="w-full h-full object-cover" />
              </a>
            ))}
          </div>
          {!isTerminal && afterUrls.length < 5 && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploadingAfter ? 'Uploading...' : 'Upload After Photo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhotoUpload('after', e.target.files?.[0] || null)}
              />
            </label>
          )}
        </div>
      </div>

      {!isTerminal && (
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0891B2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
          >
            {saving ? 'Saving Job...' : 'Save Job Progress'}
          </button>
        </div>
      )}
    </form>
  );
};

const TechTicketsPage: React.FC<{
  uid: string;
  techName: string;
  role: UserRole;
  tickets: Array<Ticket & { id: string }>;
  loading: boolean;
  onRefresh: () => Promise<void>;
}> = ({ uid, techName, role, tickets, loading, onRefresh }) => {
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState<Array<TicketMessage & { id: string }>>([]);
  const [reply, setReply] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [sending, setSending] = useState(false);

  const selected = tickets.find((t) => t.id === selectedId) || tickets[0] || null;

  useEffect(() => {
    if (!selected) {
      setMessages([]);
      return;
    }
    void fetchTicketMessagesForRole(selected.id, role, uid)
      .then((res) => setMessages(res as Array<TicketMessage & { id: string }>))
      .catch(() => setMessages([]));
  }, [selected, role, uid]);

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!selected || selected.status === TicketStatus.CLOSED) return;
    setUpdatingStatus(true);
    try {
      await adminUpdateDoc('tickets', selected.id, { status: newStatus }, uid);
      await onRefresh();
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    setSending(true);
    try {
      await sendTicketMessage({
        ticketId: selected.id,
        ticketOwnerId: selected.userId,
        assignedTechnicianId: selected.assignedTechnicianId || uid,
        senderId: uid,
        senderName: techName,
        senderRole: role === UserRole.ADMIN ? UserRole.ADMIN : UserRole.TECHNICIAN,
        message: reply.trim(),
      });
      setReply('');
      const updated = await fetchTicketMessagesForRole(selected.id, role, uid);
      setMessages(updated as Array<TicketMessage & { id: string }>);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Loading assigned tickets...
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        No support tickets are currently assigned to you.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-2">
        {tickets.map((t) => {
          const active = selected?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full text-left rounded-xl border p-4 ${
                active
                  ? 'bg-[#0B1D39] text-white border-[#0B1D39]'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className={`font-mono font-semibold ${active ? 'text-cyan-300' : 'text-[#0891B2]'}`}>
                  {t.ticketNumber}
                </span>
                <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                  {formatEnumLabel(t.status)}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold truncate">{t.subject}</p>
              <p className={`mt-0.5 text-xs truncate ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                {t.customerName || 'Customer'} • {formatEnumLabel(t.priority)}
              </p>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="font-mono text-xs font-semibold text-[#0891B2]">{selected.ticketNumber}</p>
              <h2 className="text-base font-bold text-[#0B1D39] mt-0.5">{selected.subject}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {selected.customerName} • {selected.customerPhone || 'No phone'} •{' '}
                {selected.addressText || 'No address'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusLabel status={selected.status} />
              {selected.status !== TicketStatus.CLOSED && (
                <select
                  disabled={updatingStatus}
                  value={selected.status}
                  onChange={(e) => void handleStatusChange(e.target.value as TicketStatus)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value={TicketStatus.ASSIGNED} disabled={role === UserRole.TECHNICIAN}>
                    Assigned
                  </option>
                  <option value={TicketStatus.IN_PROGRESS}>In Progress</option>
                  <option value={TicketStatus.WAITING_CUSTOMER}>Waiting Customer</option>
                  <option value={TicketStatus.RESOLVED}>Resolved</option>
                </select>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {selected.description}
          </p>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Ticket Updates
            </h3>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-500">No messages yet.</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3 text-xs border ${
                      m.senderId === uid
                        ? 'bg-cyan-50/70 border-cyan-200 ml-6'
                        : 'bg-slate-50 border-slate-200 mr-6'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800">
                        {m.senderName} ({formatEnumLabel(m.senderRole)})
                      </span>
                      <span>{formatDateTimeIST(m.createdAt)}</span>
                    </div>
                    <p className="text-slate-800 whitespace-pre-wrap">{m.message}</p>
                  </div>
                ))
              )}
            </div>

            {selected.status !== TicketStatus.CLOSED && (
              <form onSubmit={handleSendReply} className="flex gap-2 pt-2">
                <input
                  type="text"
                  required
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write technician diagnosis or resolution note..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
                >
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const TechAppointmentsPage: React.FC<{
  uid: string;
  appointments: Array<Appointment & { id: string }>;
  loading: boolean;
  onRefresh: () => Promise<void>;
}> = ({ uid, appointments, loading, onRefresh }) => {
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const handleUpdate = async (appt: Appointment & { id: string }, status: AppointmentStatus) => {
    if (appt.status === AppointmentStatus.CANCELLED) return;
    setUpdatingId(appt.id);
    try {
      await adminUpdateDoc('appointments', appt.id, { status }, uid);
      await onRefresh();
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Loading appointments...
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200">
        <h2 className="text-sm font-bold text-[#0B1D39]">Scheduled Customer Appointments</h2>
      </div>
      {appointments.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No field appointments assigned.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Date & Slot</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Customer & Address</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-mono whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{a.scheduledDate}</div>
                    <div className="text-slate-500">{a.timeSlot}</div>
                  </td>
                  <td className="px-4 py-3">{formatEnumLabel(a.relatedType)}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {a.customerName || 'Customer'} ({a.customerPhone || '—'})
                    </div>
                    <div className="text-slate-600">{a.addressText || '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusLabel status={a.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {a.status !== AppointmentStatus.CANCELLED && (
                      <select
                        disabled={updatingId === a.id}
                        value={a.status}
                        onChange={(e) => void handleUpdate(a, e.target.value as AppointmentStatus)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                      >
                        <option value={AppointmentStatus.SCHEDULED}>Scheduled</option>
                        <option value={AppointmentStatus.RESCHEDULED}>Rescheduled</option>
                        <option value={AppointmentStatus.COMPLETED}>Completed</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
