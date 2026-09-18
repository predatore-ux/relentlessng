import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import ProductCard from '../components/ProductCard';
import { motion } from 'motion/react';
import { Filter, SlidersHorizontal, ArrowLeft } from 'lucide-react';

export default function CategoryPage() {
  const { categoryName } = useParams();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Format category name for display (e.g., gym-wear -> Gym Wear)
  const displayTitle = categoryName
    ? categoryName.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
    : 'Products';

  useEffect(() => {
    setLoading(true);
    // In Firestore, we store categories exactly as selected in the admin (e.g., "Gym Wear")
    // The URL might be "gym-wear", so we need to match it.
    // For simplicity, we'll try to match the display title or the raw name.
    
    const q = query(
      collection(db, 'products'),
      where('category', '==', displayTitle),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [displayTitle]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest mb-4 hover:opacity-70 transition-opacity">
            <ArrowLeft className="w-3 h-3" /> Back to Home
          </Link>
          <h1 className="text-4xl xs:text-5xl sm:text-6xl font-black uppercase italic tracking-tighter leading-none">
            {displayTitle}
          </h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-4">
            Showing {products.length} Relentless Pieces
          </p>
        </div>
        
        <div className="w-full md:w-auto grid grid-cols-2 md:flex gap-3 sm:gap-4">
          <button className="flex items-center justify-center gap-2 px-4 sm:px-6 py-3.5 border-2 border-black text-[10px] font-black uppercase tracking-widest hover:bg-black hover:text-white transition-all">
            <Filter className="w-4 h-4" /> Filter
          </button>
          <button className="flex items-center justify-center gap-2 px-4 sm:px-6 py-3.5 border-2 border-black text-[10px] font-black uppercase tracking-widest hover:bg-black hover:text-white transition-all">
            <SlidersHorizontal className="w-4 h-4" /> Sort By
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 p-20 text-center">
          <h3 className="text-xl font-black uppercase italic tracking-tighter mb-2">No Products Found</h3>
          <p className="text-gray-500 text-sm uppercase tracking-widest mb-8">We're currently restocking this category. Check back soon!</p>
          <Link 
            to="/" 
            className="inline-block px-10 py-4 bg-black text-white font-black uppercase tracking-widest hover:bg-gray-800 transition-colors"
          >
            Explore All
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 sm:gap-x-8 gap-y-10 sm:gap-y-16">
          {products.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </div>
      )}

      {/* SEO / Content Section */}
      <div className="mt-24 pt-24 border-t-2 border-black">
        <div className="max-w-3xl">
          <h2 className="text-3xl font-black uppercase italic tracking-tighter mb-6">Engineered for the {displayTitle}</h2>
          <p className="text-gray-600 leading-relaxed font-medium">
            Our {displayTitle} collection is designed with the relentless athlete in mind. 
            Every stitch, fabric choice, and cut is optimized for performance, durability, and a bold aesthetic that makes a statement. 
            Whether you're hitting the gym or the streets, Relentless.ng ensures you perform at your peak without compromising on style.
          </p>
        </div>
      </div>
    </div>
  );
}
