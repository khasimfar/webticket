import { auth } from '../firebase';
import { Fast2SmsRoute } from '../utils/fast2sms';

export interface SmsGatewayStatus {
  provider: 'fast2sms';
  configured: boolean;
  dltConfigured: boolean;
  senderIdConfigured: boolean;
  status: string;
}

export interface SendSmsRequest {
  numbers: string[];
  message: string;
  route?: Fast2SmsRoute;
  templateId?: string;
  variablesValues?: string;
}

export interface SendSmsResult {
  ok: boolean;
  requestId?: string;
  recipientCount?: number;
  message: string;
  status?: string;
  error?: string;
}

export async function fetchSmsGatewayStatus(): Promise<SmsGatewayStatus> {
  const resp = await fetch('/api/sms/config');
  if (!resp.ok) {
    return {
      provider: 'fast2sms',
      configured: false,
      dltConfigured: false,
      senderIdConfigured: false,
      status: 'Configuration required',
    };
  }
  return (await resp.json()) as SmsGatewayStatus;
}

export async function sendFast2SmsAlert(payload: SendSmsRequest): Promise<SendSmsResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required before sending SMS alerts.');
  }
  const token = await user.getIdToken();
  const resp = await fetch('/api/sms/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await resp.json()) as SendSmsResult & { error?: string };
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || data.message || 'Could not dispatch SMS via Fast2SMS.');
  }
  return data;
}
