import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CartItem, FulfilmentType, Product } from '../types/models';
import { calculateCartTotals, CartTotals } from '../utils/billing';
import { fetchUserCart, saveUserCart } from '../services/firestoreService';
import { useAuth } from './AuthContext';

const LOCAL_CART_KEY = 'anam_networks_cart_v1';

interface CartContextValue {
  items: CartItem[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  getTotals: (fulfilmentType?: FulfilmentType) => CartTotals;
  itemCount: number;
  subtotalInr: number;
}

const CartContext = createContext<CartContextValue | null>(null);

function readLocalCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, firebaseUser, isEmailVerified } = useAuth();
  const [items, setItems] = useState<CartItem[]>(() => readLocalCart());
  const [drawerOpen, setDrawerOpen] = useState(false);

  const persistCart = useCallback(
    async (nextItems: CartItem[]) => {
      try {
        localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(nextItems));
      } catch {
        // Ignore storage quota errors
      }
      if (authReady && firebaseUser && isEmailVerified) {
        const totals = calculateCartTotals(nextItems, FulfilmentType.DELIVERY);
        try {
          await saveUserCart(firebaseUser.uid, nextItems, totals.subtotalInr);
        } catch (err) {
          console.warn('Cart cloud sync deferred:', err);
        }
      }
    },
    [authReady, firebaseUser, isEmailVerified]
  );

  // Sync from Firestore on sign-in
  useEffect(() => {
    if (!authReady || !firebaseUser || !isEmailVerified) return;
    let active = true;
    fetchUserCart(firebaseUser.uid)
      .then((cloudCart) => {
        if (!active) return;
        if (cloudCart && cloudCart.items.length > 0 && items.length === 0) {
          setItems(cloudCart.items);
          localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(cloudCart.items));
        }
      })
      .catch(() => {
        // Ignore offline/initial read errors
      });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser, isEmailVerified]);

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      const productId = product.id || product.sku;
      setItems((prev) => {
        const existing = prev.find((i) => i.productId === productId);
        let next: CartItem[];
        if (existing) {
          next = prev.map((i) =>
            i.productId === productId
              ? { ...i, quantity: Math.min(product.stockQuantity || 99, i.quantity + quantity) }
              : i
          );
        } else {
          next = [
            ...prev,
            {
              productId,
              sku: product.sku,
              name: product.name,
              brand: product.brand,
              priceInr: product.priceInr,
              gstRatePercent: product.gstRatePercent,
              quantity: Math.max(1, quantity),
              imageUrl: product.imageUrls?.[0],
            },
          ];
        }
        void persistCart(next);
        return next;
      });
      setDrawerOpen(true);
    },
    [persistCart]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      setItems((prev) => {
        const next =
          quantity <= 0
            ? prev.filter((i) => i.productId !== productId)
            : prev.map((i) => (i.productId === productId ? { ...i, quantity } : i));
        void persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const removeItem = useCallback(
    (productId: string) => {
      setItems((prev) => {
        const next = prev.filter((i) => i.productId !== productId);
        void persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const clearCart = useCallback(() => {
    setItems([]);
    void persistCart([]);
  }, [persistCart]);

  const getTotals = useCallback(
    (fulfilmentType: FulfilmentType = FulfilmentType.DELIVERY) =>
      calculateCartTotals(items, fulfilmentType),
    [items]
  );

  const summary = useMemo(() => calculateCartTotals(items, FulfilmentType.DELIVERY), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        drawerOpen,
        setDrawerOpen,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        getTotals,
        itemCount: summary.itemCount,
        subtotalInr: summary.subtotalInr,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
