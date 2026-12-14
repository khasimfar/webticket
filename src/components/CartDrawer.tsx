import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { FulfilmentType } from '../types/models';
import { FREE_DELIVERY_THRESHOLD_INR } from '../utils/billing';
import { formatINR } from '../utils/formatters';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const { items, drawerOpen, setDrawerOpen, updateQuantity, removeItem, getTotals } = useCart();
  const totals = getTotals(FulfilmentType.DELIVERY);

  if (!drawerOpen) return null;

  const freeDeliveryRemaining = Math.max(0, FREE_DELIVERY_THRESHOLD_INR - totals.subtotalInr);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div className="flex h-full w-full max-w-md flex-col bg-white border-l border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#0891B2]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Hardware Cart ({totals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close shopping cart"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="bg-slate-50 border-b border-slate-200 px-6 py-2.5 text-xs text-slate-600">
            {freeDeliveryRemaining > 0 ? (
              <span>
                Add <strong className="font-semibold text-slate-900 tabular-nums">{formatINR(freeDeliveryRemaining)}</strong> more for free local courier delivery, or choose Store Pickup at checkout.
              </span>
            ) : (
              <span className="font-medium text-emerald-700">
                Eligible for free local delivery or free Thane counter pickup.
              </span>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-900">Your hardware cart is empty</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs">
                Browse CCTV cameras, NVRs, PoE switches, Cat6 cables, and Wi-Fi 6 routers in our shop.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate('/shop');
                }}
                className="mt-5 rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142F59]"
              >
                Browse Hardware Store
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {items.map((item) => (
                <li key={item.productId} className="py-4 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      {item.brand} · <span className="font-mono">{item.sku}</span>
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="mt-1 text-xs font-mono text-slate-700 tabular-nums">
                      {formatINR(item.priceInr)} + {item.gstRatePercent}% GST
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-mono font-semibold text-slate-900 tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.name} from cart`}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatINR(item.priceInr * item.quantity)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 space-y-3">
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal (Excl. GST)</span>
                <span className="font-mono tabular-nums text-slate-900">{formatINR(totals.subtotalInr)}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated GST (CGST + SGST)</span>
                <span className="font-mono tabular-nums text-slate-900">{formatINR(totals.gstTotalInr)}</span>
              </div>
              <div className="flex justify-between">
                <span>Standard Delivery (Free on Pickup / ₹5,000+)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {totals.deliveryFeeInr === 0 ? 'Free' : formatINR(totals.deliveryFeeInr)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatINR(totals.totalInr)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                navigate('/customer/checkout');
              }}
              className="w-full rounded-lg bg-[#0891B2] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0E7490] transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
