import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/utils';
import { Trash2, Plus, Minus, MessageSquare, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { OrderService } from '../services/storeService';
import { generateInvoicePDF } from '../lib/invoice';

export default function Cart() {
  const { items, removeFromCart, updateQuantity, total, itemCount, clearCart } = useCart();
  const { settings } = useSettings();
  const { user } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const navigate = useNavigate();

  const handleWhatsAppOrder = async () => {
    setIsProcessing(true);
    try {
      let orderId = 'GUEST-' + Math.random().toString(36).substring(7).toUpperCase();
      let now = new Date();
      
      // 1. Record order in Firestore if logged in
      if (user) {
        orderId = await OrderService.placeOrder({
          userId: user.uid,
          items: items,
          total: total,
          status: 'pending'
        });
      }

      // 2. Generate PDF
      generateInvoicePDF({ id: orderId, items, total, createdAt: now, userId: user?.uid }, settings);

      // 3. Prepare WhatsApp message
      let message = `Hello Relentless.ng,\n\n`;
      message += `I've just placed an order (Order ID: ${orderId.substring(0, 8).toUpperCase()})\n`;
      message += `I've also downloaded my Invoice PDF.\n\n`;
      message += `*Order Summary:*\n`;
      
      items.forEach(item => {
        const details = [item.size, item.color ? `Color: ${item.color}` : ''].filter(Boolean).join(', ');
        message += `- ${item.name} (${details}) x${item.quantity}\n`;
      });

      message += `\n*Total: ${formatPrice(total)}*\n\n`;
      
      if (settings?.bankName) {
        message += `I will proceed with payment to ${settings.bankName} (${settings.accountNumber}).\n\n`;
      }
      
      message += `Please confirm receipt of my order. Thank you!`;

      const encodedMessage = encodeURIComponent(message);
      const whatsappUrl = `https://wa.me/${settings?.whatsappNumber?.replace(/\D/g, '') || '2348147106292'}?text=${encodedMessage}`;
      
      // 4. Clear cart and redirect
      clearCart();
      window.open(whatsappUrl, '_blank');
      navigate('/orders');
    } catch (error) {
      console.error('Error placing order:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-4">
        <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-4">Your Cart is Empty</h1>
        <p className="text-gray-500 mb-8">Looks like you haven't added anything to your cart yet.</p>
        <Link 
          to="/" 
          className="px-10 py-4 bg-black text-white font-black uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" /> Back to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-black uppercase italic tracking-tighter mb-12">Shopping Cart</h1>

      <div className="grid lg:grid-cols-3 gap-16">
        {/* Items List */}
        <div className="lg:col-span-2 space-y-8">
          {items.map((item) => (
            <div key={`${item.id}-${item.size}-${item.color || 'default'}`} className="flex gap-6 pb-8 border-b border-gray-100">
              <Link to={`/product/${item.id}`} className="w-32 h-40 bg-gray-100 flex-shrink-0 overflow-hidden">
                <img src={item.image} alt={item.name} className="w-full h-full object-cover hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
              </Link>
              
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="text-lg font-black uppercase tracking-tight italic">
                      <Link to={`/product/${item.id}`}>{item.name}</Link>
                    </h3>
                    <button 
                      onClick={() => removeFromCart(item.id, item.size, item.color)}
                      className="text-gray-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-1 uppercase tracking-widest">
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
                      onClick={() => updateQuantity(item.id, item.size, item.quantity - 1, item.color)}
                      className="p-2 hover:bg-gray-100"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center font-black">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, item.size, item.quantity + 1, item.color)}
                      className="p-2 hover:bg-gray-100"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Price</p>
                    <p className="text-xl font-black">{formatPrice(item.price * item.quantity)}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="bg-gray-50 p-8 sticky top-24">
            <h2 className="text-xl font-black uppercase italic tracking-tighter mb-6">Order Summary</h2>
            
            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 uppercase tracking-widest">Subtotal ({itemCount} items)</span>
                <span className="font-bold">{formatPrice(total)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 uppercase tracking-widest">Shipping</span>
                <span className="text-green-600 font-bold uppercase">Calculated at checkout</span>
              </div>
              <div className="pt-4 border-t border-gray-200 flex justify-between items-center">
                <span className="text-lg font-black uppercase italic tracking-tighter">Total</span>
                <span className="text-2xl font-black">{formatPrice(total)}</span>
              </div>
            </div>

            <button 
              onClick={handleWhatsAppOrder}
              disabled={isProcessing}
              className="w-full py-5 bg-[#25D366] text-white font-bold uppercase tracking-widest flex items-center justify-center gap-3 hover:opacity-90 transition-all group disabled:opacity-50"
            >
              {isProcessing ? (
                <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <MessageSquare className="w-5 h-5" /> Order via WhatsApp
                </>
              )}
            </button>
            
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-3 text-[10px] text-gray-500 uppercase tracking-widest">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                Secure checkout via WhatsApp
              </div>
              <p className="text-[10px] text-gray-400 leading-relaxed uppercase tracking-widest">
                By clicking "Order via WhatsApp", you will be redirected to our official WhatsApp line to complete your payment and provide delivery details.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
