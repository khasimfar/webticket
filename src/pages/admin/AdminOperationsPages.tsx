import React, { useState } from 'react';
import { Calendar, CheckCircle2, ClipboardList, MessageSquare, Send, Wifi } from 'lucide-react';
import { StatusLabel } from '../../components/StatusLabel';
import {
  adminCreateDoc,
  adminUpdateDoc,
  createUserNotification,
  fetchTicketMessagesForRole,
  sendTicketMessage,
} from '../../services/firestoreService';
import { sendFast2SmsAlert } from '../../services/smsService';
import { renderSmsTemplate } from '../../utils/fast2sms';
import {
  AppointmentStatus,
  CctvRequest,
  CctvRequestStatus,
  ConnectionRequest,
  ConnectionRequestStatus,
  SubscriptionStatus,
  TechnicianJobStatus,
  TechnicianJobType,
  Ticket,
  TicketMessage,
  TicketStatus,
  UserRole,
} from '../../types/models';
import { generateUniqueCode } from '../../utils/billing';
import {
  addDaysISTString,
  formatDateTimeIST,
  formatEnumLabel,
  formatINR,
  todayISTString,
} from '../../utils/formatters';
import { useAdminData } from './adminContext';

export const AdminRequestsPage: React.FC = () => {
  const {
    actor,
    users,
    internetPlans,
    connectionRequests,
    cctvRequests,
    refreshAll,
    audit,
  } = useAdminData();

  const technicians = users.filter((u) => u.role === UserRole.TECHNICIAN && u.isActive);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [quoteInputs, setQuoteInputs] = useState<Record<string, string>>({});
  const [techAssignMap, setTechAssignMap] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState('');

  const handleUpdateConnection = async (
    req: ConnectionRequest & { id: string },
    newStatus: ConnectionRequestStatus
  ) => {
    setBusyId(req.id);
    setBanner('');
    try {
      const assignedTechId = techAssignMap[req.id] ?? req.assignedTechnicianId ?? '';
      await adminUpdateDoc(
        'connectionRequests',
        req.id,
        {
          status: newStatus,
          assignedTechnicianId: assignedTechId,
        },
        actor.uid
      );
      await audit(
        'UPDATE_CONNECTION_REQUEST',
        'connectionRequests',
        req.id,
        `Status set to ${newStatus} for ${req.customerName}`
      );
      await createUserNotification(
        {
          userId: req.userId,
          title: 'Fiber Connection Request Updated',
          body: `Your request for ${req.planName} is now ${formatEnumLabel(newStatus)}.`,
          category: 'connection',
          linkPath: '/customer/internet',
          isRead: false,
        },
        actor.uid
      );
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveAndActivate = async (req: ConnectionRequest & { id: string }) => {
    setBusyId(req.id);
    setBanner('');
    try {
      const plan = internetPlans.find((p) => p.id === req.planId);
      const connectionCode = generateUniqueCode('FIB');
      const subId = `sub_${Date.now()}`;

      await adminCreateDoc(
        'subscriptions',
        subId,
        {
          userId: req.userId,
          planId: req.planId,
          planName: req.planName,
          serviceAreaId: req.serviceAreaId || '',
          connectionCode,
          status: SubscriptionStatus.ACTIVE,
          activationDate: todayISTString(),
          renewalDate: addDaysISTString(30),
          monthlyFeeInr: plan?.monthlyPriceInr || 699,
        },
        actor.uid
      );

      await adminUpdateDoc(
        'connectionRequests',
        req.id,
        { status: ConnectionRequestStatus.ACTIVATED },
        actor.uid
      );

      await createUserNotification(
        {
          userId: req.userId,
          title: 'Fiber Connection Activated',
          body: `Connection ${connectionCode} (${req.planName}) is now active.`,
          category: 'connection',
          linkPath: '/customer/internet',
          isRead: false,
        },
        actor.uid
      );

      await audit(
        'ACTIVATE_CONNECTION',
        'subscriptions',
        subId,
        `Activated connection ${connectionCode} for ${req.customerName}`
      );

      setBanner(`Activated subscription ${connectionCode} for ${req.customerName}.`);
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateCctv = async (
    req: CctvRequest & { id: string },
    newStatus: CctvRequestStatus
  ) => {
    setBusyId(req.id);
    setBanner('');
    try {
      const techId = techAssignMap[req.id] ?? req.assignedTechnicianId ?? '';
      const quoteVal = quoteInputs[req.id]
        ? Number(quoteInputs[req.id])
        : req.quotedAmountInr ?? 0;

      await adminUpdateDoc(
        'cctvRequests',
        req.id,
        {
          status: newStatus,
          assignedTechnicianId: techId,
          quotedAmountInr: quoteVal,
        },
        actor.uid
      );

      await createUserNotification(
        {
          userId: req.userId,
          title: 'CCTV Service Request Updated',
          body: `Your ${formatEnumLabel(req.requestType)} request is now ${formatEnumLabel(newStatus)}${
            quoteVal > 0 ? ` (Quote: ${formatINR(quoteVal)})` : ''
          }.`,
          category: 'connection',
          linkPath: '/customer/cctv',
          isRead: false,
        },
        actor.uid
      );

      await audit(
        'UPDATE_CCTV_REQUEST',
        'cctvRequests',
        req.id,
        `CCTV status=${newStatus}, quote=${quoteVal}`
      );
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {banner}
        </div>
      )}

      {/* Fiber Connection Requests */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0B1D39] flex items-center gap-2">
            <Wifi className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
            Internet Connection Requests ({connectionRequests.length})
          </h2>
        </div>
        {connectionRequests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No customer fiber connection requests found.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {connectionRequests.map((req) => (
              <div key={req.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-[#0B1D39]">{req.customerName}</span>
                    <StatusLabel status={req.status} />
                  </div>
                  <p className="text-xs text-slate-700 font-medium">
                    Plan: {req.planName} • Phone: {req.phone} • Pincode: {req.pincode}
                  </p>
                  <p className="text-xs text-slate-500">{req.addressText}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={techAssignMap[req.id] ?? req.assignedTechnicianId ?? ''}
                    onChange={(e) =>
                      setTechAssignMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Assign Technician...</option>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.uid}>
                        {t.displayName}
                      </option>
                    ))}
                  </select>

                  <select
                    disabled={busyId === req.id}
                    value={req.status}
                    onChange={(e) =>
                      void handleUpdateConnection(req, e.target.value as ConnectionRequestStatus)
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {Object.values(ConnectionRequestStatus).map((st) => (
                      <option key={st} value={st}>
                        {formatEnumLabel(st)}
                      </option>
                    ))}
                  </select>

                  {req.status !== ConnectionRequestStatus.ACTIVATED && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => void handleApproveAndActivate(req)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0891B2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve &amp; Activate
                    </button>
                  )}

                  {req.phone && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={async () => {
                        setBusyId(req.id);
                        setBanner('');
                        try {
                          await sendFast2SmsAlert({
                            numbers: [req.phone],
                            message: renderSmsTemplate('connection_activated', {
                              code: req.id.slice(0, 10).toUpperCase(),
                              plan: req.planName,
                            }),
                          });
                          setBanner(`SMS alert sent via Fast2SMS to ${req.phone}.`);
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

      {/* CCTV Survey & Service Requests */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-[#0B1D39]">
            CCTV Survey, Installation &amp; AMC Requests ({cctvRequests.length})
          </h2>
        </div>
        {cctvRequests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No CCTV requests submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {cctvRequests.map((req) => (
              <div key={req.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-[#0B1D39]">{req.customerName}</span>
                    <StatusLabel status={req.status} />
                  </div>
                  <p className="text-xs text-slate-700 font-medium">
                    {formatEnumLabel(req.requestType)} ({formatEnumLabel(req.propertyType)}) •{' '}
                    {req.cameraCountEstimate || 0} cameras • {req.phone}
                  </p>
                  <p className="text-xs text-slate-500">
                    {req.addressText} ({req.pincode})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    placeholder="Quote ₹"
                    value={quoteInputs[req.id] ?? (req.quotedAmountInr ? String(req.quotedAmountInr) : '')}
                    onChange={(e) =>
                      setQuoteInputs((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  <select
                    value={techAssignMap[req.id] ?? req.assignedTechnicianId ?? ''}
                    onChange={(e) =>
                      setTechAssignMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Technician...</option>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.uid}>
                        {t.displayName}
                      </option>
                    ))}
                  </select>
                  <select
                    disabled={busyId === req.id}
                    value={req.status}
                    onChange={(e) =>
                      void handleUpdateCctv(req, e.target.value as CctvRequestStatus)
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {Object.values(CctvRequestStatus).map((st) => (
                      <option key={st} value={st}>
                        {formatEnumLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const AdminTicketsJobsPage: React.FC = () => {
  const {
    actor,
    users,
    tickets,
    technicianJobs,
    appointments,
    refreshAll,
    audit,
  } = useAdminData();

  const technicians = users.filter((u) => u.role === UserRole.TECHNICIAN && u.isActive);
  const customers = users.filter((u) => u.role === UserRole.CUSTOMER);

  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [messages, setMessages] = useState<Array<TicketMessage & { id: string }>>([]);
  const [reply, setReply] = useState('');

  // Create Technician Job Form
  const [jobCustomerId, setJobCustomerId] = useState(customers[0]?.uid || '');
  const [jobTechId, setJobTechId] = useState(technicians[0]?.uid || '');
  const [jobType, setJobType] = useState<TechnicianJobType>(TechnicianJobType.INTERNET_INSTALL);
  const [jobAddress, setJobAddress] = useState('');
  const [jobPhone, setJobPhone] = useState('');
  const [creatingJob, setCreatingJob] = useState(false);

  // Create Appointment Form
  const [apptCustomerId, setApptCustomerId] = useState(customers[0]?.uid || '');
  const [apptTechId, setApptTechId] = useState(technicians[0]?.uid || '');
  const [apptType, setApptType] = useState<'connection' | 'cctv' | 'ticket'>('cctv');
  const [apptDate, setApptDate] = useState(todayISTString());
  const [apptSlot, setApptSlot] = useState('10:00 AM – 12:00 PM');
  const [creatingAppt, setCreatingAppt] = useState(false);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) || tickets[0] || null;

  const openTicketMessages = async (t: Ticket & { id: string }) => {
    setSelectedTicketId(t.id);
    const msgs = await fetchTicketMessagesForRole(t.id, UserRole.ADMIN, actor.uid);
    setMessages(msgs as Array<TicketMessage & { id: string }>);
  };

  const handleAssignTicket = async (t: Ticket & { id: string }, techUid: string, status: TicketStatus) => {
    await adminUpdateDoc(
      'tickets',
      t.id,
      {
        assignedTechnicianId: techUid,
        status: techUid && status === TicketStatus.OPEN ? TicketStatus.ASSIGNED : status,
      },
      actor.uid
    );
    await audit('ASSIGN_TICKET', 'tickets', t.id, `Updated ticket ${t.ticketNumber}`);
    await refreshAll();
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !reply.trim()) return;
    await sendTicketMessage({
      ticketId: selectedTicket.id,
      ticketOwnerId: selectedTicket.userId,
      assignedTechnicianId: selectedTicket.assignedTechnicianId || '',
      senderId: actor.uid,
      senderName: 'Anam Support Desk',
      senderRole: UserRole.ADMIN,
      message: reply.trim(),
    });
    setReply('');
    await openTicketMessages(selectedTicket);
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const customer = users.find((u) => u.uid === jobCustomerId);
    const tech = users.find((u) => u.uid === jobTechId);
    if (!customer || !tech) return;
    setCreatingJob(true);
    try {
      const jobNumber = generateUniqueCode('JOB');
      const id = `job_${Date.now()}`;
      await adminCreateDoc(
        'technicianJobs',
        id,
        {
          jobNumber,
          technicianId: tech.uid,
          technicianName: tech.displayName,
          customerId: customer.uid,
          customerName: customer.displayName,
          customerPhone: jobPhone.trim() || customer.phone || '9800000000',
          serviceAddress: jobAddress.trim(),
          jobType,
          status: TechnicianJobStatus.ASSIGNED,
          customerConfirmed: false,
        },
        actor.uid
      );
      await createUserNotification(
        {
          userId: tech.uid,
          title: `New Job Assigned: ${jobNumber}`,
          body: `${formatEnumLabel(jobType)} for ${customer.displayName}`,
          category: 'job',
          linkPath: '/technician/jobs',
          isRead: false,
        },
        actor.uid
      );
      await audit('CREATE_TECH_JOB', 'technicianJobs', id, `Assigned ${jobNumber} to ${tech.displayName}`);
      setJobAddress('');
      await refreshAll();
    } finally {
      setCreatingJob(false);
    }
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    const customer = users.find((u) => u.uid === apptCustomerId);
    const tech = users.find((u) => u.uid === apptTechId);
    if (!customer) return;
    setCreatingAppt(true);
    try {
      const id = `appt_${Date.now()}`;
      await adminCreateDoc(
        'appointments',
        id,
        {
          userId: customer.uid,
          customerName: customer.displayName,
          customerPhone: customer.phone || '',
          relatedType: apptType,
          relatedId: id,
          technicianId: tech?.uid || '',
          technicianName: tech?.displayName || '',
          scheduledDate: apptDate.trim(),
          timeSlot: apptSlot.trim(),
          status: AppointmentStatus.SCHEDULED,
        },
        actor.uid
      );
      await audit('CREATE_APPOINTMENT', 'appointments', id, `Scheduled ${apptDate} for ${customer.displayName}`);
      await refreshAll();
    } finally {
      setCreatingAppt(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Tickets Management */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-[#0B1D39] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
              All Support Tickets ({tickets.length})
            </h2>
          </div>
          {tickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No support tickets yet.</div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
              {tickets.map((t) => (
                <div key={t.id} className="p-4 space-y-2.5 hover:bg-slate-50">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void openTicketMessages(t)}
                      className="text-left"
                    >
                      <span className="font-mono text-xs font-semibold text-[#0891B2]">
                        {t.ticketNumber}
                      </span>
                      <p className="text-sm font-semibold text-slate-900">{t.subject}</p>
                      <p className="text-xs text-slate-500">
                        {t.customerName || 'Customer'} • {formatEnumLabel(t.priority)}
                      </p>
                    </button>
                    <StatusLabel status={t.status} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <select
                      value={t.assignedTechnicianId || ''}
                      onChange={(e) => void handleAssignTicket(t, e.target.value, t.status)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {technicians.map((tech) => (
                        <option key={tech.uid} value={tech.uid}>
                          {tech.displayName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={t.status}
                      onChange={(e) =>
                        void handleAssignTicket(t, t.assignedTechnicianId || '', e.target.value as TicketStatus)
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      {Object.values(TicketStatus).map((st) => (
                        <option key={st} value={st}>
                          {formatEnumLabel(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {selectedTicket ? (
            <>
              <div className="border-b border-slate-200 pb-3">
                <p className="font-mono text-xs font-semibold text-[#0891B2]">
                  {selectedTicket.ticketNumber}
                </p>
                <h3 className="text-sm font-bold text-[#0B1D39] mt-0.5">{selectedTicket.subject}</h3>
                <p className="text-xs text-slate-600 mt-1">{selectedTicket.description}</p>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500">Select a ticket or send an update below.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span className="font-semibold text-slate-800">{m.senderName}</span>
                        <span>{formatDateTimeIST(m.createdAt)}</span>
                      </div>
                      <p className="text-slate-800">{m.message}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendAdminReply} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Reply as Anam Support Admin..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490]"
                >
                  Reply
                </button>
              </form>
            </>
          ) : (
            <p className="text-xs text-slate-500">Select a ticket to inspect conversation.</p>
          )}
        </div>
      </section>

      {/* Technician Jobs & Appointments Dispatch */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateJob}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0B1D39] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
            Dispatch Technician Work Order
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Customer</label>
            <select
              required
              value={jobCustomerId}
              onChange={(e) => setJobCustomerId(e.target.value)}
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Technician</label>
              <select
                required
                value={jobTechId}
                onChange={(e) => setJobTechId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Select tech...</option>
                {technicians.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Type</label>
              <select
                value={jobType}
                onChange={(e) => setJobType(e.target.value as TechnicianJobType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                {Object.values(TechnicianJobType).map((jt) => (
                  <option key={jt} value={jt}>
                    {formatEnumLabel(jt)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Phone</label>
            <input
              type="text"
              required
              value={jobPhone}
              onChange={(e) => setJobPhone(e.target.value)}
              placeholder="+91 98450 00000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Service Address</label>
            <input
              type="text"
              required
              value={jobAddress}
              onChange={(e) => setJobAddress(e.target.value)}
              placeholder="Flat / Street / Locality / Pincode"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={creatingJob || !jobCustomerId || !jobTechId}
            className="w-full rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-50"
          >
            {creatingJob ? 'Dispatching...' : 'Create & Assign Field Job'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-[#0B1D39]">
              Field Work Orders ({technicianJobs.length})
            </h3>
          </div>
          {technicianJobs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No technician jobs created yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-96 overflow-y-auto">
              {technicianJobs.map((j) => (
                <div key={j.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-[#0B1D39]">{j.jobNumber}</span>
                    <p className="font-semibold text-slate-900">
                      {j.customerName} — {formatEnumLabel(j.jobType)}
                    </p>
                    <p className="text-slate-500">Tech: {j.technicianName || j.technicianId}</p>
                  </div>
                  <div className="text-right">
                    <StatusLabel status={j.status} />
                    <p className="text-[11px] text-slate-500 mt-1">
                      {j.customerConfirmed ? 'Customer Confirmed' : 'Awaiting Confirmation'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Appointments */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateAppointment}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-[#0B1D39] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0891B2]" aria-hidden="true" />
            Schedule Appointment
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer</label>
              <select
                required
                value={apptCustomerId}
                onChange={(e) => setApptCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Select...</option>
                {customers.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Technician</label>
              <select
                value={apptTechId}
                onChange={(e) => setApptTechId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Unassigned</option>
                {technicians.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={apptType}
                onChange={(e) => setApptType(e.target.value as 'connection' | 'cctv' | 'ticket')}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="connection">Connection</option>
                <option value="cctv">CCTV</option>
                <option value="ticket">Ticket</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="text"
                required
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
                placeholder="DD/MM/YYYY"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Slot</label>
              <input
                type="text"
                required
                value={apptSlot}
                onChange={(e) => setApptSlot(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingAppt || !apptCustomerId}
            className="w-full rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132C54] disabled:opacity-50"
          >
            {creatingAppt ? 'Scheduling...' : 'Book Appointment'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-[#0B1D39]">
              Appointments ({appointments.length})
            </h3>
          </div>
          {appointments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No appointments booked.</div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-72 overflow-y-auto">
              {appointments.map((a) => (
                <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {a.customerName || 'Customer'} ({formatEnumLabel(a.relatedType)})
                    </p>
                    <p className="text-slate-500 font-mono">
                      {a.scheduledDate} • {a.timeSlot} • {a.technicianName || 'Unassigned'}
                    </p>
                  </div>
                  <StatusLabel status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
