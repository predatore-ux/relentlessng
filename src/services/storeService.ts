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
  Timestamp,
  getCountFromServer,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  images: string[];
  sizes: string[];
  colors?: string[];
  category: string;
  stockStatus: 'In Stock' | 'Out of Stock';
  sku: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: any;
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled' | 'canceled';

export interface Order {
  id: string;
  userId: string;
  items: any[];
  total: number;
  status: OrderStatus;
  createdAt: any;
  updatedAt?: any;
  customerName?: string;
  customerEmail?: string;
  notes?: string;
}

export const ProductService = {
  // Listen to product listings
  subscribeToProducts(callback: (products: Product[]) => void, limitCount?: number) {
    let q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    if (limitCount) {
      q = query(q, limit(limitCount));
    }
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      callback(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    });
  },

  // Get a single product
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

  // Fetch products by category
  async getProductsByCategory(category: string): Promise<Product[]> {
    try {
      const q = query(
        collection(db, 'products'),
        where('category', '==', category),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as Product));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `products?category=${category}`);
      return [];
    }
  },

  // Create an inventory item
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

  // Update product info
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

  // Delete product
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
  // Subscribe to reviews for a single product
  subscribeToProductReviews(productId: string, callback: (reviews: Review[]) => void) {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Review));
      callback(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `reviews?productId=${productId}`);
    });
  },

  // Create a review
  async addReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'reviews'), {
        ...review,
        createdAt: Timestamp.now()
      });
      return docRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reviews');
      throw err;
    }
  }
};

export const OrderService = {
  // Subscribe to user orders
  subscribeToUserOrders(userId: string, callback: (orders: Order[]) => void) {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
      callback(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `orders?userId=${userId}`);
    });
  },

  // Subscribe to ALL orders (Admin view)
  subscribeToAllOrders(callback: (orders: Order[]) => void) {
    const q = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));
      callback(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    });
  },

  // Update order status (Admin)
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

  // Delete order (Admin)
  async deleteOrder(orderId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'orders', orderId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
      throw err;
    }
  },

  // Place a WhatsApp transaction order
  async placeOrder(order: Omit<Order, 'id' | 'createdAt'>): Promise<string> {
    try {
      const docRef = await addDoc(collection(db, 'orders'), {
        ...order,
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
  subscribeToGallery(callback: (items: any[]) => void, limitCount?: number) {
    let q = query(collection(db, 'gallery'), orderBy('createdAt', 'desc'));
    if (limitCount) {
      q = query(q, limit(limitCount));
    }
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'gallery');
    });
  },

  // Seed official Relentless.ng Instagram Lookbook photos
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

  // Clear all items in the gallery collection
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
  // Optimization: use getCountFromServer instead of downloading entire collections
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

      // Categories set requires product mapping. For high scalability,
      // a central config mapping or lightweight query can be made,
      // but for this standard project, let's fetch lightweight fields
      // or simply fetch products from the server.
      const queryLight = query(collection(db, 'products'), limit(100)); // limit search to keep cost low
      const productsLight = await getDocs(queryLight);
      const categories = new Set(productsLight.docs.map(d => d.data().category));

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
