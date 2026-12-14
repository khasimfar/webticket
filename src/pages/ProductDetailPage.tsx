import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { fetchProductById } from '../services/firestoreService';
import { Product } from '../types/models';
import { formatINR } from '../utils/formatters';
import { ProductVisual } from '../components/ProductVisual';
import { SEED_PRODUCTS } from '../data/seedData';

export const ProductDetailPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const initialMatch = SEED_PRODUCTS.find((p) => p.id === productId);
  const [product, setProduct] = useState<Product | null>(
    initialMatch ? { ...initialMatch, createdAt: '', updatedAt: '' } : null
  );
  const [loading, setLoading] = useState(!initialMatch);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!productId) return;
    const match = SEED_PRODUCTS.find((p) => p.id === productId);
    if (!match) setLoading(true);
    void fetchProductById(productId)
      .then((res) => {
        if (res) setProduct(res);
      })
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-96 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#0B1D39]">Product not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The requested hardware item may have been discontinued or moved.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0B1D39] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Shop
        </Link>
      </div>
    );
  }

  const gstAmount = Math.round(product.priceInr * (product.gstRatePercent / 100));
  const inclusiveEstimate = product.priceInr + gstAmount;

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <Link
          to="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1D39]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Hardware Store
        </Link>

        {/* Contiguous Purchase Module */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
            <ProductVisual
              imageUrl={product.imageUrls?.[0]}
              name={product.name}
              categoryName={product.categoryName}
              brand={product.brand}
              sku={product.sku}
              className="aspect-[4/3] w-full"
            />
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {product.brand} · {product.categoryName} · <span className="font-mono">{product.sku}</span>
              </p>
              <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#0B1D39]">{product.name}</h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{product.description}</p>
            </div>

            <div className="border-t border-b border-slate-100 py-4">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold font-mono tabular-nums text-[#0B1D39]">
                  {formatINR(product.priceInr)}
                </span>
                {product.mrpInr && product.mrpInr > product.priceInr && (
                  <span className="text-sm font-mono tabular-nums text-slate-400 line-through">
                    MRP {formatINR(product.mrpInr)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                +{product.gstRatePercent}% GST ({formatINR(gstAmount)}) · Tax-inclusive unit price:{' '}
                <strong className="font-mono text-slate-900">{formatINR(inclusiveEstimate)}</strong>
              </p>
              <p className="mt-2 text-xs font-semibold text-emerald-700">
                {product.stockQuantity > 0
                  ? `In stock (${product.stockQuantity} ${product.unit || 'units'} available)`
                  : 'Currently out of stock'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center justify-between rounded-lg border border-slate-300 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="px-4 text-sm font-mono font-semibold tabular-nums text-slate-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stockQuantity), q + 1))}
                  aria-label="Increase quantity"
                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stockQuantity <= 0}
                onClick={() => addToCart(product, quantity)}
                className="flex-1 rounded-lg bg-[#0891B2] py-3 px-5 text-sm font-semibold text-white hover:bg-[#0E7490] disabled:opacity-50 transition-colors"
              >
                Add to Cart
              </button>

              <button
                type="button"
                disabled={product.stockQuantity <= 0}
                onClick={() => {
                  addToCart(product, quantity);
                  navigate('/customer/checkout');
                }}
                className="rounded-lg bg-[#0B1D39] py-3 px-5 text-sm font-semibold text-white hover:bg-[#142F59] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                Buy Now
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-slate-600">
              <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3">
                <Truck className="h-4 w-4 text-[#0891B2] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Free delivery on orders ₹5,000+ or free Thane store pickup.</span>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3">
                <ShieldCheck className="h-4 w-4 text-[#0891B2] shrink-0 mt-0.5" aria-hidden="true" />
                <span>GST tax invoice issued with official manufacturer warranty.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specifications */}
        {product.specs && Object.keys(product.specs).length > 0 && (
          <div className="mt-12 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
              <h2 className="text-base font-bold text-[#0B1D39]">Technical Specifications</h2>
            </div>
            <dl className="divide-y divide-slate-200">
              {Object.entries(product.specs).map(([key, val]) => (
                <div key={key} className="grid grid-cols-1 sm:grid-cols-3 px-6 py-3.5 text-sm">
                  <dt className="font-medium text-slate-500">{key}</dt>
                  <dd className="sm:col-span-2 font-mono text-slate-900 mt-1 sm:mt-0">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
};
