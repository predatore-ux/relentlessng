import React, { useState, useEffect, useCallback } from 'react';
import { formatPrice, formatDate } from '../lib/utils';
import { getFriendlyFirebaseError } from '../lib/firebase';
import {
  ShoppingBag,
  Clock,
  ChevronRight,
  ArrowLeft,
  Download,
  Search,
  Truck,
  CheckCircle2,
  Package,
  AlertCircle,
  RefreshCw,
  MessageSquare,
  Mail,
  X
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { generateInvoicePDF } from '../lib/invoice';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { Order, OrderService, getGuestOrderRefs, saveGuestOrderRef } from '../services/storeService';

export default function OrderHistory() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Guest / Order Lookup state
  const [lookupOrderId, setLookupOrderId] = useState('');
  const [lookupContact, setLookupContact] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  // Payment reference submission state
  const [refInputs, setRefInputs] = useState<Record<string, string>>({});
  const [submittingRefId, setSubmittingRefId] = useState<string | null>(null);
  const [refFeedback, setRefFeedback] = useState<Record<string, string>>({});

  // Support Modal State
  const [supportOrder, setSupportOrder] = useState<Order | null>(null);

  const { settings } = useSettings();
  const { user } = useAuth();

  const loadGuestSavedOrders = useCallback(async () => {
    const refs = getGuestOrderRefs();
    if (refs.length === 0) return [];
    const results = await Promise.all(
      refs.map(async (r) => {
        try {
          return await OrderService.getOrderById(r.orderId);
        } catch {
          return null;
        }
      })
    );
    return results.filter((o): o is Order => o !== null);
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    if (!user) {
      try {
        const guestOrders = await loadGuestSavedOrders();
        setOrders(guestOrders);
      } catch (err) {
        setLoadError(getFriendlyFirebaseError(err, 'Unable to load saved guest orders.'));
      } finally {
        setLoading(false);
      }
      return () => {};
    }

    const unsubscribe = OrderService.subscribeToUserOrders(
      user.uid,
      async (userOrders) => {
        const guestOrders = await loadGuestSavedOrders();
        const combinedMap = new Map<string, Order>();
        userOrders.forEach(o => combinedMap.set(o.id, o));
        guestOrders.forEach(o => {
          if (!combinedMap.has(o.id)) combinedMap.set(o.id, o);
        });
        setOrders(Array.from(combinedMap.values()));
        setLoading(false);
        setLoadError('');
      },
      (errMsg) => {
        setLoadError(errMsg);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [user, loadGuestSavedOrders]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let active = true;
    fetchOrders().then((unsub) => {
      if (active && typeof unsub === 'function') {
        unsubscribe = unsub;
      } else if (typeof unsub === 'function') {
        unsub();
      }
    });
    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [fetchOrders]);

  const handleLookupOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    const idTrimmed = lookupOrderId.trim();
    const contactTrimmed = lookupContact.trim().toLowerCase();

    if (!idTrimmed || !contactTrimmed) {
      setLookupError('Please enter both your Order ID and the email or phone used at checkout.');
      return;
    }

    setLookupLoading(true);
    try {
      const found = await OrderService.getOrderById(idTrimmed);
      if (!found) {
        setLookupError('No order found with that ID. Double-check the full Order ID from your confirmation.');
        return;
      }

      const orderEmail = (found.customerEmail || found.shippingAddress?.email || '').toLowerCase();
      const orderPhone = (found.customerPhone || found.shippingAddress?.phone || '').replace(/\D/g, '');
      const enteredDigits = contactTrimmed.replace(/\D/g, '');

      const matchesEmail = orderEmail && orderEmail === contactTrimmed;
      const matchesPhone = orderPhone && enteredDigits.length >= 6 && orderPhone.endsWith(enteredDigits.slice(-7));

      if (!matchesEmail && !matchesPhone && found.userId !== user?.uid) {
        setLookupError('The email or phone number does not match this order.');
        return;
      }

      saveGuestOrderRef(found.id, orderEmail, found.customerPhone || found.shippingAddress?.phone);
      setOrders(prev => (prev.some(o => o.id === found.id) ? prev.map(o => (o.id === found.id ? found : o)) : [found, ...prev]));
      setLookupOrderId('');
      setLookupContact('');
    } catch (err) {
      setLookupError(getFriendlyFirebaseError(err, 'Could not look up this order right now.'));
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmitPaymentRef = async (orderId: string) => {
    const refVal = (refInputs[orderId] || '').trim();
    if (!refVal) return;

    setSubmittingRefId(orderId);
    try {
      await OrderService.submitPaymentReference(orderId, refVal);
      setOrders(prev =>
        prev.map(o =>
          o.id === orderId
            ? { ...o, paymentReference: refVal, paymentStatus: 'awaiting_verification' }
            : o
        )
      );
      setRefFeedback(prev => ({ ...prev, [orderId]: 'Reference submitted for verification!' }));
    } catch (err) {
      setRefFeedback(prev => ({
        ...prev,
        [orderId]: getFriendlyFirebaseError(err, 'Could not submit payment reference.')
      }));
    } finally {
      setSubmittingRefId(null);
    }
  };

  const filteredOrders =
    statusFilter === 'all'
      ? orders
      : orders.filter(order => {
          if (statusFilter === 'cancelled') {
            return order.status === 'cancelled' || order.status === 'canceled';
          }
          return order.status === statusFilter;
        });

  const getStepProgress = (order: Order) => {
    if (order.status === 'cancelled' || order.status === 'canceled' || order.fulfillmentStatus === 'cancelled') {
      return -1;
    }
    if (order.fulfillmentStatus === 'delivered' || order.status === 'completed') return 4;
    if (order.fulfillmentStatus === 'shipped') return 3;
    if (order.fulfillmentStatus === 'packed' || order.paymentStatus === 'verified') return 2;
    return 1;
  };

  const whatsappDigits = (settings?.whatsappNumber || '2348147106292').replace(/\D/g, '');
  const supportEmail = settings?.email || 'relentless.ng25@gmail.com';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
        <div className="flex-1">
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">
            {user ? 'Order History & Tracking' : 'Track Your Order'}
          </h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">
            {user ? 'Track your orders, payment status, and shipments' : 'View recent guest orders or look up an order by ID'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
          <div className="flex flex-col gap-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest pl-1">Filter Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border-2 border-black px-4 py-3 text-xs font-black uppercase tracking-widest focus:outline-none focus:bg-gray-50 transition-colors min-w-[200px] cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
            >
              <option value="all">All Orders</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <Link
            to="/collections/all"
            className="text-xs font-bold uppercase tracking-widest border-2 border-black px-6 py-3.5 flex items-center justify-center gap-2 hover:bg-black hover:text-white transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            <ArrowLeft className="w-4 h-4" /> Shop
          </Link>
        </div>
      </div>

      {/* Order Lookup Bar (for guests & any user checking an order from another device) */}
      <form
        onSubmit={handleLookupOrder}
        className="mb-10 bg-gray-50 border-2 border-black p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
            <Search className="w-4 h-4" /> Look Up Any Order by ID
          </h2>
          {!user && (
            <Link to="/login" className="text-[10px] font-black uppercase tracking-widest underline">
              Have an account? Sign in
            </Link>
          )}
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={lookupOrderId}
            onChange={(e) => setLookupOrderId(e.target.value)}
            placeholder="Full Order ID"
            className="p-3 bg-white border-2 border-black text-xs font-mono font-bold focus:outline-none"
          />
          <input
            type="text"
            value={lookupContact}
            onChange={(e) => setLookupContact(e.target.value)}
            placeholder="Checkout Email or Phone"
            className="p-3 bg-white border-2 border-black text-xs font-bold focus:outline-none"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="py-3 px-6 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-gray-800 disabled:opacity-50"
          >
            {lookupLoading ? 'Searching...' : 'Find Order'}
          </button>
        </div>
        {lookupError && (
          <p className="text-xs font-bold text-red-600 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {lookupError}
          </p>
        )}
      </form>

      {loadError && (
        <div className="mb-8 p-5 bg-red-50 border-2 border-red-300 text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-bold">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchOrders()}
            className="px-4 py-2 bg-black text-white text-xs font-black uppercase tracking-widest flex items-center gap-2 self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 p-16 text-center">
          <ShoppingBag className="w-16 h-16 mx-auto mb-6 text-gray-300" />
          <h3 className="text-xl font-black uppercase italic tracking-tighter mb-2">
            {statusFilter === 'all' ? 'No Orders Found' : `No ${statusFilter} Orders`}
          </h3>
          <p className="text-gray-500 text-sm uppercase tracking-widest mb-8">
            {statusFilter === 'all'
              ? 'Orders placed from this browser or looked up above will appear here.'
              : `You don't have any orders with status: ${statusFilter}.`}
          </p>
          <Link
            to="/collections/all"
            className="inline-block px-10 py-4 bg-black text-white font-black uppercase tracking-widest hover:bg-gray-800 transition-colors"
          >
            Shop Now
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredOrders.map((order) => {
            const step = getStepProgress(order);
            const isCancelled = step === -1;

            return (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white border-2 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
              >
                <div className="p-6 border-b-2 border-black bg-gray-50 flex flex-col md:flex-row justify-between gap-4">
                  <div className="flex flex-wrap gap-6 sm:gap-8">
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Order ID</p>
                      <p className="text-xs font-mono font-bold uppercase">{order.id}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Date</p>
                      <p className="text-xs font-bold uppercase">{formatDate(order.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Total</p>
                      <p className="text-xs font-black">{formatPrice(order.total)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Order Status</p>
                      <span
                        className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 border rounded-xs ${
                          order.status === 'completed'
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : isCancelled
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {isCancelled ? 'Canceled' : order.status}
                      </span>
                    </div>
                    {order.paymentStatus && (
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Payment</p>
                        <span
                          className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 border ${
                            order.paymentStatus === 'verified'
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : order.paymentStatus === 'awaiting_verification'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-gray-100 text-gray-700 border-gray-300'
                          }`}
                        >
                          {order.paymentStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => generateInvoicePDF(order, settings)}
                      className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-black hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> Download Invoice
                    </button>
                  </div>
                </div>

                {/* Shipment Tracking Stepper */}
                {!isCancelled && (
                  <div className="px-6 py-5 border-b border-gray-200 bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                      <span className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5" /> Shipment Progress
                      </span>
                      {order.trackingNumber && (
                        <span className="text-xs font-mono font-bold bg-brand-accent px-2.5 py-1 border border-black">
                          {order.courierName ? `${order.courierName}: ` : 'Tracking: '}
                          {order.trackingNumber}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { n: 1, label: 'Order Placed', icon: Clock },
                        { n: 2, label: 'Confirmed / Packed', icon: Package },
                        { n: 3, label: 'Shipped', icon: Truck },
                        { n: 4, label: 'Delivered', icon: CheckCircle2 }
                      ].map(s => {
                        const active = step >= s.n;
                        const Icon = s.icon;
                        return (
                          <div key={s.n} className="space-y-1.5">
                            <div className={`h-2 w-full ${active ? 'bg-black' : 'bg-gray-200'}`} />
                            <div className={`flex items-center gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${active ? 'text-black' : 'text-gray-400'}`}>
                              <Icon className="w-3 h-3 shrink-0 hidden sm:block" />
                              <span className="truncate">{s.label}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {order.estimatedDelivery && (
                      <p className="text-[11px] font-bold text-gray-500 mt-3">
                        Estimated Delivery: <span className="text-black">{order.estimatedDelivery}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Shipping Address & Bank Transfer Ref Upload (if logged-in owner & unpaid) */}
                {(order.shippingAddress || (user && order.userId === user.uid && order.status === 'pending' && order.paymentMethod === 'bank_transfer' && order.paymentStatus === 'unpaid')) && (
                  <div className="px-6 py-4 bg-gray-50/60 border-b border-gray-100 grid md:grid-cols-2 gap-4 text-xs">
                    {order.shippingAddress && (
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Delivery Address</p>
                        <p className="font-bold">{order.shippingAddress.fullName} • {order.shippingAddress.phone}</p>
                        <p className="text-gray-600">{order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.state}</p>
                        {order.shippingMethod && <p className="text-[11px] text-gray-500 mt-0.5">{order.shippingMethod}</p>}
                      </div>
                    )}

                    {user && order.userId === user.uid && order.status === 'pending' && order.paymentMethod === 'bank_transfer' && order.paymentStatus === 'unpaid' && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Submit Transfer Reference</p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={refInputs[order.id] || ''}
                            onChange={(e) => setRefInputs(prev => ({ ...prev, [order.id]: e.target.value }))}
                            placeholder="Transfer Ref / Sender Name"
                            className="flex-1 p-2 border-2 border-black text-xs font-bold bg-white"
                          />
                          <button
                            type="button"
                            disabled={submittingRefId === order.id}
                            onClick={() => handleSubmitPaymentRef(order.id)}
                            className="px-4 py-2 bg-black text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                          >
                            {submittingRefId === order.id ? 'Saving...' : 'Submit'}
                          </button>
                        </div>
                        {refFeedback[order.id] && (
                          <p className="text-[11px] font-bold text-green-700">{refFeedback[order.id]}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Items */}
                <div className="p-6">
                  <div className="space-y-6">
                    {order.items.map((item: any, idx: number) => (
                      <div key={idx} className="flex gap-4 items-center">
                        <div className="w-16 h-20 bg-gray-100 flex-shrink-0">
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-sm font-black uppercase tracking-tight italic">{item.name}</h4>
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">
                            Size: <span className="font-bold text-black">{item.size}</span>
                            {item.color && (
                              <> • Color: <span className="font-bold text-black">{item.color}</span></>
                            )}
                            {' '}• Qty: <span className="font-bold text-black">{item.quantity}</span>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black">{formatPrice(item.price * item.quantity)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSupportOrder(order)}
                    className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    Need Help? Contact Support <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Support Modal */}
      <AnimatePresence>
        {supportOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSupportOrder(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white border-2 border-black p-6 sm:p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] z-10 space-y-6"
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Order Support</p>
                  <h3 className="text-xl font-black uppercase italic tracking-tighter">
                    Order #{supportOrder.id.slice(0, 10).toUpperCase()}
                  </h3>
                </div>
                <button onClick={() => setSupportOrder(null)} className="p-1.5 hover:bg-gray-100 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed">
                Choose how you'd like to reach our support team about this order. Your Order ID will be pre-filled automatically.
              </p>

              <div className="space-y-3">
                <a
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                    `Hello Relentless.ng Support, I need assistance with Order ID: ${supportOrder.id}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 bg-[#25D366] text-white text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90"
                >
                  <MessageSquare className="w-4 h-4" /> WhatsApp Support
                </a>

                <a
                  href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                    `Support Request — Order ${supportOrder.id.slice(0, 10).toUpperCase()}`
                  )}`}
                  className="w-full py-3.5 px-4 border-2 border-black text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-gray-100"
                >
                  <Mail className="w-4 h-4" /> Email ({supportEmail})
                </a>

                <Link
                  to="/contact"
                  onClick={() => setSupportOrder(null)}
                  className="w-full py-3.5 px-4 bg-black text-white text-xs font-black uppercase tracking-widest flex items-center justify-center"
                >
                  View All Contact Options
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
