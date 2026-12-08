import { Link } from 'react-router-dom';
import { Package, ShoppingBag, Users, Plus, Instagram, ShoppingCart, Clock, CheckCircle2, XCircle, ArrowRight, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { useState, useEffect } from 'react';
import { AdminStatsService, ProductService, OrderService, Order, OrderStatus, getProductCategories } from '../../services/storeService';
import { formatPrice, formatDate } from '../../lib/utils';
import { getFriendlyFirebaseError } from '../../lib/firebase';
import AdminNav from '../../components/AdminNav';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    products: 0,
    categories: 0,
    users: 0,
    gallery: 0,
    orders: 0,
  });
  const [recentProducts, setRecentProducts] = useState<any[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError('');

    async function fetchStats() {
      try {
        const metrics = await AdminStatsService.getMetrics();
        setStats(metrics);
      } catch (err) {
        console.error('Error fetching dashboard statistics:', err);
        setLoadError(getFriendlyFirebaseError(err, 'Could not load some dashboard statistics.'));
      }
    }
    
    fetchStats();

    const unsubscribeRecent = ProductService.subscribeToProducts(
      (data) => {
        setRecentProducts(data);
        setLoading(false);
      },
      5,
      (msg) => {
        setLoadError(msg);
        setLoading(false);
      }
    );

    const unsubscribeOrders = OrderService.subscribeToAllOrders(
      (data) => {
        setRecentOrders(data.slice(0, 6));
      },
      (msg) => {
        setLoadError(prev => prev || msg);
      }
    );

    return () => {
      unsubscribeRecent();
      unsubscribeOrders();
    };
  }, [retryKey]);

  const handleQuickStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    try {
      setActionError('');
      setUpdatingOrderId(orderId);
      await OrderService.updateOrderStatus(orderId, newStatus);
    } catch (err) {
      console.error('Failed to update order status:', err);
      setActionError(getFriendlyFirebaseError(err, 'Failed to update order status.'));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const pendingCount = recentOrders.filter(o => o.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AdminNav pendingOrdersCount={pendingCount} />

      {(loadError || actionError) && (
        <div className="mb-8 p-4 bg-red-50 border-2 border-red-600 text-red-800 text-xs font-bold flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{loadError || actionError}</span>
          </div>
          {loadError && (
            <button
              type="button"
              onClick={() => setRetryKey(k => k + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-black text-white font-black uppercase tracking-widest text-[10px]"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          )}
        </div>
      )}

      <div className="flex justify-between items-end mb-10">
        <div>
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">Admin Dashboard</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">Manage your store empire</p>
        </div>
        <div className="flex gap-3">
          <Link 
            to="/admin/orders" 
            className="px-5 py-3 border-2 border-black font-black uppercase tracking-widest text-xs hover:bg-black hover:text-white transition-all flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" /> Manage Orders
          </Link>
          <Link 
            to="/admin/products" 
            className="px-5 py-3 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Product
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-12">
        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex justify-between items-start mb-3">
            <ShoppingCart className="w-7 h-7 text-black" />
            <Link to="/admin/orders" className="text-[10px] font-black uppercase tracking-widest underline hover:text-brand-accent">
              View
            </Link>
          </div>
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Total Orders</p>
          <h3 className="text-3xl font-black">{stats.orders || recentOrders.length}</h3>
          {pendingCount > 0 && (
            <span className="inline-block mt-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 border border-amber-200">
              {pendingCount} Pending
            </span>
          )}
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex justify-between items-start mb-3">
            <Package className="w-7 h-7" />
            <span className="text-[10px] font-black text-green-600 uppercase tracking-widest">Active</span>
          </div>
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Total Products</p>
          <h3 className="text-3xl font-black">{stats.products}</h3>
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex justify-between items-start mb-3">
            <ShoppingBag className="w-7 h-7" />
            <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Live</span>
          </div>
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Categories</p>
          <h3 className="text-3xl font-black">{stats.categories}</h3>
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex justify-between items-start mb-3">
            <Users className="w-7 h-7" />
            <Link to="/admin/users" className="text-[10px] font-black text-gray-400 hover:text-black uppercase tracking-widest underline">Manage</Link>
          </div>
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Total Users</p>
          <h3 className="text-3xl font-black">{stats.users}</h3>
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex justify-between items-start mb-3">
            <Instagram className="w-7 h-7" />
            <Link to="/admin/gallery" className="text-[10px] font-black text-gray-400 hover:text-black uppercase tracking-widest underline">Manage</Link>
          </div>
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Gallery Posts</p>
          <h3 className="text-3xl font-black">{stats.gallery}</h3>
        </div>
      </div>

      {/* Recent Orders Section with Status Changer */}
      <div className="bg-white border-2 border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] mb-12">
        <div className="p-6 border-b-2 border-black flex justify-between items-center bg-gray-50">
          <div>
            <h2 className="text-xl font-black uppercase italic tracking-tighter">Recent Customer Orders</h2>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-0.5">
              Change status directly or view full fulfillment details
            </p>
          </div>
          <Link 
            to="/admin/orders" 
            className="text-xs font-black uppercase tracking-widest flex items-center gap-1.5 hover:text-brand-accent transition-colors underline"
          >
            <span>All Orders ({recentOrders.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-500 font-bold uppercase tracking-widest">
            No customer orders recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black text-[10px] uppercase tracking-[0.2em] font-black text-gray-400 bg-white">
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Items</th>
                  <th className="px-6 py-4">Total</th>
                  <th className="px-6 py-4">Current Status</th>
                  <th className="px-6 py-4">Change Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentOrders.map((order) => {
                  const isUpdating = updatingOrderId === order.id;
                  const normalizedStatus = order.status === 'canceled' ? 'cancelled' : order.status;

                  return (
                    <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-mono text-xs font-black">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-gray-600">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-xs font-bold">
                        {order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'items'}
                      </td>
                      <td className="px-6 py-4 font-black text-sm">
                        {formatPrice(order.total)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 border ${
                          normalizedStatus === 'completed'
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : normalizedStatus === 'cancelled'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {normalizedStatus === 'completed' && <CheckCircle2 className="w-3 h-3 text-green-600" />}
                          {normalizedStatus === 'cancelled' && <XCircle className="w-3 h-3 text-red-600" />}
                          {normalizedStatus === 'pending' && <Clock className="w-3 h-3 text-amber-600" />}
                          {normalizedStatus === 'cancelled' ? 'Canceled' : normalizedStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <select
                            disabled={isUpdating}
                            value={normalizedStatus}
                            onChange={(e) => handleQuickStatusChange(order.id, e.target.value as OrderStatus)}
                            className="text-xs font-black uppercase tracking-wider bg-white border-2 border-black px-2.5 py-1.5 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="pending">Pending</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Canceled</option>
                          </select>

                          {isUpdating && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Products */}
      <div className="bg-white border-2 border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)]">
        <div className="p-6 border-b-2 border-black flex justify-between items-center bg-gray-50">
          <h2 className="text-xl font-black uppercase italic tracking-tighter">Recent Products</h2>
          <Link to="/admin/products" className="text-xs font-bold uppercase tracking-widest underline">View All</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-black text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                <th className="px-6 py-4">Product</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Price</th>
                <th className="px-6 py-4">Stock</th>
                <th className="px-6 py-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-xs font-bold uppercase tracking-widest text-gray-500">
                    Loading products...
                  </td>
                </tr>
              ) : recentProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-xs font-bold uppercase tracking-widest text-gray-500">
                    No products added yet.
                  </td>
                </tr>
              ) : (
                recentProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 overflow-hidden border border-gray-200 shrink-0">
                          {p.images?.[0] && (
                            <img src={p.images[0]} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          )}
                        </div>
                        <span className="text-sm font-bold uppercase tracking-tight">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs uppercase tracking-widest text-gray-500">
                      {getProductCategories(p).join(' • ') || p.category}
                    </td>
                    <td className="px-6 py-4 font-black">{formatPrice(p.price)}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 ${p.stockStatus === 'In Stock' ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'}`}>
                        {p.stockStatus}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <Link to="/admin/products" className="text-xs font-bold uppercase tracking-widest underline">Edit</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

