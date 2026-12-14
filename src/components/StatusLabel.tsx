import React from 'react';
import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatEnumLabel } from '../utils/formatters';

const POSITIVE = new Set([
  'active',
  'available',
  'paid',
  'verified',
  'completed',
  'resolved',
  'delivered',
  'activated',
  'approved',
  'claimed',
]);

const WARNING = new Set([
  'pending',
  'pending_activation',
  'verification_pending',
  'partially_paid',
  'submitted',
  'limited',
  'feasibility_check',
  'survey_scheduled',
  'quoted',
  'scheduled',
  'rescheduled',
  'assigned',
  'accepted',
  'on_the_way',
  'work_started',
  'waiting_for_material',
  'waiting_customer',
  'in_progress',
  'placed',
  'confirmed',
  'packed',
  'dispatched',
  'ready_for_pickup',
  'open',
]);

const NEGATIVE = new Set([
  'cancelled',
  'rejected',
  'suspended',
  'failed',
  'discontinued',
  'void',
  'revoked',
  'critical',
  'high',
]);

export const StatusLabel: React.FC<{ status: string }> = ({ status }) => {
  const normalized = status.toLowerCase();
  const label = formatEnumLabel(status);

  if (POSITIVE.has(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (NEGATIVE.has(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (WARNING.has(normalized)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
