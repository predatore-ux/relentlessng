import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ProductService, ReviewService } from '../services/storeService';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../lib/utils';
import { getColorHex, isLightColor } from '../lib/colors';
import { useCart } from '../context/CartContext';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, ShoppingBag, Check, AlertCircle, Star, MessageSquare, User as UserIcon, X } from 'lucide-react';
import ProductCard from '../components/ProductCard';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState<any>(null);
  const [relatedProducts, setRelatedProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [error, setError] = useState('');

  // Review State
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  useEffect(() => {
    async function fetchProduct() {
      if (!id) return;
      setLoading(true);
      try {
        const prod = await ProductService.getProduct(id);
        if (prod) {
          setProduct(prod);
          if (prod.colors && prod.colors.length > 0) {
            setSelectedColor(prod.colors[0]);
          } else {
            setSelectedColor('');
          }
          // Fetch related products
          const related = await ProductService.getProductsByCategory(prod.category);
          setRelatedProducts(related.filter(d => d.id !== id).slice(0, 4));
        } else {
          navigate('/');
        }
      } catch (err) {
        console.error('Error fetching product details:', err);
      } finally {
        setLoading(false);
      }
    }

    fetchProduct();
    window.scrollTo(0, 0);
  }, [id, navigate]);

  // Fetch Reviews
  useEffect(() => {
    if (!id) return;
    const unsubscribe = ReviewService.subscribeToProductReviews(id, (data) => {
      setReviews(data);
    });
    return () => unsubscribe();
  }, [id]);

  const handleAddToCart = () => {
    if (!selectedSize) {
      setError('Please select a size');
      return;
    }
    if (product.colors && product.colors.length > 0 && !selectedColor) {
      setError('Please select a colour');
      return;
    }
    setError('');
    setIsAdding(true);
    
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.images[0],
      size: selectedSize,
      color: selectedColor || undefined,
      quantity: 1
    });

    setTimeout(() => {
      setIsAdding(false);
    }, 1500);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!reviewComment.trim()) return;

    setIsSubmittingReview(true);
    try {
      await ReviewService.addReview({
        productId: id || '',
        userId: user.uid,
        userName: user.displayName || 'Anonymous User',
        rating: reviewRating,
        comment: reviewComment
      });
      setReviewComment('');
      setReviewRating(5);
    } catch (err) {
      console.error('Error submission review:', err);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
      </div>
    );
  }

  if (!product) return null;

  const isOutOfStock = product.stockStatus === 'Out of Stock';

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-16">
          {/* Image Gallery */}
          <div className="space-y-4">
            <div 
              className="aspect-[3/4] bg-gray-100 relative overflow-hidden cursor-zoom-in group"
              onClick={() => setIsZoomed(true)}
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={currentImageIndex}
                  src={product.images[currentImageIndex]}
                  alt={product.name}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
              </AnimatePresence>
              
              {product.images.length > 1 && (
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex(prev => (prev === 0 ? product.images.length - 1 : prev - 1));
                    }}
                    className="p-2 bg-white/80 backdrop-blur-sm rounded-full hover:bg-white transition-colors"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex(prev => (prev === product.images.length - 1 ? 0 : prev + 1));
                    }}
                    className="p-2 bg-white/80 backdrop-blur-sm rounded-full hover:bg-white transition-colors"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-5 gap-2">
              {product.images.map((img: string, idx: number) => (
                <button
                  key={idx}
                  onClick={() => setCurrentImageIndex(idx)}
                  className={`aspect-square bg-gray-100 border-2 transition-all ${currentImageIndex === idx ? 'border-black' : 'border-transparent'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          </div>

          {/* Zoom Modal */}
          <AnimatePresence>
            {isZoomed && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsZoomed(false)}
                  className="absolute inset-0 bg-black/95 backdrop-blur-md cursor-zoom-out"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="relative max-w-5xl w-full aspect-[3/4] md:aspect-auto md:h-[90vh] flex items-center justify-center"
                >
                  <img 
                    src={product.images[currentImageIndex]} 
                    alt={product.name} 
                    className="max-w-full max-h-full object-contain shadow-2xl"
                    referrerPolicy="no-referrer"
                  />
                  <button 
                    onClick={() => setIsZoomed(false)}
                    className="absolute top-0 right-0 m-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
                  >
                    <X className="w-8 h-8" />
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Product Info */}
          <div className="flex flex-col">
            <div className="mb-8">
              <p className="text-xs font-black uppercase tracking-[0.3em] text-gray-400 mb-2">{product.category}</p>
              <h1 className="text-4xl font-black tracking-tighter italic uppercase mb-4">{product.name}</h1>
              <p className="text-2xl font-black">{formatPrice(product.price)}</p>
            </div>

            <div className="prose prose-sm mb-8 text-gray-600 leading-relaxed">
              <p>{product.description}</p>
            </div>

            {/* Colour Selector */}
            {product.colors && product.colors.length > 0 && (
              <div className="mb-8">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-bold uppercase tracking-widest">
                    Select Colour: <span className="font-black text-black">{selectedColor || 'Choose a colour'}</span>
                  </span>
                  <span className="text-xs text-gray-500 uppercase tracking-widest">
                    {product.colors.length} {product.colors.length === 1 ? 'option' : 'options'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {product.colors.map((colorName: string) => {
                    const hex = getColorHex(colorName);
                    const light = isLightColor(hex);
                    const isSelected = selectedColor === colorName;
                    return (
                      <button
                        key={colorName}
                        type="button"
                        onClick={() => {
                          setSelectedColor(colorName);
                          setError('');
                        }}
                        disabled={isOutOfStock}
                        className={`px-3.5 py-2.5 flex items-center gap-2.5 border-2 text-xs font-bold transition-all ${
                          isSelected 
                            ? 'border-black bg-black text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                            : 'border-gray-200 hover:border-black text-gray-900 bg-white'
                        } ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <span 
                          className={`w-4 h-4 rounded-full inline-block shrink-0 ${
                            light ? 'border border-gray-300' : 'border border-white ring-1 ring-black/10'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                        <span>{colorName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-bold uppercase tracking-widest">Select Size</span>
                <button className="text-xs text-gray-500 underline uppercase tracking-widest">Size Guide</button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {product.sizes.map((size: string) => (
                  <button
                    key={size}
                    onClick={() => {
                      setSelectedSize(size);
                      setError('');
                    }}
                    disabled={isOutOfStock}
                    className={`py-3.5 sm:py-4 text-sm font-bold border-2 transition-all ${
                      selectedSize === size 
                        ? 'bg-black text-white border-black' 
                        : 'border-gray-200 hover:border-black'
                    } ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {size}
                  </button>
                ))}
              </div>
              {error && (
                <p className="mt-2 text-red-600 text-xs font-bold flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {error}
                </p>
              )}
            </div>

            {/* Add to Cart */}
            <button
              onClick={handleAddToCart}
              disabled={isOutOfStock || isAdding}
              className={`w-full py-5 flex items-center justify-center gap-3 font-black uppercase tracking-[0.2em] transition-all transform active:scale-95 ${
                isOutOfStock 
                  ? 'bg-gray-200 text-gray-500 cursor-not-allowed' 
                  : isAdding 
                    ? 'bg-green-600 text-white' 
                    : 'bg-black text-white hover:bg-gray-800'
              }`}
            >
              {isOutOfStock ? (
                'Out of Stock'
              ) : isAdding ? (
                <>
                  <Check className="w-5 h-5" /> Added to Cart
                </>
              ) : (
                <>
                  <ShoppingBag className="w-5 h-5" /> Add to Cart
                </>
              )}
            </button>

            {/* Product Meta */}
            <div className="mt-12 pt-12 border-t border-gray-100 space-y-4">
              <div className="flex items-center gap-4 text-sm">
                <span className="font-bold uppercase tracking-widest w-24">SKU:</span>
                <span className="text-gray-500">{product.sku}</span>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className="font-bold uppercase tracking-widest w-24">Category:</span>
                <span className="text-gray-500">{product.category}</span>
              </div>
              {product.colors && product.colors.length > 0 && (
                <div className="flex items-center gap-4 text-sm">
                  <span className="font-bold uppercase tracking-widest w-24">Colours:</span>
                  <span className="text-gray-500">{product.colors.join(', ')}</span>
                </div>
              )}
              <div className="flex items-center gap-4 text-sm">
                <span className="font-bold uppercase tracking-widest w-24">Shipping:</span>
                <span className="text-gray-500">Nationwide delivery within 3-5 days</span>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="mt-32 border-t border-gray-100 pt-16">
          <div className="grid lg:grid-cols-3 gap-16">
            {/* Review Summary & Form */}
            <div className="space-y-8">
              <div>
                <h3 className="text-2xl font-black uppercase italic tracking-tighter mb-2">Customer Reviews</h3>
                <div className="flex items-center gap-4">
                  <div className="flex text-brand-accent bg-black px-2 py-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < Math.round(reviews.reduce((acc, r) => acc + r.rating, 0) / (reviews.length || 1)) ? 'fill-current' : 'text-gray-600'}`} />
                    ))}
                  </div>
                  <span className="text-sm font-bold uppercase tracking-widest text-gray-500">
                    {reviews.length} Reviews
                  </span>
                </div>
              </div>

              {user ? (
                <form onSubmit={handleSubmitReview} className="space-y-4 bg-gray-50 p-6 border border-gray-100">
                  <h4 className="text-sm font-black uppercase tracking-widest">Write a Review</h4>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className={`p-1 transition-colors ${reviewRating >= star ? 'text-brand-ink' : 'text-gray-300'}`}
                      >
                        <Star className={`w-6 h-6 ${reviewRating >= star ? 'fill-current' : ''}`} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your thoughts on this product..."
                    className="w-full p-4 border-2 border-gray-200 font-medium text-sm focus:outline-none focus:border-black h-32 bg-white"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingReview}
                    className="w-full py-3 bg-black text-white font-bold uppercase tracking-widest hover:bg-gray-800 transition-all disabled:opacity-50"
                  >
                    {isSubmittingReview ? 'Submitting...' : 'Post Review'}
                  </button>
                </form>
              ) : (
                <div className="bg-gray-50 p-6 border border-gray-100 text-center">
                  <p className="text-sm text-gray-500 mb-4 font-medium">Please log in to leave a review.</p>
                  <button
                    onClick={() => navigate('/login')}
                    className="px-6 py-2 border-2 border-black font-bold uppercase tracking-widest text-xs hover:bg-black hover:text-white transition-all"
                  >
                    Login
                  </button>
                </div>
              )}
            </div>

            {/* Reviews List */}
            <div className="lg:col-span-2 space-y-8">
              {reviews.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                  <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
                  <p className="font-bold uppercase tracking-widest text-xs">No reviews yet. Be the first!</p>
                </div>
              ) : (
                <div className="space-y-8">
                  {reviews.map((review) => (
                    <div key={review.id} className="pb-8 border-b border-gray-100">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                            <UserIcon className="w-5 h-5 text-gray-400" />
                          </div>
                          <div>
                            <p className="text-sm font-black uppercase tracking-tight">{review.userName}</p>
                            <div className="flex text-brand-ink">
                              {[...Array(5)].map((_, i) => (
                                <Star key={i} className={`w-3 h-3 ${i < review.rating ? 'fill-current' : 'text-gray-200'}`} />
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {review.createdAt?.toDate().toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed font-medium">
                        {review.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-32">
            <h3 className="text-2xl font-black tracking-tighter italic uppercase mb-12">You Might Also Like</h3>
            <div className="editorial-grid">
              {relatedProducts.map(p => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
