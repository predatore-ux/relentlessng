import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from './AuthContext';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  image: string;
  size: string;
  color?: string;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (id: string, size: string, color?: string) => void;
  updateQuantity: (id: string, size: string, quantity: number, color?: string) => void;
  setCartItems: (items: CartItem[]) => void;
  clearCart: () => void;
  total: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const GUEST_CART_KEY = 'relentless_cart_guest';
const LEGACY_CART_KEY = 'relentless_cart';

function getCartStorageKey(uid?: string | null): string {
  return uid ? `relentless_cart_${uid}` : GUEST_CART_KEY;
}

export function sanitizeCartItem(item: CartItem): CartItem {
  const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
  const clean: CartItem = {
    id: String(item.id || ''),
    name: String(item.name || ''),
    price: Number(item.price) || 0,
    image: String(item.image || ''),
    size: String(item.size || ''),
    quantity: qty,
  };
  if (typeof item.color === 'string' && item.color.trim().length > 0) {
    clean.color = item.color.trim();
  }
  return clean;
}

function readLocalCart(key: string): CartItem[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(sanitizeCartItem) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const { user } = useAuth();
  const userUid = user?.uid || null;

  // Tracks which account/guest owns the current `items` state before permitting sync
  const loadedOwnerRef = useRef<string | null>(null);
  const userDocExistsRef = useRef(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    loadedOwnerRef.current = null;
    userDocExistsRef.current = false;

    // Clean up legacy un-scoped cart key if present by migrating to guest key once
    try {
      const legacy = localStorage.getItem(LEGACY_CART_KEY);
      if (legacy) {
        if (!localStorage.getItem(GUEST_CART_KEY)) {
          localStorage.setItem(GUEST_CART_KEY, legacy);
        }
        localStorage.removeItem(LEGACY_CART_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    async function loadCart() {
      if (user && userUid) {
        const userStorageKey = getCartStorageKey(userUid);
        try {
          const userRef = doc(db, 'users', userUid);
          const userDoc = await getDoc(userRef);
          if (cancelled) return;

          if (userDoc.exists()) {
            userDocExistsRef.current = true;
            const data = userDoc.data();
            if (Array.isArray(data.cart)) {
              const sanitized = data.cart.map(sanitizeCartItem);
              if (!cancelled) {
                setItems(sanitized);
                loadedOwnerRef.current = userUid;
              }
              return;
            }

            // Adopt user's local cart first, else adopt guest cart on first login and clear guest cart
            const localUserItems = readLocalCart(userStorageKey);
            const guestItems = readLocalCart(GUEST_CART_KEY);
            const adopted = (localUserItems.length > 0 ? localUserItems : guestItems).map(sanitizeCartItem);
            if (guestItems.length > 0 && localUserItems.length === 0) {
              localStorage.removeItem(GUEST_CART_KEY);
            }
            if (adopted.length > 0) {
              await updateDoc(userRef, { cart: adopted });
              if (cancelled) return;
            }
            setItems(adopted);
            loadedOwnerRef.current = userUid;
          } else {
            const localUserItems = readLocalCart(userStorageKey);
            const guestItems = readLocalCart(GUEST_CART_KEY);
            const adopted = (localUserItems.length > 0 ? localUserItems : guestItems).map(sanitizeCartItem);
            if (guestItems.length > 0) {
              localStorage.removeItem(GUEST_CART_KEY);
            }
            await setDoc(
              userRef,
              {
                uid: userUid,
                email: user.email || '',
                role: 'user',
                cart: adopted,
                createdAt: new Date().toISOString(),
              },
              { merge: true }
            );
            if (cancelled) return;
            userDocExistsRef.current = true;
            setItems(adopted);
            loadedOwnerRef.current = userUid;
          }
        } catch (error) {
          if (cancelled) return;
          console.error('Error loading cart for user:', error);
          const fallbackItems = readLocalCart(userStorageKey);
          setItems(fallbackItems);
          loadedOwnerRef.current = userUid;
        }
      } else {
        const guestItems = readLocalCart(GUEST_CART_KEY);
        if (!cancelled) {
          setItems(guestItems);
          loadedOwnerRef.current = 'guest';
        }
      }
    }

    loadCart();

    return () => {
      cancelled = true;
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      loadedOwnerRef.current = null;
    };
  }, [userUid, user]);

  useEffect(() => {
    const targetOwner = userUid || 'guest';
    if (loadedOwnerRef.current !== targetOwner) return;

    const sanitized = items.map(sanitizeCartItem);
    try {
      localStorage.setItem(getCartStorageKey(userUid), JSON.stringify(sanitized));
    } catch {
      // Ignore storage errors
    }

    if (user && userUid) {
      let cancelled = false;
      syncTimerRef.current = setTimeout(async () => {
        if (cancelled || loadedOwnerRef.current !== userUid) return;
        try {
          const userRef = doc(db, 'users', userUid);
          if (userDocExistsRef.current) {
            await updateDoc(userRef, { cart: sanitized });
          } else {
            await setDoc(
              userRef,
              {
                uid: userUid,
                email: user.email || '',
                role: 'user',
                cart: sanitized,
                createdAt: new Date().toISOString(),
              },
              { merge: true }
            );
            if (!cancelled) {
              userDocExistsRef.current = true;
            }
          }
        } catch (error) {
          console.error('Error syncing cart to Firestore:', error);
        }
      }, 500);

      return () => {
        cancelled = true;
        if (syncTimerRef.current) {
          clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
      };
    }
  }, [items, userUid, user]);

  const isSameItem = (a: { id: string; size: string; color?: string }, b: { id: string; size: string; color?: string }) => {
    return a.id === b.id && a.size === b.size && (a.color || '') === (b.color || '');
  };

  const addToCart = (newItem: CartItem) => {
    const cleanNew = sanitizeCartItem(newItem);
    setItems(prev => {
      const existing = prev.find(i => isSameItem(i, cleanNew));
      if (existing) {
        return prev.map(i =>
          isSameItem(i, cleanNew)
            ? sanitizeCartItem({ ...i, quantity: i.quantity + cleanNew.quantity })
            : i
        );
      }
      return [...prev, cleanNew];
    });
  };

  const removeFromCart = (id: string, size: string, color?: string) => {
    setItems(prev => prev.filter(i => !isSameItem(i, { id, size, color })));
  };

  const updateQuantity = (id: string, size: string, quantity: number, color?: string) => {
    if (quantity <= 0) {
      removeFromCart(id, size, color);
      return;
    }
    const clamped = Math.max(1, Math.min(20, Math.floor(quantity)));
    setItems(prev => prev.map(i =>
      isSameItem(i, { id, size, color }) ? sanitizeCartItem({ ...i, quantity: clamped }) : i
    ));
  };

  const setCartItems = (nextItems: CartItem[]) => {
    setItems(nextItems.map(sanitizeCartItem));
  };

  const clearCart = () => setItems([]);

  const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, setCartItems, clearCart, total, itemCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
