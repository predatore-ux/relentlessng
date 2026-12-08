import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getCountFromServer,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, getFriendlyFirebaseError } from '../lib/firebase';

export const PRODUCT_CATEGORIES = [
  'Gym Wear',
  'Compression',
  'Accessories',
  'Footwear',
  'Men',
  'Women',
  'New Arrivals',
  'Sale',
] as const;

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  images: string[];
  sizes: string[];
  colors?: string[];
  variantStock?: Record<string, number>;
  category: string;
  categories?: string[];
  stockStatus: 'In Stock' | 'Out of Stock';
  sku: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface Review {
  id: string;
  productId: string;
  productName?: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: any;
  updatedAt?: any;
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled' | 'canceled';
export type PaymentMethod = 'bank_transfer' | 'pay_on_delivery' | 'whatsapp';
export type PaymentStatus = 'unpaid' | 'awaiting_verification' | 'verified' | 'failed';
export type FulfillmentStatus = 'processing' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  notes?: string;
}

export interface Order {
  id: string;
  userId: string;
  isGuest?: boolean;
  items: any[];
  subtotal?: number;
  shippingFee?: number;
  total: number;
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentReference?: string;
  fulfillmentStatus?: FulfillmentStatus;
  shippingMethod?: string;
  shippingAddress?: ShippingAddress;
  trackingNumber?: string;
  courierName?: string;
  estimatedDelivery?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  guestLookupCode?: string;
  createdAt: any;
  updatedAt?: any;
  notes?: string;
}

export function getProductCategories(product: { categories?: string[]; category?: string }): string[] {
  const list = new Set<string>();
  if (Array.isArray(product.categories)) {
    product.categories.forEach(c => {
      if (c && c.trim()) list.add(c.trim());
    });
  }
  if (product.category && product.category.trim()) {
    list.add(product.category.trim());
  }
  return Array.from(list);
}

export function normalizeCategorySlug(value: string): string {
  return value.toLowerCase().trim().replace(/[\s_]+/g, '-');
}

export function getVariantKey(size: string, color?: string): string {
  return color ? `${size}__${color}` : size;
}

export function getVariantStockCount(product: { variantStock?: Record<string, number> }, size?: string, color?: string): number | null {
  if (!product.variantStock || typeof product.variantStock !== 'object') return null;
  const entries = Object.keys(product.variantStock);
  if (entries.length === 0) return null;

  if (size && color) {
    const exactKey = getVariantKey(size, color);
    if (typeof product.variantStock[exactKey] === 'number') {
      return product.variantStock[exactKey];
    }
  }
  if (size && typeof product.variantStock[size] === 'number') {
    return product.variantStock[size];
  }
  return null;
}

export function isVariantInStock(product: { stockStatus?: string; variantStock?: Record<string, number> }, size: string, color?: string): boolean {
  if (product.stockStatus === 'Out of Stock') return false;
  const count = getVariantStockCount(product, size, color);
  if (count === null) return true;
  return count > 0;
}

export function getTotalAvailableVariants(product: { variantStock?: Record<string, number> }): number | null {
  if (!product.variantStock || Object.keys(product.variantStock).length === 0) return null;
  return Object.values(product.variantStock).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

const GUEST_ORDERS_KEY = 'relentless_guest_orders';

export function saveGuestOrderRef(orderId: string, email?: string, phone?: string) {
  try {
    const existing = getGuestOrderRefs();
    const filtered = existing.filter(r => r.orderId !== orderId);
    filtered.unshift({ orderId, email: email || '', phone: phone || '', savedAt: Date.now() });
    localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(filtered.slice(0, 20)));
  } catch {
    // Ignore storage errors
  }
}

