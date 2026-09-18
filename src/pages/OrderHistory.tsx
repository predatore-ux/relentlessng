import { useState, useEffect } from 'react';
import { formatPrice, formatDate } from '../lib/utils';
import { ShoppingBag, Package, Clock, ChevronRight, ArrowLeft, Download } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { generateInvoicePDF } from '../lib/invoice';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { OrderService } from '../services/storeService';

export default function OrderHistory() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const { settings } = useSettings();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    const unsubscribe = OrderService.subscribeToUserOrders(user.uid, (data) => {
      setOrders(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, navigate]);

  const filteredOrders = statusFilter === 'all' 
    ? orders 
    : orders.filter(order => {
        if (statusFilter === 'cancelled') {
          return order.status === 'cancelled' || order.status === 'canceled';
        }
        return order.status === statusFilter;
      });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
        <div className="flex-1">
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">Order History</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">Track your relentless journey</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
          <div className="flex flex-col gap-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest pl-1">Filter Status</label>
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border-2 border-black px-4 py-3 text-xs font-black uppercase tracking-widest focus:outline-none focus:bg-gray-50 transition-colors min-w-[200px] appearance-none cursor-pointer shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none translate-x-[-2px] translate-y-[-2px] hover:translate-x-0 hover:translate-y-0"
            >
              <option value="all">All Orders</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <Link 
            to="/" 
            className="text-xs font-bold uppercase tracking-widest border-2 border-black px-6 py-3.5 flex items-center justify-center gap-2 hover:bg-black hover:text-white transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none translate-x-[-2px] translate-y-[-2px] hover:translate-x-0 hover:translate-y-0"
          >
            <ArrowLeft className="w-4 h-4" /> Shop
          </Link>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 p-20 text-center">
          <ShoppingBag className="w-16 h-16 mx-auto mb-6 text-gray-300" />
          <h3 className="text-xl font-black uppercase italic tracking-tighter mb-2">
            {statusFilter === 'all' ? 'No Orders Yet' : `No ${statusFilter} Orders`}
          </h3>
          <p className="text-gray-500 text-sm uppercase tracking-widest mb-8">
            {statusFilter === 'all' 
              ? 'Your order history will appear here once you make a purchase.' 
              : `You don't have any orders with status: ${statusFilter}.`}
          </p>
          <Link 
            to="/" 
            className="inline-block px-10 py-4 bg-black text-white font-black uppercase tracking-widest hover:bg-gray-800 transition-colors"
          >
            Shop Now
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredOrders.map((order) => (
            <motion.div 
              key={order.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border-2 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
            >
              <div className="p-6 border-b-2 border-black bg-gray-50 flex flex-col md:flex-row justify-between gap-4">
                <div className="flex flex-wrap gap-8">
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Order ID</p>
                    <p className="text-xs font-mono uppercase">{order.id.slice(0, 8)}...</p>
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
                    <p className="text-[10px] text-gray-400 uppercase tracking-widest font-black mb-1">Status</p>
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 border rounded-xs ${
                      order.status === 'completed' ? 'bg-green-50 text-green-700 border-green-200' : 
                      (order.status === 'cancelled' || order.status === 'canceled') ? 'bg-red-50 text-red-700 border-red-200' : 
                      'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {order.status === 'cancelled' || order.status === 'canceled' ? 'Canceled' : order.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => generateInvoicePDF(order, settings)}
                    className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-black hover:text-brand-accent transition-colors"
                  >
                    <Download className="w-3 h-3" /> Download Invoice
                  </button>
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#25D366]">
                    <Clock className="w-3 h-3" /> WhatsApp Order
                  </div>
                </div>
              </div>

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
                <button className="text-[10px] font-black uppercase tracking-widest flex items-center gap-1 hover:underline">
                  Need Help? Contact Support <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
