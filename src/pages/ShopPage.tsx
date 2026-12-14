import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { fetchProductCategories, fetchProducts } from '../services/firestoreService';
import { Product, ProductCategory } from '../types/models';
import { formatINR } from '../utils/formatters';
import { ProductVisual } from '../components/ProductVisual';
import { SEED_PRODUCT_CATEGORIES, SEED_PRODUCTS } from '../data/seedData';

const INITIAL_PRODUCTS: Product[] = SEED_PRODUCTS.filter((p) => p.isActive).map((p) => ({
  ...p,
  createdAt: '',
  updatedAt: '',
}));
const INITIAL_CATEGORIES: ProductCategory[] = SEED_PRODUCT_CATEGORIES.filter((c) => c.isActive).map(
  (c) => ({ ...c, createdAt: '', updatedAt: '' })
);

export const ShopPage: React.FC = () => {
  const { addToCart } = useCart();
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<ProductCategory[]>(INITIAL_CATEGORIES);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'name_asc'>('featured');

  useEffect(() => {
    let active = true;
    Promise.all([fetchProducts(), fetchProductCategories()])
      .then(([prods, cats]) => {
        if (!active) return;
        setProducts(prods.filter((p) => p.isActive));
        setCategories(cats.filter((c) => c.isActive));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const brands = useMemo(() => {
    const set = new Set(products.map((p) => p.brand).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.categoryName !== selectedCategory) return false;
      if (selectedBrand !== 'All' && p.brand !== selectedBrand) return false;
      if (inStockOnly && p.stockQuantity <= 0) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.brand} ${p.categoryName} ${p.shortDescription || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.priceInr - b.priceInr);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.priceInr - a.priceInr);
    if (sortBy === 'name_asc') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
  }, [products, searchQuery, selectedCategory, selectedBrand, inStockOnly, sortBy]);

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-slate-50 border-b border-slate-200 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-[#0891B2]">Online Hardware Store</p>
          <h1 className="mt-1.5 text-3xl font-bold text-[#0B1D39]">
            CCTV Cameras, Recorders &amp; Networking Equipment
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            All prices are listed in INR excluding 18% GST (itemized automatically at checkout and on GST invoices). Order for local courier delivery or Thane counter pickup.
          </p>

          {/* Search & Filters */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="shop-search" className="sr-only">
                Search hardware products
              </label>
              <input
                id="shop-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cameras, NVR, Cat6, router, SKU..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="shop-brand" className="sr-only">
                Filter by brand
              </label>
              <select
                id="shop-brand"
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none"
              >
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b === 'All' ? 'All Brands' : b}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="shop-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="shop-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>

            <label className="md:col-span-2 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#0891B2]"
              />
              <span>In stock only</span>
            </label>
          </div>

          {/* Category Filter Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {['All', ...categories.map((c) => c.name)].map((catName) => (
              <button
                key={catName}
                type="button"
                onClick={() => setSelectedCategory(catName)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === catName
                    ? 'bg-[#0B1D39] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {catName}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-12 text-center">
            <p className="text-base font-bold text-[#0B1D39]">No matching hardware items</p>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing your search keyword or switching category filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setSelectedBrand('All');
                setInStockOnly(false);
              }}
              className="mt-4 rounded-lg bg-[#0B1D39] px-4 py-2 text-xs font-semibold text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((product) => (
              <article
                key={product.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-slate-300 transition-colors"
              >
                <Link to={`/shop/${product.id}`} className="block flex-1">
                  <ProductVisual
                    imageUrl={product.imageUrls?.[0]}
                    name={product.name}
                    categoryName={product.categoryName}
                    brand={product.brand}
                    sku={product.sku}
                  />
                  <div className="p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{product.brand} · {product.categoryName}</span>
                      <span className="font-mono">{product.sku}</span>
                    </div>
                    <h2 className="mt-1.5 text-base font-bold text-[#0B1D39] group-hover:text-[#0891B2] transition-colors">
                      {product.name}
                    </h2>
                    <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {product.shortDescription}
                    </p>
                  </div>
                </Link>

                <div className="px-5 pb-5 pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold font-mono tabular-nums text-[#0B1D39]">
                        {formatINR(product.priceInr)}
                      </span>
                      {product.mrpInr && product.mrpInr > product.priceInr && (
                        <span className="text-xs font-mono tabular-nums text-slate-400 line-through">
                          {formatINR(product.mrpInr)}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      +{product.gstRatePercent}% GST ·{' '}
                      {product.stockQuantity > 0
                        ? `${product.stockQuantity} in stock`
                        : 'Out of stock'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={product.stockQuantity <= 0}
                    onClick={() => addToCart(product, 1)}
                    className="rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    Add to Cart
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