export function getGuestOrderRefs(): { orderId: string; email: string; phone: string; savedAt: number }[] {
  try {
    const raw = localStorage.getItem(GUEST_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const ProductService = {
  subscribeToProducts(
    callback: (products: Product[]) => void,
    limitCount?: number,
    onError?: (message: string) => void
  ) {
    let q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    if (limitCount) {
      q = query(q, limit(limitCount));
    }
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Product));
        callback(data);
      },
      (error) => {
        console.error('Products listener error:', error);
        if (onError) {
          onError(getFriendlyFirebaseError(error, 'Failed to load products.'));
        }
      }
    );
  },

  async getProduct(id: string): Promise<Product | null> {
    try {
      const docRef = doc(db, 'products', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Product;
      }
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `products/${id}`);
      return null;
    }
  },

  async getProductsByCategory(category: string): Promise<Product[]> {
    try {
      const q = query(
        collection(db, 'products'),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      const all = snap.docs.map(d => ({ id: d.id, ...d.data() } as Product));
      const targetSlug = normalizeCategorySlug(category);
      if (targetSlug === 'all') return all;
      return all.filter(p =>
        getProductCategories(p).some(c => normalizeCategorySlug(c) === targetSlug)
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `products?category=${category}`);
      return [];
    }
  },

  async getAllProducts(): Promise<Product[]> {
    try {
      const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Product));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
      return [];
    }
  },

  async createProduct(product: Omit<Product, 'id'>): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'products'), {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return docRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'products');
      throw err;
    }
  },

  async updateProduct(id: string, product: Partial<Product>): Promise<void> {
    try {
      await updateDoc(doc(db, 'products', id), {
        ...product,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${id}`);
      throw err;
    }
  },

  async deleteProduct(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
      throw err;
    }
  }
};

export const ReviewService = {
  subscribeToProductReviews(
    productId: string,
    callback: (reviews: Review[]) => void,
    onError?: (message: string) => void
  ) {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Review));
        callback(data);
      },
      (error) => {
        console.error('Reviews listener error:', error);
        if (onError) {
          onError(getFriendlyFirebaseError(error, 'Could not load reviews.'));
        }
      }
    );
  },

  subscribeToUserReviews(
    userId: string,
    callback: (reviews: Review[]) => void,
    onError?: (message: string) => void
  ) {
    const q = query(
      collection(db, 'reviews'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Review));
        callback(data);
      },
      (error) => {
        console.error('User reviews listener error:', error);
        if (onError) {
          onError(getFriendlyFirebaseError(error, 'Could not load your reviews.'));
        }
      }
    );
  },

  async addReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'reviews'), {
        ...review,
        createdAt: serverTimestamp()
      });
      return docRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reviews');
      throw err;
    }
  },

  async updateReview(reviewId: string, updates: { rating: number; comment: string }): Promise<void> {
    try {
      await updateDoc(doc(db, 'reviews', reviewId), {
        rating: Math.max(1, Math.min(5, Math.round(updates.rating))),
        comment: updates.comment.trim(),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
      throw err;
    }
  },

  async deleteReview(reviewId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
      throw err;
    }
  }
};

export const OrderService = {
  subscribeToUserOrders(
    userId: string,
    callback: (orders: Order[]) => void,
    onError?: (message: string) => void
  ) {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
        callback(data);
      },
      (error) => {
        console.error('User orders listener error:', error);
        if (onError) {
          onError(getFriendlyFirebaseError(error, 'Unable to load your orders.'));
        }
      }
    );
  },

  subscribeToAllOrders(
    callback: (orders: Order[]) => void,
    onError?: (message: string) => void
  ) {
    const q = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
        callback(data);
      },
      (error) => {
        console.error('All orders listener error:', error);
        if (onError) {
          onError(getFriendlyFirebaseError(error, 'Unable to load store orders.'));
        }
      }
    );
  },

  async getOrderById(orderId: string): Promise<Order | null> {
    try {
      const snap = await getDoc(doc(db, 'orders', orderId.trim()));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Order;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `orders/${orderId}`);
      return null;
    }
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      throw err;
    }
  },

  async updateOrderAdmin(orderId: string, updates: Partial<Order>): Promise<void> {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        ...updates,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      throw err;
    }
  },

  async submitPaymentReference(orderId: string, paymentReference: string): Promise<void> {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        paymentReference: paymentReference.trim(),
        paymentStatus: 'awaiting_verification',
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      throw err;
    }
  },

  async deleteOrder(orderId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'orders', orderId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
      throw err;
    }
  },

  async placeOrder(order: Omit<Order, 'id' | 'createdAt'>): Promise<string> {
    try {
      const cleanItems = (order.items || []).map((item: any) => {
        const clean: any = {
          id: String(item.id || ''),
          name: String(item.name || ''),
          price: Number(item.price) || 0,
          image: String(item.image || ''),
          size: String(item.size || ''),
          quantity: Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)))
        };
        if (typeof item.color === 'string' && item.color.trim().length > 0) {
          clean.color = item.color.trim();
        }
        return clean;
      });

      const docRef = await addDoc(collection(db, 'orders'), {
        ...order,
        items: cleanItems,
        status: 'pending',
        fulfillmentStatus: 'processing',
        createdAt: serverTimestamp()
      });
      return docRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
      throw err;
    }
  }
};

export const DEFAULT_RELENTLESS_LOOKBOOK = [
  {
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80',
    username: 'relentless.ng',
    caption: 'Relentless Heavyweight Pump Cover'
  },
  {
    imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    username: 'relentless.ng',
    caption: 'Engineered for Performance'
  },
  {
    imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80',
    username: 'relentless.ng',
    caption: 'Relentless Athletic Training Series'
  },
  {
    imageUrl: 'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?w=800&auto=format&fit=crop&q=80',
    username: 'relentless.ng',
    caption: 'Never Settle - Relentless Gym Gear'
  },
  {
    imageUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=800&auto=format&fit=crop&q=80',
    username: 'relentless.ng',
    caption: 'Compression & Training Activewear'
  },
  {
    imageUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=800&auto=format&fit=crop&q=80',
    username: 'relentless.ng',
    caption: 'Relentless Athletes In Action'
  }
];

export const GalleryService = {
  subscribeToGallery(
    callback: (items: any[]) => void,
    limitCount?: number,
    onError?: (message: string) => void
  ) {
    let q = query(collection(db, 'gallery'), orderBy('createdAt', 'desc'));
    if (limitCount) {
      q = query(q, limit(limitCount));
    }
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        callback(data);
      },
      (error) => {
        console.error('Gallery listener error:', error);
        if (onError) {
          onError(getFriendlyFirebaseError(error, 'Failed to load lookbook gallery.'));
        }
      }
    );
  },

  async seedRelentlessLookbook(): Promise<void> {
    try {
      const batch = writeBatch(db);
      for (const item of DEFAULT_RELENTLESS_LOOKBOOK) {
        const newDocRef = doc(collection(db, 'gallery'));
        batch.set(newDocRef, {
          imageUrl: item.imageUrl,
          username: item.username,
          caption: item.caption,
          createdAt: serverTimestamp()
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'gallery');
      throw err;
    }
  },

  async clearAllGallery(): Promise<void> {
    try {
      const snap = await getDocs(collection(db, 'gallery'));
      if (snap.empty) return;
      const batch = writeBatch(db);
      snap.docs.forEach(docSnap => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'gallery');
      throw err;
    }
  }
};

export const AdminStatsService = {
  async getMetrics() {
    try {
      const productsColl = collection(db, 'products');
      const usersColl = collection(db, 'users');
      const galleryColl = collection(db, 'gallery');
      const ordersColl = collection(db, 'orders');

      const [productsSnap, usersSnap, gallerySnap, ordersSnap] = await Promise.all([
        getCountFromServer(productsColl),
        getCountFromServer(usersColl),
        getCountFromServer(galleryColl),
        getCountFromServer(ordersColl)
      ]);

      const queryLight = query(collection(db, 'products'), limit(100));
      const productsLight = await getDocs(queryLight);
      const categories = new Set<string>();
      productsLight.docs.forEach(d => {
        getProductCategories(d.data() as Product).forEach(c => categories.add(c));
      });

      return {
        products: productsSnap.data().count,
        users: usersSnap.data().count,
        gallery: gallerySnap.data().count,
        orders: ordersSnap.data().count,
        categories: categories.size
      };
    } catch (e) {
      console.error('Error fetching admin aggregates:', e);
      throw e;
    }
  }
};
