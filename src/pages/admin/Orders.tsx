import { useState, useEffect } from 'react';
import { formatPrice, formatDate } from '../../lib/utils';
import { 
  ShoppingCart, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Download, 
  Trash2, 
  AlertCircle, 
  ChevronDown, 
  Loader2,
  RefreshCw,
  ExternalLink,
  DollarSign
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateInvoicePDF } from '../../lib/invoice';
import { useSettings } from '../../context/SettingsContext';
import { OrderService, Order, OrderStatus } from '../../services/storeService';
import AdminNav from '../../components/AdminNav';

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'cancelled'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const { settings } = useSettings();

  useEffect(() => {
    const unsubscribe = OrderService.subscribeToAllOrders((data) => {
      setOrders(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    setFeedbackMessage(null);

    try {
      await OrderService.updateOrderStatus(orderId, newStatus);
      const readable = newStatus === 'cancelled' ? 'Canceled' : newStatus.charAt(0).toUpperCase() + newStatus.slice(1);
      setFeedbackMessage({
        type: 'success',
        text: `Order #${orderId.slice(0, 8).toUpperCase()} marked as ${readable}.`
      });

      // Clear toast after 4 seconds
      setTimeout(() => {
        setFeedbackMessage(prev => (prev?.text.includes(orderId.slice(0, 8).toUpperCase()) ? null : prev));
      }, 4000);
    } catch (err: any) {
      console.error('Failed to update order status:', err);
      setFeedbackMessage({
        type: 'error',
        text: 'Failed to update order status. Please check your permissions or network.'
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!window.confirm(`Are you sure you want to delete order #${orderId.slice(0, 8).toUpperCase()}? This cannot be undone.`)) {
      return;
    }

    try {
      await OrderService.deleteOrder(orderId);
      setFeedbackMessage({
        type: 'success',
        text: `Order #${orderId.slice(0, 8).toUpperCase()} deleted.`
      });
    } catch (err: any) {
      console.error('Failed to delete order:', err);
      setFeedbackMessage({
        type: 'error',
        text: 'Failed to delete order.'
      });
    }
  };

  // Metrics
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(o => o.status === 'pending');
  const completedOrders = orders.filter(o => o.status === 'completed');
  const cancelledOrders = orders.filter(o => o.status === 'cancelled' || o.status === 'canceled');
  const totalRevenue = completedOrders.reduce((acc, o) => acc + (o.total || 0), 0);

  // Filtering
  const filteredOrders = orders.filter(order => {
    const isCancelled = order.status === 'cancelled' || order.status === 'canceled';
    if (statusFilter === 'pending' && order.status !== 'pending') return false;
    if (statusFilter === 'completed' && order.status !== 'completed') return false;
    if (statusFilter === 'cancelled' && !isCancelled) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchId = order.id?.toLowerCase().includes(q);
      const matchUser = order.userId?.toLowerCase().includes(q);
      const matchCustomer = order.customerName?.toLowerCase().includes(q);
      const matchItem = order.items?.some(i => i.name?.toLowerCase().includes(q));
      return matchId || matchUser || matchCustomer || matchItem;
    }

    return true;
  });

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 border border-green-300 text-xs font-black uppercase tracking-wider rounded-xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
            <span>Completed</span>
          </span>
        );
      case 'cancelled':
      case 'canceled':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-700 border border-red-300 text-xs font-black uppercase tracking-wider rounded-xs">
            <XCircle className="w-3.5 h-3.5 text-red-600" />
            <span>Canceled</span>
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-800 border border-amber-300 text-xs font-black uppercase tracking-wider rounded-xs">
            <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
            <span>Pending</span>
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AdminNav pendingOrdersCount={pendingOrders.length} />

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">Order Management</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">
            Review customer purchases and update order fulfillment status
          </p>
        </div>
      </div>

      {/* Notification Toast */}
      <AnimatePresence>
        {feedbackMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`mb-6 p-4 border-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider ${
              feedbackMessage.type === 'success'
                ? 'bg-green-50 border-green-600 text-green-800'
                : 'bg-red-50 border-red-600 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{feedbackMessage.text}</span>
            </div>
            <button
              onClick={() => setFeedbackMessage(null)}
              className="text-xs uppercase font-black tracking-widest underline hover:opacity-75"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 mb-10">
        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Total Orders</p>
          <h3 className="text-2xl sm:text-3xl font-black">{totalOrders}</h3>
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden">
          <div className="flex justify-between items-start">
            <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Pending Orders</p>
            {pendingOrders.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            )}
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-amber-600">{pendingOrders.length}</h3>
          <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider">Awaiting fulfillment</p>
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Completed</p>
          <h3 className="text-2xl sm:text-3xl font-black text-green-600">{completedOrders.length}</h3>
          <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider">Delivered & verified</p>
        </div>

        <div className="bg-white border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
          <p className="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-1">Completed Sales</p>
          <h3 className="text-2xl sm:text-3xl font-black">{formatPrice(totalRevenue)}</h3>
          <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider">{completedOrders.length} paid orders</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border-2 border-black p-4 sm:p-6 mb-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: `All (${totalOrders})` },
              { key: 'pending', label: `Pending (${pendingOrders.length})` },
              { key: 'completed', label: `Completed (${completedOrders.length})` },
              { key: 'cancelled', label: `Canceled (${cancelledOrders.length})` },
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key as any)}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider border-2 transition-all ${
                  statusFilter === tab.key
                    ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-black'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID or item name..."
              className="w-full pl-9 pr-4 py-2 border-2 border-gray-300 text-xs font-medium focus:border-black focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-black font-bold"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="p-16 text-center font-black uppercase tracking-widest text-sm flex items-center justify-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading Store Orders...</span>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-gray-50 border-2 border-dashed border-gray-300 p-16 text-center">
          <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <h3 className="text-xl font-black uppercase italic tracking-tighter mb-2">No Orders Found</h3>
          <p className="text-gray-500 text-xs uppercase tracking-widest">
            {searchQuery ? 'No orders match your search criteria.' : `No orders currently marked as ${statusFilter}.`}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredOrders.map((order) => {
            const isUpdating = updatingOrderId === order.id;
            const normalizedStatus: OrderStatus = order.status === 'canceled' ? 'cancelled' : order.status;

            return (
              <div
                key={order.id}
                className="bg-white border-2 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
              >
                {/* Order Header */}
                <div className="p-5 sm:p-6 bg-gray-50 border-b-2 border-black flex flex-col lg:flex-row justify-between lg:items-center gap-4">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black">Order ID</p>
                      <p className="text-xs font-mono font-bold uppercase tracking-wider">{order.id}</p>
                    </div>

                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black">Date Placed</p>
                      <p className="text-xs font-bold text-gray-800">{formatDate(order.createdAt)}</p>
                    </div>

                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black">Total Amount</p>
                      <p className="text-sm font-black text-black">{formatPrice(order.total)}</p>
                    </div>

                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-0.5">Current Status</p>
                      {getStatusBadge(normalizedStatus)}
                    </div>
                  </div>

                  {/* Status Action Controls */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-gray-200">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Change Status:
                      </span>
                      
                      <div className="inline-flex rounded-sm shadow-xs border-2 border-black overflow-hidden bg-white">
                        <button
                          type="button"
                          disabled={isUpdating || normalizedStatus === 'pending'}
                          onClick={() => handleStatusChange(order.id, 'pending')}
                          className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition-colors border-r border-black flex items-center gap-1 ${
                            normalizedStatus === 'pending'
                              ? 'bg-amber-400 text-black'
                              : 'bg-white text-gray-700 hover:bg-amber-50'
                          } disabled:opacity-50`}
                          title="Mark order as pending"
                        >
                          <Clock className="w-3 h-3" />
                          <span>Pending</span>
                        </button>

                        <button
                          type="button"
                          disabled={isUpdating || normalizedStatus === 'completed'}
                          onClick={() => handleStatusChange(order.id, 'completed')}
                          className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition-colors border-r border-black flex items-center gap-1 ${
                            normalizedStatus === 'completed'
                              ? 'bg-green-600 text-white'
                              : 'bg-white text-gray-700 hover:bg-green-50'
                          } disabled:opacity-50`}
                          title="Mark order as completed"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Completed</span>
                        </button>

                        <button
                          type="button"
                          disabled={isUpdating || normalizedStatus === 'cancelled'}
                          onClick={() => handleStatusChange(order.id, 'cancelled')}
                          className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider transition-colors flex items-center gap-1 ${
                            normalizedStatus === 'cancelled'
                              ? 'bg-red-600 text-white'
                              : 'bg-white text-gray-700 hover:bg-red-50'
                          } disabled:opacity-50`}
                          title="Mark order as canceled"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Canceled</span>
                        </button>
                      </div>

                      {isUpdating && (
                        <Loader2 className="w-4 h-4 animate-spin text-black" />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => generateInvoicePDF(order, settings)}
                        className="p-2 border border-gray-300 hover:border-black hover:bg-black hover:text-white transition-all rounded-xs"
                        title="Download Invoice PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(order.id)}
                        className="p-2 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-all rounded-xs"
                        title="Delete Order Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Items Detail */}
                <div className="p-5 sm:p-6">
                  <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-4">
                    Order Items ({order.items?.length || 0})
                  </p>

                  <div className="divide-y divide-gray-100">
                    {order.items?.map((item: any, idx: number) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-14 h-16 object-cover border border-gray-200 bg-gray-50 shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-14 h-16 bg-gray-100 border border-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-400 shrink-0">
                              IMG
                            </div>
                          )}

                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-black uppercase tracking-tight truncate">
                              {item.name}
                            </h4>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-gray-500 font-medium">
                              <span className="font-bold text-black border border-gray-200 px-1.5 py-0.2">
                                Size: {item.size}
                              </span>
                              {item.color && (
                                <span className="font-bold text-black border border-gray-200 px-1.5 py-0.2">
                                  Color: {item.color}
                                </span>
                              )}
                              <span>Qty: <strong className="text-black">{item.quantity}</strong></span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-xs text-gray-400 uppercase tracking-widest">
                            {formatPrice(item.price)} each
                          </p>
                          <p className="text-xs sm:text-sm font-black text-black">
                            {formatPrice(item.price * item.quantity)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {order.userId && (
                    <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap justify-between items-center text-[10px] text-gray-400 font-mono">
                      <span>Customer UID: {order.userId}</span>
                      {order.updatedAt && (
                        <span>Last Updated: {formatDate(order.updatedAt)}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
