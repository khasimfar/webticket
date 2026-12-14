/**
 * Modular Indian Payment Adapter Layer
 * Supports Manual UPI / Bank Transfer out-of-the-box and provides a clean
 * interface to plug in Razorpay, Cashfree, or PayU gateways later.
 */

export interface PaymentInitiationRequest {
  invoiceId: string;
  invoiceNumber: string;
  amountInr: number;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
}

export interface PaymentInitiationResult {
  mode: 'manual_upi' | 'gateway_redirect' | 'configuration_required';
  upiDeepLink?: string;
  message: string;
}

export interface PaymentGatewayAdapter {
  id: string;
  label: string;
  isConfigured: boolean;
  initiatePayment(req: PaymentInitiationRequest): Promise<PaymentInitiationResult>;
}

export function createManualUpiAdapter(upiId: string, merchantName: string): PaymentGatewayAdapter {
  return {
    id: 'upi_manual',
    label: 'Manual UPI / QR & Receipt Verification',
    isConfigured: Boolean(upiId),
    async initiatePayment(req) {
      const encodedName = encodeURIComponent(merchantName || 'Anam Networks');
      const encodedNote = encodeURIComponent(`Invoice ${req.invoiceNumber}`);
      const upiDeepLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodedName}&am=${req.amountInr.toFixed(2)}&cu=INR&tn=${encodedNote}`;
      return {
        mode: 'manual_upi',
        upiDeepLink,
        message: 'Complete the UPI transfer and submit your 12-digit UTR / reference number for admin verification.',
      };
    },
  };
}

export function createExternalGatewayAdapter(providerName: string, isConfigured: boolean): PaymentGatewayAdapter {
  return {
    id: 'gateway',
    label: `${providerName || 'Indian Payment Gateway'} (Online Checkout)`,
    isConfigured,
    async initiatePayment() {
      if (!isConfigured) {
        return {
          mode: 'configuration_required',
          message: 'Configuration required: Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment secrets.',
        };
      }
      return {
        mode: 'gateway_redirect',
        message: 'Gateway session initialized.',
      };
    },
  };
}
