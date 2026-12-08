import React, { useState, useEffect } from 'react';
import { useCart, sanitizeCartItem } from '../context/CartContext';
import { formatPrice } from '../lib/utils';
import { getFriendlyFirebaseError, db } from '../lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import {
  Trash2,
  Plus,
  Minus,
  MessageSquare,
  ArrowLeft,
  MapPin,
  Truck,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Download,
  ExternalLink,
  PackageCheck
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import {
  OrderService,
  ProductService,
  PaymentMethod,
  isVariantInStock,
  getVariantStockCount,
  saveGuestOrderRef
} from '../services/storeService';
import { generateInvoicePDF } from '../lib/invoice';

const NIGERIAN_STATES = [
  'Lagos',
  'Abuja (FCT)',
  'Rivers',
  'Ogun',
  'Oyo',
  'Kano',
  'Enugu',
  'Anambra',
  'Delta',
  'Edo',
  'Kaduna',
  'Other State'
];

const FREE_SHIPPING_THRESHOLD = 150000;

export default function Cart() {
  const { items, removeFromCart, updateQuantity, setCartItems, total: subtotal, itemCount, clearCart } = useCart();
  const { settings } = useSettings();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Checkout Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Lagos');
  const [notes, setNotes] = useState('');

  // Shipping & Payment State
  const [shippingMethodId, setShippingMethodId] = useState<'lagos-standard' | 'lagos-express' | 'interstate' | 'pickup'>('lagos-standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [paymentReference, setPaymentReference] = useState('');

  // Submission & Confirmation State
  const [isProcessing, setIsProcessing] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    order: any;
    whatsappUrl: string;
    popupBlocked: boolean;
    cartCleared: boolean;
  } | null>(null);

  // Pre-fill user profile info when logged in
  useEffect(() => {
    if (!user) return;
    setEmail(prev => prev || user.email || '');
    setFullName(prev => prev || user.displayName || '');

    getDoc(doc(db, 'users', user.uid))
      .then(snap => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.displayName) setFullName(prev => prev || data.displayName);
          if (data.phone) setPhone(prev => prev || data.phone);
          if (data.defaultAddress) {
            setAddress(prev => prev || data.defaultAddress.address || '');
            setCity(prev => prev || data.defaultAddress.city || '');
            setState(data.defaultAddress.state || 'Lagos');
          }
        }
      })
      .catch(() => {
        // Non-blocking prefill
      });
  }, [user]);

  // Adjust default shipping method when state changes
  useEffect(() => {
    if (state === 'Lagos') {
      if (shippingMethodId === 'interstate') setShippingMethodId('lagos-standard');
    } else {
      if (shippingMethodId === 'lagos-standard' || shippingMethodId === 'lagos-express') {
        setShippingMethodId('interstate');
      }
      if (paymentMethod === 'pay_on_delivery') {
        setPaymentMethod('bank_transfer');
      }
    }
  }, [state, shippingMethodId, paymentMethod]);

  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;

  const shippingOptions = [
    ...(state === 'Lagos'
      ? [
          {
            id: 'lagos-standard' as const,
            label: 'Lagos Standard Delivery (1–2 days)',
            fee: qualifiesForFreeShipping ? 0 : 3500
          },
          {
            id: 'lagos-express' as const,
            label: 'Lagos Same-Day Express',
            fee: 6000
          }
        ]
      : [
          {
            id: 'interstate' as const,
            label: 'Nationwide Interstate Delivery (3–5 days)',
            fee: qualifiesForFreeShipping ? 0 : 6500
          }
        ]),
    {
      id: 'pickup' as const,
      label: 'Lagos Store Pickup (Lekki)',
      fee: 0
    }
  ];

  const selectedShipping = shippingOptions.find(o => o.id === shippingMethodId) || shippingOptions[0];
  const shippingFee = selectedShipping?.fee || 0;
  const grandTotal = subtotal + shippingFee;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      setFormError('Please provide your full name, email address, and phone number.');
      return;
    }

    if (shippingMethodId !== 'pickup' && (!address.trim() || !city.trim())) {
      setFormError('Please enter your street delivery address and city.');
      return;
    }

    if (items.length > 8) {
      setFormError('Maximum 8 distinct line items per order. Please split larger orders.');
      return;
    }

    setIsProcessing(true);
    try {
      // Re-verify live product prices, stock, and variants prior to creating the order
      const sanitizedItems = items.map(sanitizeCartItem);
      const verifiedItems = [];
      let priceAdjusted = false;

      for (const item of sanitizedItems) {
        const liveProduct = await ProductService.getProduct(item.id);
        if (!liveProduct) {
          setFormError(`"${item.name}" is no longer available in our catalog.`);
          setIsProcessing(false);
          return;
        }
        if (!isVariantInStock(liveProduct, item.size, item.color)) {
          setFormError(`"${liveProduct.name}" (${item.size}${item.color ? ` / ${item.color}` : ''}) is currently out of stock.`);
          setIsProcessing(false);
          return;
        }
        const availQty = getVariantStockCount(liveProduct, item.size, item.color);
        if (availQty !== null && item.quantity > availQty) {
          setFormError(`Only ${availQty} unit${availQty === 1 ? '' : 's'} of "${liveProduct.name}" (${item.size}${item.color ? ` / ${item.color}` : ''}) left in stock.`);
          setIsProcessing(false);
          return;
        }
        if (liveProduct.price !== item.price || liveProduct.name !== item.name) {
          priceAdjusted = true;
        }
        verifiedItems.push(
          sanitizeCartItem({
            ...item,
            name: liveProduct.name,
            price: liveProduct.price,
            image: liveProduct.images?.[0] || item.image || ''
          })
        );
      }

      if (priceAdjusted) {
        setCartItems(verifiedItems);
        setFormError('One or more product prices were updated to match the latest catalog. Please review your new total and click Place Order again.');
        setIsProcessing(false);
        return;
      }

      const verifiedSubtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const verifiedShippingFee =
        shippingMethodId === 'pickup'
          ? 0
          : shippingMethodId === 'lagos-express'
          ? 6000
          : verifiedSubtotal >= FREE_SHIPPING_THRESHOLD
          ? 0
          : state === 'Lagos'
          ? 3500
          : 6500;
      const verifiedTotal = verifiedSubtotal + verifiedShippingFee;

      const now = new Date();
      const guestLookupCode = `REL-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      const shippingAddress = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: shippingMethodId === 'pickup' ? 'Store Pickup — Lekki, Lagos' : address.trim(),
        city: shippingMethodId === 'pickup' ? 'Lagos' : city.trim(),
        state,
        ...(notes.trim() ? { notes: notes.trim() } : {})
      };

      const paymentStatus =
        paymentMethod === 'bank_transfer' && paymentReference.trim()
          ? 'awaiting_verification'
          : 'unpaid';

      const orderPayload: any = {
        userId: user ? user.uid : 'guest',
        isGuest: !user,
        items: verifiedItems,
        subtotal: verifiedSubtotal,
        shippingFee: verifiedShippingFee,
        total: verifiedTotal,
        status: 'pending',
        paymentMethod,
        paymentStatus,
        ...(paymentReference.trim() ? { paymentReference: paymentReference.trim() } : {}),
        fulfillmentStatus: 'processing',
        shippingMethod: selectedShipping.label,
        shippingAddress,
        customerName: shippingAddress.fullName,
        customerEmail: shippingAddress.email,
        customerPhone: shippingAddress.phone,
        guestLookupCode
      };

      const orderId = await OrderService.placeOrder(orderPayload);

      if (!user) {
        saveGuestOrderRef(orderId, shippingAddress.email, shippingAddress.phone);
      }

      const fullOrder = {
        id: orderId,
        ...orderPayload,
        createdAt: now
      };

      // Generate PDF Invoice
      try {
        generateInvoicePDF(fullOrder, settings);
      } catch (pdfErr) {
        console.warn('Invoice PDF could not auto-download:', pdfErr);
      }

      // Build WhatsApp Message
      let message = `Hello Relentless.ng,\n\n`;
      message += `I've placed an order (Order ID: ${orderId.substring(0, 10).toUpperCase()})\n`;
      message += `Customer: ${shippingAddress.fullName} (${shippingAddress.phone})\n`;
      message += `Delivery: ${shippingAddress.address}, ${shippingAddress.city}, ${shippingAddress.state}\n`;
      message += `Shipping: ${selectedShipping.label} (${shippingFee === 0 ? 'Free' : formatPrice(shippingFee)})\n\n`;
      message += `*Order Summary:*\n`;
      items.forEach(item => {
        const details = [item.size, item.color ? `Color: ${item.color}` : ''].filter(Boolean).join(', ');
        message += `- ${item.name} (${details}) x${item.quantity} — ${formatPrice(item.price * item.quantity)}\n`;
      });
      message += `\n*Subtotal:* ${formatPrice(subtotal)}\n`;
      message += `*Shipping:* ${shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}\n`;
      message += `*Grand Total: ${formatPrice(grandTotal)}*\n\n`;
      message += `Payment Method: ${
        paymentMethod === 'bank_transfer'
          ? 'Bank Transfer'
          : paymentMethod === 'pay_on_delivery'
          ? 'Pay on Delivery'
          : 'WhatsApp Confirmation'
      }\n`;
      if (paymentReference.trim()) {
        message += `Transfer Reference: ${paymentReference.trim()}\n`;
      }
      if (settings?.bankName && paymentMethod === 'bank_transfer' && !paymentReference.trim()) {
        message += `I will transfer to ${settings.bankName} (${settings.accountNumber}).\n`;
      }
      message += `\nPlease confirm receipt of my order. Thank you!`;

      const encodedMessage = encodeURIComponent(message);
      const whatsappUrl = `https://wa.me/${settings?.whatsappNumber?.replace(/\D/g, '') || '2348147106292'}?text=${encodedMessage}`;

      // Try opening WhatsApp; ONLY clear cart automatically if the window actually opened
      const popup = window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      const popupBlocked = !popup;

      if (!popupBlocked) {
        clearCart();
      }

      setConfirmedOrder({
        order: fullOrder,
        whatsappUrl,
        popupBlocked,
        cartCleared: !popupBlocked
      });
    } catch (error) {
      console.error('Error placing order:', error);
      setFormError(getFriendlyFirebaseError(error, 'Failed to save your order. Your cart has NOT been cleared — please try again.'));
    } finally {
      setIsProcessing(false);
    }
  };

  if (confirmedOrder) {
    const { order, whatsappUrl, popupBlocked, cartCleared } = confirmedOrder;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border-2 border-black p-8 sm:p-12 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] space-y-8">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-green-600 text-white rounded-full flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-green-700">Order Recorded</p>
              <h1 className="text-3xl sm:text-4xl font-black uppercase italic tracking-tighter">
                Order #{order.id.slice(0, 10).toUpperCase()}
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                Save your Order ID <span className="font-mono font-bold text-black">{order.id}</span> to track shipment & payment status anytime.
              </p>
            </div>
          </div>

          {popupBlocked && !cartCleared && (
            <div className="p-4 bg-amber-50 border-2 border-amber-400 text-amber-900 text-xs font-bold flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
              <div>
                <p className="uppercase tracking-wider font-black">WhatsApp Popup Was Blocked by Browser</p>
                <p className="mt-1 font-medium">
                  Your order has been safely saved and your cart was preserved. Click the green WhatsApp button below to complete your handoff directly.
                </p>
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-6 p-5 bg-gray-50 border border-gray-200 text-xs">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Deliver To</p>
              <p className="font-black uppercase">{order.shippingAddress?.fullName}</p>
              <p className="text-gray-600">{order.shippingAddress?.address}</p>
              <p className="text-gray-600">{order.shippingAddress?.city}, {order.shippingAddress?.state}</p>
              <p className="text-gray-600 mt-1">{order.shippingAddress?.phone}</p>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">Summary</p>
              <p className="font-bold">Method: {order.shippingMethod}</p>
              <p className="font-bold">Payment: {String(order.paymentMethod).replace(/_/g, ' ').toUpperCase()}</p>
              {order.paymentReference && <p className="font-mono text-[11px]">Ref: {order.paymentReference}</p>}
              <p className="text-base font-black mt-2">Total: {formatPrice(order.total)}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (!cartCleared) {
                  clearCart();
                  setConfirmedOrder(prev => prev ? { ...prev, cartCleared: true, popupBlocked: false } : null);
                }
              }}
              className="flex-1 py-4 px-6 bg-[#25D366] text-white font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              <MessageSquare className="w-4 h-4" />
              Open WhatsApp to Complete
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={() => generateInvoicePDF(order, settings)}
              className="py-4 px-6 border-2 border-black font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-gray-100"
            >
              <Download className="w-4 h-4" /> Invoice PDF
            </button>

            <button
              type="button"
              onClick={() => {
                if (!cartCleared) clearCart();
                navigate('/orders');
              }}
              className="py-4 px-6 bg-black text-white font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-gray-800"
            >
              <PackageCheck className="w-4 h-4" /> Track Order
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-4">
        <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-4">Your Cart is Empty</h1>
        <p className="text-gray-500 mb-8">Looks like you haven't added anything to your cart yet.</p>
        <Link
          to="/collections/all"
          className="px-10 py-4 bg-black text-white font-black uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" /> Back to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-12">Checkout & Cart</h1>

      <form onSubmit={handleCheckoutSubmit} className="grid lg:grid-cols-3 gap-12 lg:gap-16">
        {/* Left Column: Items + Delivery + Payment */}
        <div className="lg:col-span-2 space-y-10">
          {/* Items List */}
          <div className="space-y-6">
            <h2 className="text-sm font-black uppercase tracking-[0.2em] border-b-2 border-black pb-3">
              1. Cart Items ({itemCount})
            </h2>
            {items.map((item) => (
              <div key={`${item.id}-${item.size}-${item.color || 'default'}`} className="flex gap-6 pb-6 border-b border-gray-100">
                <Link to={`/product/${item.id}`} className="w-24 sm:w-32 h-32 sm:h-40 bg-gray-100 flex-shrink-0 overflow-hidden">
                  <img src={item.image} alt={item.name} className="w-full h-full object-cover hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                </Link>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-base sm:text-lg font-black uppercase tracking-tight italic">
                        <Link to={`/product/${item.id}`}>{item.name}</Link>
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id, item.size, item.color)}
                        className="text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-gray-500 mt-1 uppercase tracking-widest">
                      <span>Size: <span className="font-bold text-black">{item.size}</span></span>
                      {item.color && (
                        <>
                          <span>•</span>
                          <span>Color: <span className="font-bold text-black">{item.color}</span></span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-end">
                    <div className="flex items-center border-2 border-black rounded-sm">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.size, item.quantity - 1, item.color)}
                        className="p-2 hover:bg-gray-100"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-10 text-center font-black">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.size, item.quantity + 1, item.color)}
                        className="p-2 hover:bg-gray-100"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Price</p>
                      <p className="text-lg sm:text-xl font-black">{formatPrice(item.price * item.quantity)}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Delivery Address */}
          <div className="bg-white border-2 border-black p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-6">
            <h2 className="text-sm font-black uppercase tracking-[0.2em] flex items-center gap-2">
              <MapPin className="w-4 h-4" /> 2. Contact & Delivery Details
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Chidi Okafor"
                  className="w-full p-3.5 border-2 border-black text-xs font-bold focus:outline-none focus:bg-gray-50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest">Phone / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full p-3.5 border-2 border-black text-xs font-bold focus:outline-none focus:bg-gray-50"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="athlete@example.com"
                  className="w-full p-3.5 border-2 border-black text-xs font-bold focus:outline-none focus:bg-gray-50"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest">State *</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full p-3.5 border-2 border-black text-xs font-bold bg-white focus:outline-none"
                >
                  {NIGERIAN_STATES.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {shippingMethodId !== 'pickup' && (
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest">Street Address *</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House number, street, landmark"
                    className="w-full p-3.5 border-2 border-black text-xs font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest">City / LGA *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Lekki / Ikeja / Wuse"
                    className="w-full p-3.5 border-2 border-black text-xs font-bold focus:outline-none focus:bg-gray-50"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest">Delivery Notes (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Estate gate code, preferred delivery window..."
                className="w-full p-3.5 border-2 border-gray-200 text-xs font-medium focus:border-black focus:outline-none"
              />
            </div>
          </div>

          {/* Shipping Method */}
          <div className="bg-white border-2 border-black p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-black uppercase tracking-[0.2em] flex items-center gap-2">
                <Truck className="w-4 h-4" /> 3. Shipping Method
              </h2>
              {qualifiesForFreeShipping && (
                <span className="text-[10px] font-black uppercase bg-brand-accent px-2 py-1">
                  Free Standard Unlocked
                </span>
              )}
            </div>

            <div className="space-y-3">
              {shippingOptions.map(opt => (
                <label
                  key={opt.id}
                  className={`flex items-center justify-between p-4 border-2 cursor-pointer transition-colors ${
                    shippingMethodId === opt.id ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-black'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={shippingMethodId === opt.id}
                      onChange={() => setShippingMethodId(opt.id)}
                      className="accent-black w-4 h-4"
                    />
                    <span className="text-xs font-black uppercase tracking-wider">{opt.label}</span>
                  </div>
                  <span className="text-xs font-black">
                    {opt.fee === 0 ? 'FREE' : formatPrice(opt.fee)}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Payment Method & Verification */}
          <div className="bg-white border-2 border-black p-6 sm:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-5">
            <h2 className="text-sm font-black uppercase tracking-[0.2em] flex items-center gap-2">
              <CreditCard className="w-4 h-4" /> 4. Payment & Verification
            </h2>

            <div className="grid sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('bank_transfer')}
                className={`p-3.5 border-2 text-xs font-black uppercase tracking-wider text-left transition-all ${
                  paymentMethod === 'bank_transfer' ? 'border-black bg-black text-white' : 'border-gray-200 hover:border-black'
                }`}
              >
                Bank Transfer
              </button>
              <button
                type="button"
                disabled={state !== 'Lagos'}
                onClick={() => setPaymentMethod('pay_on_delivery')}
                className={`p-3.5 border-2 text-xs font-black uppercase tracking-wider text-left transition-all ${
                  paymentMethod === 'pay_on_delivery' ? 'border-black bg-black text-white' : 'border-gray-200 hover:border-black'
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                Pay on Delivery {state !== 'Lagos' ? '(Lagos Only)' : ''}
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('whatsapp')}
                className={`p-3.5 border-2 text-xs font-black uppercase tracking-wider text-left transition-all ${
                  paymentMethod === 'whatsapp' ? 'border-black bg-black text-white' : 'border-gray-200 hover:border-black'
                }`}
              >
                Confirm via WhatsApp
              </button>
            </div>

            {paymentMethod === 'bank_transfer' && (
              <div className="p-4 bg-gray-50 border border-gray-300 space-y-4">
                {settings?.bankName && settings?.accountNumber ? (
                  <div className="text-xs space-y-1">
                    <p className="font-black uppercase tracking-widest text-gray-500">Official Transfer Account</p>
                    <p className="font-black text-sm">{settings.bankName} — {settings.accountNumber}</p>
                    <p className="font-bold text-gray-700">Account Name: {settings.accountName || 'Relentless.ng'}</p>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-gray-600">
                    Transfer account details will also be included on your invoice & WhatsApp order chat.
                  </p>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest">
                    Transfer Reference / Sender Name (Optional — submit now or later)
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. NIP/1234567890 or Sender Name"
                    className="w-full p-3 bg-white border-2 border-black text-xs font-bold focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="bg-gray-50 p-8 border-2 border-black sticky top-24 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <h2 className="text-xl font-black uppercase italic tracking-tighter mb-6">Order Summary</h2>

            <div className="space-y-4 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 uppercase tracking-widest">Subtotal ({itemCount} items)</span>
                <span className="font-bold">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 uppercase tracking-widest">Shipping ({state})</span>
                <span className={`font-bold uppercase ${shippingFee === 0 ? 'text-green-600' : 'text-black'}`}>
                  {shippingFee === 0 ? 'FREE' : formatPrice(shippingFee)}
                </span>
              </div>
              {!qualifiesForFreeShipping && (
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">
                  Add {formatPrice(FREE_SHIPPING_THRESHOLD - subtotal)} more for free standard shipping.
                </p>
              )}
              <div className="pt-4 border-t-2 border-black flex justify-between items-center">
                <span className="text-lg font-black uppercase italic tracking-tighter">Total</span>
                <span className="text-2xl font-black">{formatPrice(grandTotal)}</span>
              </div>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border-2 border-red-300 text-red-700 text-xs font-bold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isProcessing}
              className="w-full py-5 bg-[#25D366] text-white font-bold uppercase tracking-widest flex items-center justify-center gap-3 hover:opacity-90 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isProcessing ? (
                <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <MessageSquare className="w-5 h-5" /> Place Order & WhatsApp
                </>
              )}
            </button>

            <div className="mt-6 space-y-3">
              <div className="flex items-center gap-3 text-[10px] text-gray-600 uppercase tracking-widest font-bold">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                {user ? 'Saved to your account & invoice generated' : 'Guest checkout — order ID saved for tracking'}
              </div>
              <p className="text-[10px] text-gray-400 leading-relaxed uppercase tracking-widest">
                Your order is saved securely before WhatsApp opens, so your items are never lost if a popup is blocked.
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
