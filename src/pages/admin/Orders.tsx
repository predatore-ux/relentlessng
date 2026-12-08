import { useState, useEffect } from 'react';
import { formatPrice, formatDate } from '../../lib/utils';
import { getFriendlyFirebaseError } from '../../lib/firebase';
import { 
  ShoppingCart, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Download, 
  Trash2, 
  AlertCircle, 
  Loader2,
  RefreshCw,
  Truck,
  MapPin,
  CreditCard,
  Save,
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateInvoicePDF } from '../../lib/invoice';
import { useSettings } from '../../context/SettingsContext';
import {
  OrderService,
  Order,
  OrderStatus,
  PaymentStatus,
  FulfillmentStatus
} from '../../services/storeService';
import AdminNav from '../../components/AdminNav';

interface TrackingDraft {
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  courierName: string;
  trackingNumber: string;
  estimatedDelivery: string;
}

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'cancelled'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [savingLogisticsId, setSavingLogisticsId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, TrackingDraft>>({});
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const { settings } = useSettings();

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const unsubscribe = OrderService.subscribeToAllOrders(
      (data) => {
        setOrders(data);
        setLoading(false);
        setLoadError('');
      },
      (msg) => {
        setLoadError(msg);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [retryKey]);

  const getDraft = (order: Order): TrackingDraft => {
    if (drafts[order.id]) return drafts[order.id];
    return {
      paymentStatus: (order.paymentStatus as PaymentStatus) || 'unpaid',
      fulfillmentStatus: (order.fulfillmentStatus as FulfillmentStatus) || (order.status === 'completed' ? 'delivered' : order.status === 'cancelled' || order.status === 'canceled' ? 'cancelled' : 'processing'),
      courierName: order.courierName || '',
      trackingNumber: order.trackingNumber || '',
      estimatedDelivery: order.estimatedDelivery || ''
    };
  };

  const updateDraft = (order: Order, patch: Partial<TrackingDraft>) => {
    setDrafts(prev => ({
      ...prev,
      [order.id]: {
        ...getDraft(order),
        ...patch
      }
    }));
  };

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

      setTimeout(() => {
        setFeedbackMessage(prev => (prev?.text.includes(orderId.slice(0, 8).toUpperCase()) ? null : prev));
      }, 4000);
    } catch (err: any) {
      console.error('Failed to update order status:', err);
      setFeedbackMessage({
        type: 'error',
        text: getFriendlyFirebaseError(err, 'Failed to update order status.')
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSaveLogistics = async (order: Order) => {
    const draft = getDraft(order);
    setSavingLogisticsId(order.id);
    setFeedbackMessage(null);

    try {
      const updates: Partial<Order> = {
        paymentStatus: draft.paymentStatus,
        fulfillmentStatus: draft.fulfillmentStatus,
        courierName: draft.courierName.trim(),
        trackingNumber: draft.trackingNumber.trim(),
        estimatedDelivery: draft.estimatedDelivery.trim(),
      };
      if (draft.fulfillmentStatus === 'delivered' && order.status !== 'completed') {
        updates.status = 'completed';
      } else if (draft.fulfillmentStatus === 'cancelled' && order.status !== 'cancelled') {
        updates.status = 'cancelled';
      }

      await OrderService.updateOrderAdmin(order.id, updates);
      setFeedbackMessage({
        type: 'success',
        text: `Tracking & payment updated for #${order.id.slice(0, 8).toUpperCase()}.`
      });
    } catch (err) {
      console.error('Failed to update logistics:', err);
      setFeedbackMessage({
        type: 'error',
        text: getFriendlyFirebaseError(err, 'Failed to save payment & shipping details.')
      });
    } finally {
      setSavingLogisticsId(null);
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
        text: getFriendlyFirebaseError(err, 'Failed to delete order.')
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
      const matchCustomer = order.customerName?.toLowerCase().includes(q) || order.shippingAddress?.fullName?.toLowerCase().includes(q);
      const matchEmail = order.customerEmail?.toLowerCase().includes(q) || order.shippingAddress?.email?.toLowerCase().includes(q);
      const matchPhone = order.customerPhone?.toLowerCase().includes(q) || order.shippingAddress?.phone?.toLowerCase().includes(q);
      const matchTracking = order.trackingNumber?.toLowerCase().includes(q);
      const matchItem = order.items?.some(i => i.name?.toLowerCase().includes(q));
      return matchId || matchUser || matchCustomer || matchEmail || matchPhone || matchTracking || matchItem;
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
            Verify payments, assign shipment tracking, and update fulfillment status
          </p>
        </div>
      </div>

      {/* Load Error Banner */}
      {loadError && (
        <div className="mb-6 p-4 bg-red-50 border-2 border-red-600 text-red-800 flex flex-wrap items-center justify-between gap-4 text-xs font-bold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRetryKey(k => k + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-black text-white font-black uppercase tracking-widest text-[10px]"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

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
          <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider">Delivered &amp; verified</p>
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
              placeholder="Search Order ID, customer, tracking, or item..."
              className="w-full pl-9 pr-14 py-2 border-2 border-gray-300 text-xs font-medium focus:border-black focus:outline-none"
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
        <div className="space-y-8">
          {filteredOrders.map((order) => {
            const isUpdating = updatingOrderId === order.id;
            const isSavingLogistics = savingLogisticsId === order.id;
            const normalizedStatus: OrderStatus = order.status === 'canceled' ? 'cancelled' : order.status;
            const draft = getDraft(order);
            const customerName = order.shippingAddress?.fullName || order.customerName;
            const customerPhone = order.shippingAddress?.phone || order.customerPhone;
            const customerEmail = order.shippingAddress?.email || order.customerEmail;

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
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-mono font-bold uppercase tracking-wider">{order.id}</p>
                        {(order.isGuest || order.userId === 'guest') && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 bg-gray-200 text-gray-800">Guest</span>
                        )}
                      </div>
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
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-0.5">Order Status</p>
                      {getStatusBadge(normalizedStatus)}
                    </div>
                  </div>

                  {/* Status Action Controls */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-gray-200">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Status:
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
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Canceled</span>
                        </button>
                      </div>

                      {isUpdating && <Loader2 className="w-4 h-4 animate-spin text-black" />}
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

                {/* Customer, Shipping & Payment Info */}
                <div className="px-5 sm:px-6 py-4 bg-white border-b border-gray-100 grid md:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1">
                      <UserIcon className="w-3 h-3" /> Customer
                    </p>
                    <p className="font-bold text-black">{customerName || 'Store Customer'}</p>
                    {customerPhone && <p className="text-gray-600 font-medium">{customerPhone}</p>}
                    {customerEmail && <p className="text-gray-500 text-[11px]">{customerEmail}</p>}
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Delivery Address
                    </p>
                    {order.shippingAddress ? (
                      <>
                        <p className="font-medium text-gray-800">{order.shippingAddress.address}</p>
                        <p className="text-gray-600">{order.shippingAddress.city}, {order.shippingAddress.state}</p>
                      </>
                    ) : (
                      <p className="text-gray-400 italic">No address recorded</p>
                    )}
                    {order.shippingMethod && (
                      <p className="text-[10px] font-bold uppercase text-gray-500">Method: {order.shippingMethod}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1">
                      <CreditCard className="w-3 h-3" /> Payment &amp; Totals
                    </p>
                    <p className="font-bold text-black uppercase">
                      {(order.paymentMethod || 'whatsapp').replace(/_/g, ' ')}
                    </p>
                    {order.paymentReference && (
                      <p className="text-[11px] font-mono bg-gray-100 px-2 py-0.5 inline-block border border-gray-300">
                        Ref: {order.paymentReference}
                      </p>
                    )}
                    <p className="text-[11px] text-gray-500">
                      Subtotal: {formatPrice(order.subtotal ?? order.total)} • Shipping: {formatPrice(order.shippingFee ?? 0)}
                    </p>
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

                  {/* Admin Payment Verification & Shipment Tracking Controls */}
                  <div className="mt-6 pt-5 border-t-2 border-dashed border-gray-200 bg-gray-50 p-4 space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-black flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" /> Payment Verification &amp; Shipment Tracking
                    </p>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">Payment Status</label>
                        <select
                          value={draft.paymentStatus}
                          onChange={(e) => updateDraft(order, { paymentStatus: e.target.value as PaymentStatus })}
                          className="w-full px-2.5 py-2 border-2 border-black bg-white text-xs font-bold focus:outline-none"
                        >
                          <option value="unpaid">Unpaid</option>
                          <option value="awaiting_verification">Awaiting Verification</option>
                          <option value="verified">Verified</option>
                          <option value="failed">Failed</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">Fulfillment Stage</label>
                        <select
                          value={draft.fulfillmentStatus}
                          onChange={(e) => updateDraft(order, { fulfillmentStatus: e.target.value as FulfillmentStatus })}
                          className="w-full px-2.5 py-2 border-2 border-black bg-white text-xs font-bold focus:outline-none"
                        >
                          <option value="processing">Processing</option>
                          <option value="packed">Packed</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">Courier / Rider</label>
                        <input
                          type="text"
                          value={draft.courierName}
                          onChange={(e) => updateDraft(order, { courierName: e.target.value })}
                          placeholder="e.g. GIG Logistics"
                          className="w-full px-2.5 py-2 border border-gray-300 bg-white text-xs font-medium focus:border-black focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">Tracking Number</label>
                        <input
                          type="text"
                          value={draft.trackingNumber}
                          onChange={(e) => updateDraft(order, { trackingNumber: e.target.value })}
                          placeholder="e.g. GIG-992841"
                          className="w-full px-2.5 py-2 border border-gray-300 bg-white text-xs font-mono focus:border-black focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">Est. Delivery</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={draft.estimatedDelivery}
                            onChange={(e) => updateDraft(order, { estimatedDelivery: e.target.value })}
                            placeholder="1–3 days"
                            className="w-full px-2.5 py-2 border border-gray-300 bg-white text-xs font-medium focus:border-black focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={isSavingLogistics}
                            onClick={() => handleSaveLogistics(order)}
                            className="px-3 py-2 bg-black text-white text-[10px] font-black uppercase tracking-widest hover:bg-gray-800 disabled:opacity-50 shrink-0 flex items-center gap-1"
                            title="Save Payment & Tracking"
                          >
                            {isSavingLogistics ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {order.userId && (
                    <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap justify-between items-center text-[10px] text-gray-400 font-mono">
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
