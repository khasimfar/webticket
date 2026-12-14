import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { CompanySettings, Invoice } from '../types/models';
import { formatINR } from '../utils/formatters';
import { StatusLabel } from './StatusLabel';

interface InvoiceModalProps {
  invoice: Invoice | null;
  settings: CompanySettings;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ invoice, settings, onClose }) => {
  if (!invoice) return null;

  const handleDownloadHtml = () => {
    const rows = (invoice.lineItems || [])
      .map(
        (li, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${li.description}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${li.hsnSac || '8517'}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${li.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatINR(li.unitPriceInr, true)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${li.gstRatePercent}%</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatINR(li.totalInr, true)}</td>
      </tr>`
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${invoice.invoiceNumber}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:820px;margin:24px auto;color:#0f172a;">
      <div style="display:flex;justify-content:space-between;border-bottom:2px solid #0B1D39;padding-bottom:16px;">
        <div><h1 style="margin:0;color:#0B1D39;">${settings.companyName}</h1>
        <p style="margin:4px 0;font-size:12px;">${settings.registeredAddress || ''}</p>
        <p style="margin:2px 0;font-size:12px;">GSTIN: ${settings.gstin} · Phone: ${settings.supportPhone}</p></div>
        <div style="text-align:right;"><h2 style="margin:0;">TAX INVOICE</h2>
        <p style="margin:4px 0;font-size:13px;"><strong>${invoice.invoiceNumber}</strong></p>
        <p style="margin:2px 0;font-size:12px;">Date: ${invoice.issueDate}</p></div>
      </div>
      <div style="margin:16px 0;font-size:13px;">
        <strong>Billed To:</strong> ${invoice.customerName || 'Customer'} ${invoice.customerPhone ? `(${invoice.customerPhone})` : ''}<br/>
        ${invoice.customerGstin ? `Customer GSTIN: ${invoice.customerGstin}` : ''}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead><tr style="background:#f8fafc;text-align:left;">
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;">#</th>
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;">Description</th>
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;">HSN/SAC</th>
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;text-align:right;">Qty</th>
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;text-align:right;">Rate</th>
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;text-align:right;">GST</th>
          <th style="padding:8px;border-bottom:1px solid #cbd5e1;text-align:right;">Amount</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="margin-top:16px;text-align:right;font-size:13px;">
        <div>Subtotal: ${formatINR(invoice.subtotalInr, true)}</div>
        <div>CGST: ${formatINR(invoice.cgstInr, true)} | SGST: ${formatINR(invoice.sgstInr, true)}</div>
        <div style="font-size:16px;font-weight:bold;margin-top:6px;">Total: ${formatINR(invoice.totalInr, true)}</div>
        <div>Paid: ${formatINR(invoice.amountPaidInr, true)} | Balance Due: ${formatINR(invoice.balanceDueInr, true)}</div>
      </div>
      <p style="margin-top:24px;font-size:11px;color:#475569;">${invoice.terms || settings.invoiceTerms || ''}</p>
      </body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoice.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#0891B2]">GST Tax Invoice</p>
            <h2 id="invoice-modal-title" className="text-xl font-bold font-mono text-[#0B1D39]">
              {invoice.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Issued: {invoice.issueDate} {invoice.dueDate ? `· Due: ${invoice.dueDate}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusLabel status={invoice.status} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
          <div>
            <p className="font-bold text-slate-900">{settings.companyName}</p>
            <p className="mt-0.5">{settings.registeredAddress}</p>
            <p className="mt-0.5 font-mono">GSTIN: {settings.gstin}</p>
          </div>
          <div className="sm:text-right">
            <p className="font-bold text-slate-900">Billed To</p>
            <p className="mt-0.5">{invoice.customerName || 'Valued Customer'}</p>
            {invoice.customerPhone && <p className="font-mono">{invoice.customerPhone}</p>}
            {invoice.customerGstin && <p className="font-mono">GSTIN: {invoice.customerGstin}</p>}
          </div>
        </div>

        <div className="mt-6 overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Item</th>
                <th className="px-3 py-2.5 font-semibold">HSN/SAC</th>
                <th className="px-3 py-2.5 font-semibold text-right">Qty</th>
                <th className="px-3 py-2.5 font-semibold text-right">Rate</th>
                <th className="px-3 py-2.5 font-semibold text-right">GST</th>
                <th className="px-3 py-2.5 font-semibold text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(invoice.lineItems || []).map((li, i) => (
                <tr key={i}>
                  <td className="px-3 py-2.5 text-slate-900 font-medium">{li.description}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-500">{li.hsnSac || '8517'}</td>
                  <td className="px-3 py-2.5 font-mono text-right tabular-nums">{li.quantity}</td>
                  <td className="px-3 py-2.5 font-mono text-right tabular-nums">
                    {formatINR(li.unitPriceInr, true)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-right tabular-nums">{li.gstRatePercent}%</td>
                  <td className="px-3 py-2.5 font-mono text-right font-semibold text-slate-900 tabular-nums">
                    {formatINR(li.totalInr, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row justify-between gap-4 border-t border-slate-200 pt-4 text-xs">
          <p className="text-slate-500 max-w-md leading-relaxed">
            {invoice.terms || settings.invoiceTerms}
          </p>
          <div className="space-y-1 sm:text-right font-mono tabular-nums shrink-0">
            <p className="text-slate-600">Taxable Subtotal: {formatINR(invoice.subtotalInr, true)}</p>
            <p className="text-slate-600">
              CGST: {formatINR(invoice.cgstInr, true)} · SGST: {formatINR(invoice.sgstInr, true)}
            </p>
            <p className="text-base font-bold text-[#0B1D39]">
              Invoice Total: {formatINR(invoice.totalInr, true)}
            </p>
            <p className="text-emerald-700">Paid: {formatINR(invoice.amountPaidInr, true)}</p>
            <p className="font-bold text-amber-700">Balance Due: {formatINR(invoice.balanceDueInr, true)}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print Invoice
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142F59]"
          >
            <Download className="h-3.5 w-3.5" /> Download Tax Invoice
          </button>
        </div>
      </div>
    </div>
  );
};
