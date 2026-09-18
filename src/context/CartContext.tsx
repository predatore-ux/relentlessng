import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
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
  clearCart: () => void;
  total: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const { user } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);
  const itemsRef = useRef<CartItem[]>([]);

  // Keep ref up to date
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Load Cart once Auth is resolved
  useEffect(() => {
    async function loadCart() {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists() && userDoc.data().cart) {
            setItems(userDoc.data().cart);
          } else {
            const saved = localStorage.getItem('relentless_cart');
            if (saved) {
              const parsed = JSON.parse(saved);
              setItems(parsed);
              await setDoc(doc(db, 'users', user.uid), {
                uid: user.uid,
                email: user.email,
                role: user.email === 'predatoreepaphras@gmail.com' ? 'admin' : 'user',
                cart: parsed
              }, { merge: true });
            }
          }
        } catch (error) {
          console.error('Error loading cart for user:', error);
        }
      } else {
        const saved = localStorage.getItem('relentless_cart');
        if (saved) {
          try {
            setItems(JSON.parse(saved));
          } catch {
            setItems([]);
          }
        } else {
          setItems([]);
        }
      }
      setIsInitialized(true);
    }
    loadCart();
  }, [user]);

  // Sync Cart to LocalStorage and Firestore
  useEffect(() => {
    if (!isInitialized) return;

    localStorage.setItem('relentless_cart', JSON.stringify(items));

    if (user) {
      const syncCart = async () => {
        try {
          await setDoc(doc(db, 'users', user.uid), {
            uid: user.uid,
            email: user.email,
            role: user.email === 'predatoreepaphras@gmail.com' ? 'admin' : 'user',
            cart: items
          }, { merge: true });
        } catch (error) {
          console.error('Error syncing cart to Firestore:', error);
        }
      };
      
      const timer = setTimeout(() => {
        syncCart();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [items, user, isInitialized]);

  const isSameItem = (a: { id: string; size: string; color?: string }, b: { id: string; size: string; color?: string }) => {
    return a.id === b.id && a.size === b.size && (a.color || '') === (b.color || '');
  };

  const addToCart = (newItem: CartItem) => {
    setItems(prev => {
      const existing = prev.find(i => isSameItem(i, newItem));
      if (existing) {
        return prev.map(i => 
          isSameItem(i, newItem)
            ? { ...i, quantity: i.quantity + newItem.quantity } 
            : i
        );
      }
      return [...prev, newItem];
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
    setItems(prev => prev.map(i => 
      isSameItem(i, { id, size, color }) ? { ...i, quantity } : i
    ));
  };

  const clearCart = () => setItems([]);

  const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, clearCart, total, itemCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
