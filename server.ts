import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { buildFast2SmsPayload, Fast2SmsRoute } from './src/utils/fast2sms';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load projectId & firestoreDatabaseId for Firebase Admin ID token & role verification
let projectId = process.env.GOOGLE_CLOUD_PROJECT || '';
let firestoreDatabaseId = '(default)';
try {
  const rawCfg = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
  const parsed = JSON.parse(rawCfg) as { projectId?: string; firestoreDatabaseId?: string };
  if (parsed.projectId) {
    projectId = parsed.projectId;
  }
  if (parsed.firestoreDatabaseId) {
    firestoreDatabaseId = parsed.firestoreDatabaseId;
  }
} catch {
  // Optional fallback if config file is missing
}

if (!getApps().length && projectId) {
  initializeApp({ projectId });
}

interface PublicEnquiryRecord {
  referenceId: string;
  type: string;
  name: string;
  phone: string;
  email: string;
  pincode: string;
  summary: string;
  createdAtIso: string;
}

const recentPublicEnquiries: PublicEnquiryRecord[] = [];

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidIndianPhoneServer(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '').replace(/^(\+91|91|0)/, '');
  return /^[6-9]\d{9}$/.test(cleaned);
}

function isValidPincodeServer(pin: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pin.trim());
}

async function createServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT || 3000);

  app.set('trust proxy', 1);
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (isProd && req.hostname === 'anamnetworks.com') {
      res.redirect(301, 'https://www.anamnetworks.com/');
      return;
    }
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'Anam Networks Service Portal',
      canonicalDomain: 'https://www.anamnetworks.com',
      appUrl: process.env.APP_URL || 'https://www.anamnetworks.com',
      timezone: 'Asia/Kolkata',
      firebaseProjectId: projectId || null,
    });
  });

  app.get('/api/payments/gateway-config', (_req: Request, res: Response) => {
    const hasKeyId = Boolean(process.env.RAZORPAY_KEY_ID);
    const hasKeySecret = Boolean(process.env.RAZORPAY_KEY_SECRET);
    const configured = hasKeyId && hasKeySecret;
    res.json({
      provider: 'razorpay',
      configured,
      status: configured ? 'configured' : 'Configuration required',
      manualUpiSupported: true,
    });
  });

  app.get('/api/sms/config', (_req: Request, res: Response) => {
    const configured = Boolean(process.env.FAST2SMS_API_KEY?.trim());
    const senderIdConfigured = Boolean(process.env.FAST2SMS_SENDER_ID?.trim());
    const entityIdConfigured = Boolean(process.env.FAST2SMS_ENTITY_ID?.trim());
    res.json({
      provider: 'fast2sms',
      configured,
      senderIdConfigured,
      dltConfigured: configured && senderIdConfigured && entityIdConfigured,
      status: configured ? 'configured' : 'Configuration required',
    });
  });

  app.post('/api/sms/send', async (req: Request, res: Response) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authentication token is required.' });
      return;
    }

    let uid = '';
    let email = '';
    try {
      const decoded = await getAuth().verifyIdToken(token);
      if (!decoded.email_verified) {
        res.status(403).json({ ok: false, error: 'Verified email required.' });
        return;
      }
      uid = decoded.uid;
      email = (decoded.email || '').toLowerCase();

      const claimRole = typeof decoded.role === 'string' ? decoded.role : '';
      let isStaff =
        email === 'admin@anamnetworks.com' ||
        claimRole === 'admin' ||
        claimRole === 'technician';

      if (!isStaff && projectId) {
        const fsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(uid)}`;
        const userResp = await fetch(fsUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (userResp.ok) {
          const docJson = (await userResp.json()) as {
            fields?: {
              role?: { stringValue?: string };
              isActive?: { booleanValue?: boolean };
            };
          };
          const roleVal = docJson.fields?.role?.stringValue || '';
          const activeVal = docJson.fields?.isActive?.booleanValue === true;
          isStaff = activeVal && (roleVal === 'admin' || roleVal === 'technician');
        }
      }

      if (!isStaff) {
        res.status(403).json({
          ok: false,
          error: 'Only active Admin or Technician accounts may dispatch SMS alerts.',
        });
        return;
      }
    } catch (err) {
      res.status(401).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid Firebase session token.',
      });
      return;
    }

    const apiKey = (process.env.FAST2SMS_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        status: 'Configuration required',
        error: 'Configuration required: Set FAST2SMS_API_KEY in server Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const route: Fast2SmsRoute = body.route === 'dlt' ? 'dlt' : 'q';
    const rawNumbers = Array.isArray(body.numbers)
      ? body.numbers.filter((n): n is string => typeof n === 'string')
      : typeof body.numbers === 'string'
        ? [body.numbers]
        : [];
    const message = typeof body.message === 'string' ? body.message : '';
    const templateId = typeof body.templateId === 'string' ? body.templateId : undefined;
    const variablesValues =
      typeof body.variablesValues === 'string' ? body.variablesValues : undefined;

    let fastPayload;
    try {
      fastPayload = buildFast2SmsPayload({
        route,
        numbers: rawNumbers,
        message,
        senderId: process.env.FAST2SMS_SENDER_ID || '',
        entityId: process.env.FAST2SMS_ENTITY_ID || '',
        templateId,
        variablesValues,
      });
    } catch (validationErr) {
      res.status(400).json({
        ok: false,
        error:
          validationErr instanceof Error
            ? validationErr.message
            : 'Invalid SMS request parameters.',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const gatewayResp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(fastPayload),
        signal: controller.signal,
      });
      const gatewayJson = (await gatewayResp.json().catch(() => ({}))) as {
        return?: boolean;
        request_id?: string;
        message?: string | string[];
      };

      if (!gatewayResp.ok || gatewayJson.return === false) {
        const errMsg = Array.isArray(gatewayJson.message)
          ? gatewayJson.message.join(', ')
          : gatewayJson.message || `Fast2SMS returned HTTP ${gatewayResp.status}`;
        res.status(502).json({ ok: false, error: errMsg });
        return;
      }

      const recipientCount = fastPayload.numbers.split(',').filter(Boolean).length;
      res.json({
        ok: true,
        requestId: gatewayJson.request_id || '',
        recipientCount,
        message: Array.isArray(gatewayJson.message)
          ? gatewayJson.message.join(', ')
          : gatewayJson.message || 'SMS submitted to Fast2SMS.',
      });
    } catch (err) {
      res.status(504).json({
        ok: false,
        error:
          err instanceof Error && err.name === 'AbortError'
            ? 'Fast2SMS gateway request timed out.'
            : 'Failed contacting Fast2SMS gateway.',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/auth/verify-token', async (req: Request, res: Response) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Missing Bearer token' });
      return;
    }
    try {
      const decoded = await getAuth().verifyIdToken(token);
      res.json({
        uid: decoded.uid,
        email: decoded.email || null,
        emailVerified: Boolean(decoded.email_verified),
      });
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Invalid or expired ID token',
      });
    }
  });

  app.post('/api/public-enquiry', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const type = cleanStr(body.type, 50) || 'service_area_enquiry';
    const name = cleanStr(body.name, 120);
    const phone = cleanStr(body.phone, 20);
    const email = cleanStr(body.email, 200);
    const pincode = cleanStr(body.pincode, 10);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter a valid full name (at least 2 characters).' });
      return;
    }
    if (!isValidIndianPhoneServer(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!isValidPincodeServer(pincode)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit Indian pincode.' });
      return;
    }

    const referenceId = `ANM-ENQ-${Date.now().toString(36).toUpperCase()}`;
    const summaryParts = [
      cleanStr(body.planName, 120),
      cleanStr(body.requestType, 40),
      cleanStr(body.serviceInterest, 80),
      cleanStr(body.address, 300),
      cleanStr(body.message, 500),
      cleanStr(body.description, 500),
    ].filter(Boolean);

    const record: PublicEnquiryRecord = {
      referenceId,
      type,
      name,
      phone,
      email,
      pincode,
      summary: summaryParts.join(' | '),
      createdAtIso: new Date().toISOString(),
    };

    recentPublicEnquiries.unshift(record);
    if (recentPublicEnquiries.length > 200) {
      recentPublicEnquiries.pop();
    }

    res.status(201).json({
      ok: true,
      referenceId,
      message: 'Enquiry received by Anam Networks desk.',
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`Anam Networks Service Portal running on http://0.0.0.0:${port}`);
  });
}

void createServer();
