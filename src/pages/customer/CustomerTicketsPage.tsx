import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Paperclip,
  Send,
  Ticket as TicketIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createTicket,
  fetchCustomerTickets,
  fetchTicketMessagesForRole,
  fetchUserAddresses,
  sendTicketMessage,
  uploadFileToStorage,
} from '../../services/firestoreService';
import {
  Address,
  Ticket,
  TicketCategory,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '../../types/models';
import { generateUniqueCode } from '../../utils/billing';
import { formatDateTimeIST, formatEnumLabel } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

const TICKET_STEPS: TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.ASSIGNED,
  TicketStatus.IN_PROGRESS,
  TicketStatus.RESOLVED,
  TicketStatus.CLOSED,
];

export const CustomerTicketsPage: React.FC = () => {
  const { firebaseUser, userAccount } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  // New Ticket Form
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<TicketCategory>(TicketCategory.INTERNET_DOWN);
  const [priority, setPriority] = useState<TicketPriority>(TicketPriority.MEDIUM);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [addressText, setAddressText] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Reply box
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadData = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [tks, addrs] = await Promise.all([
        fetchCustomerTickets(firebaseUser.uid),
        fetchUserAddresses(firebaseUser.uid),
      ]);
      setTickets(tks);
      setAddresses(addrs);
      if (!addressText && addrs[0]) {
        setAddressText(`${addrs[0].line1}, ${addrs[0].city} - ${addrs[0].pincode}`);
      }
      if (tks.length > 0 && !selectedTicket) {
        setSelectedTicket(tks[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [firebaseUser?.uid]);

  useEffect(() => {
    if (!selectedTicket?.id || !firebaseUser) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    fetchTicketMessagesForRole(selectedTicket.id, UserRole.CUSTOMER, firebaseUser.uid)
      .then(setMessages)
      .finally(() => setLoadingMsgs(false));
  }, [selectedTicket?.id, firebaseUser?.uid]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError('');
    if (subject.trim().length < 4 || description.trim().length < 8) {
      setError('Please provide a clear subject and issue description.');
      return;
    }
    setSubmitting(true);
    try {
      const ticketNumber = generateUniqueCode('TKT');
      const attachmentUrls: string[] = [];
      if (attachmentFile) {
        const url = await uploadFileToStorage(
          `tickets/${firebaseUser.uid}/${ticketNumber}`,
          attachmentFile
        );
        attachmentUrls.push(url);
      }

      await createTicket({
        ticketNumber,
        userId: firebaseUser.uid,
        customerName: userAccount?.displayName || firebaseUser.email || 'Customer',
        customerPhone: userAccount?.phone || '',
        category,
        priority,
        subject: subject.trim(),
        description: description.trim(),
        addressText: addressText.trim(),
        attachmentUrls,
        status: TicketStatus.OPEN,
        assignedTechnicianId: '',
      });
      setSubject('');
      setDescription('');
      setAttachmentFile(null);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedTicket?.id || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await sendTicketMessage({
        ticketId: selectedTicket.id,
        ticketOwnerId: firebaseUser.uid,
        assignedTechnicianId: selectedTicket.assignedTechnicianId || '',
        senderId: firebaseUser.uid,
        senderName: userAccount?.displayName || 'Customer',
        senderRole: UserRole.CUSTOMER,
        message: replyText.trim(),
      });
      setReplyText('');
      const refreshed = await fetchTicketMessagesForRole(
        selectedTicket.id,
        UserRole.CUSTOMER,
        firebaseUser.uid
      );
      setMessages(refreshed);
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0B1D39]">Support Tickets &amp; Troubleshooting</h2>
          <p className="text-xs text-slate-600">
            Report broadband outages, slow speeds, CCTV signal loss, or hardware warranty queries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] whitespace-nowrap shrink-0"
        >
          {showForm ? 'Cancel New Ticket' : 'Report a Problem'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreateTicket}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h3 className="text-base font-bold text-[#0B1D39]">Create Support Ticket</h3>
          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tkt-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                id="tkt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={TicketCategory.INTERNET_DOWN}>Internet Down / Red LOS Light</option>
                <option value={TicketCategory.SLOW_SPEED}>Slow Speed / Packet Loss</option>
                <option value={TicketCategory.CCTV_NO_SIGNAL}>CCTV Camera No Signal</option>
                <option value={TicketCategory.CCTV_RECORDING}>DVR/NVR Recording Issue</option>
                <option value={TicketCategory.BILLING}>Billing / Invoice Query</option>
                <option value={TicketCategory.HARDWARE_WARRANTY}>Hardware Warranty</option>
                <option value={TicketCategory.OTHER}>Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="tkt-prio" className="block text-xs font-semibold text-slate-700 mb-1">
                Priority
              </label>
              <select
                id="tkt-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={TicketPriority.LOW}>Low</option>
                <option value={TicketPriority.MEDIUM}>Medium</option>
                <option value={TicketPriority.HIGH}>High</option>
                <option value={TicketPriority.CRITICAL}>Critical (Business Outage)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tkt-sub" className="block text-xs font-semibold text-slate-700 mb-1">
              Subject
            </label>
            <input
              id="tkt-sub"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Fiber router blinking red LOS since morning"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tkt-addr" className="block text-xs font-semibold text-slate-700 mb-1">
              Service Address
            </label>
            <input
              id="tkt-addr"
              type="text"
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
              placeholder={addresses[0] ? `${addresses[0].line1}, ${addresses[0].pincode}` : 'Flat / Building / Area'}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tkt-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              id="tkt-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe symptoms, router/DVR indicator lights, or error codes."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tkt-file" className="block text-xs font-semibold text-slate-700 mb-1">
              Attach Photo (Optional, max 5 MB JPG/PNG)
            </label>
            <input
              id="tkt-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
              className="text-xs text-slate-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0B1D39] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#142F59] disabled:opacity-60"
          >
            {submitting ? 'Submitting Ticket...' : 'Submit Ticket'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <TicketIcon className="h-8 w-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="mt-2 text-sm font-bold text-[#0B1D39]">No support tickets yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Report a Problem&rdquo; above if you need fiber or CCTV support.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ticket List */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTicket(t)}
                className={`w-full text-left p-4 transition-colors ${
                  selectedTicket?.id === t.id ? 'bg-cyan-50/50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#0891B2]">{t.ticketNumber}</span>
                  <StatusLabel status={t.status} />
                </div>
                <p className="mt-1.5 text-sm font-bold text-[#0B1D39] line-clamp-1">{t.subject}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatEnumLabel(t.category)} · Priority: {formatEnumLabel(t.priority)} ·{' '}
                  {formatDateTimeIST(t.createdAt)}
                </p>
              </button>
            ))}
          </div>

          {/* Ticket Detail & Conversation */}
          {selectedTicket && (
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-mono text-[#0891B2]">{selectedTicket.ticketNumber}</p>
                  <h3 className="text-lg font-bold text-[#0B1D39] mt-0.5">{selectedTicket.subject}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatEnumLabel(selectedTicket.category)} · Priority {formatEnumLabel(selectedTicket.priority)}
                  </p>
                </div>
                <StatusLabel status={selectedTicket.status} />
              </div>

              {/* Status Timeline */}
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {TICKET_STEPS.map((step, idx) => {
                  const currentIdx = TICKET_STEPS.indexOf(selectedTicket.status);
                  const reached = idx <= currentIdx || selectedTicket.status === TicketStatus.WAITING_CUSTOMER && idx <= 2;
                  return (
                    <div key={step} className="space-y-1">
                      <div className={`h-1.5 rounded-full ${reached ? 'bg-[#0891B2]' : 'bg-slate-200'}`} />
                      <span className={`block text-[10px] font-medium ${reached ? 'text-[#0B1D39]' : 'text-slate-400'}`}>
                        {formatEnumLabel(step)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 space-y-2">
                <p>{selectedTicket.description}</p>
                {selectedTicket.addressText && (
                  <p className="text-xs text-slate-500">Address: {selectedTicket.addressText}</p>
                )}
                {selectedTicket.attachmentUrls && selectedTicket.attachmentUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedTicket.attachmentUrls.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0891B2] underline"
                      >
                        <Paperclip className="h-3.5 w-3.5" /> Attachment {idx + 1}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Conversation Thread */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700">Conversation Thread</h4>
                {loadingMsgs ? (
                  <p className="text-xs text-slate-500">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-slate-500">No replies yet. Add a note below for our support team.</p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-3 text-xs border ${
                          m.senderRole === UserRole.CUSTOMER
                            ? 'bg-cyan-50/50 border-cyan-200 ml-6'
                            : 'bg-slate-50 border-slate-200 mr-6'
                        }`}
                      >
                        <div className="flex justify-between gap-2 font-semibold text-slate-800">
                          <span>
                            {m.senderName} ({formatEnumLabel(m.senderRole)})
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatDateTimeIST(m.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">{m.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedTicket.status !== TicketStatus.CLOSED && (
                  <form onSubmit={handleSendReply} className="flex gap-2 pt-2">
                    <label htmlFor="ticket-reply" className="sr-only">
                      Reply message
                    </label>
                    <input
                      id="ticket-reply"
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply or update..."
                      className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0891B2] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142F59] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" /> Send
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
