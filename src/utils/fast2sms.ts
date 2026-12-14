/**
 * Fast2SMS Gateway Helper & Validation Utilities (India)
 * Supports Quick SMS ("q") and TRAI DLT Template ("dlt") routes.
 */

export type Fast2SmsRoute = 'q' | 'dlt';

export interface Fast2SmsSendInput {
  route: Fast2SmsRoute;
  numbers: string[];
  message: string;
  senderId?: string;
  entityId?: string;
  templateId?: string;
  variablesValues?: string;
}

export interface Fast2SmsBulkPayload {
  route: Fast2SmsRoute;
  numbers: string;
  message: string;
  language?: 'english';
  sender_id?: string;
  entity_id?: string;
  variables_values?: string;
}

export type SmsTemplateKey =
  | 'custom'
  | 'connection_activated'
  | 'technician_dispatched'
  | 'payment_verified'
  | 'order_dispatched';

export const SMS_TEMPLATES: Record<
  SmsTemplateKey,
  { label: string; body: string }
> = {
  custom: {
    label: 'Custom Alert',
    body: 'Hello from Anam Networks: ',
  },
  connection_activated: {
    label: 'Fiber Connection Activated',
    body: 'Anam Networks: Your FTTH fiber connection {{code}} ({{plan}}) is now active. Manage billing and tickets at www.anamnetworks.com.',
  },
  technician_dispatched: {
    label: 'Technician Dispatched',
    body: 'Anam Networks: Field engineer {{tech}} has been assigned to your request {{code}}. Support: +91 98204 11220.',
  },
  payment_verified: {
    label: 'Payment Verified (INR)',
    body: 'Anam Networks: Thank you! Your payment {{code}} of {{amount}} has been verified. Invoice updated in your Customer Portal.',
  },
  order_dispatched: {
    label: 'Hardware Order Update',
    body: 'Anam Networks: Your hardware order {{code}} is {{status}}. Track updates in your Customer Portal.',
  },
};

/**
 * Normalizes any Indian mobile number format (+91, 91, leading 0, spaces/dashes)
 * into a strict 10-digit string starting with 6-9. Returns null if invalid.
 */
export function normalizeIndianMobile10(input: string): string | null {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/[\s\-()+]/g, '');
  let ten = digits;
  if (digits.startsWith('91') && digits.length === 12) {
    ten = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    ten = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}

/**
 * Parses comma-separated or whitespace-separated mobile numbers and returns
 * valid unique 10-digit numbers plus any invalid entries.
 */
export function parseIndianPhoneList(raw: string): {
  valid: string[];
  invalid: string[];
} {
  const parts = raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const validSet = new Set<string>();
  const invalid: string[] = [];

  for (const part of parts) {
    const normalized = normalizeIndianMobile10(part);
    if (normalized) {
      validSet.add(normalized);
    } else {
      invalid.push(part);
    }
  }

  return {
    valid: Array.from(validSet),
    invalid,
  };
}

export function renderSmsTemplate(
  key: SmsTemplateKey,
  vars: Record<string, string>
): string {
  let msg = SMS_TEMPLATES[key].body;
  for (const [k, v] of Object.entries(vars)) {
    msg = msg.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
  }
  return msg;
}

/**
 * Validates input and builds the Fast2SMS Bulk V2 JSON payload.
 */
export function buildFast2SmsPayload(input: Fast2SmsSendInput): Fast2SmsBulkPayload {
  const normalizedNumbers = Array.from(
    new Set(
      input.numbers
        .map(normalizeIndianMobile10)
        .filter((n): n is string => Boolean(n))
    )
  );

  if (normalizedNumbers.length === 0) {
    throw new Error('At least one valid 10-digit Indian mobile number is required.');
  }
  if (normalizedNumbers.length > 20) {
    throw new Error('Maximum 20 recipient numbers allowed per request.');
  }

  const cleanMessage = input.message.trim();
  if (input.route === 'q') {
    if (cleanMessage.length < 3 || cleanMessage.length > 480) {
      throw new Error('SMS message must be between 3 and 480 characters.');
    }
    return {
      route: 'q',
      language: 'english',
      message: cleanMessage,
      numbers: normalizedNumbers.join(','),
    };
  }

  const templateId = (input.templateId || '').trim();
  const senderId = (input.senderId || '').trim();
  if (!senderId || !/^[A-Za-z0-9]{3,6}$/.test(senderId)) {
    throw new Error('A valid 3-6 character DLT Sender ID is required for the DLT route.');
  }
  if (!templateId) {
    throw new Error('DLT Template ID (message code) is required for the DLT route.');
  }

  const payload: Fast2SmsBulkPayload = {
    route: 'dlt',
    sender_id: senderId.toUpperCase(),
    message: templateId,
    numbers: normalizedNumbers.join(','),
  };

  if (input.entityId?.trim()) {
    payload.entity_id = input.entityId.trim();
  }
  if (input.variablesValues?.trim()) {
    payload.variables_values = input.variablesValues.trim();
  }
  return payload;
}
