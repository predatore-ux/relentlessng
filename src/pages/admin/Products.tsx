import React, { useState, useEffect, useRef } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage, getFriendlyFirebaseError } from '../../lib/firebase';
import { Plus, Edit2, Trash2, X, Image as ImageIcon, Check, AlertCircle, Upload, Loader2, Star, Link as LinkIcon, Palette, Layers } from 'lucide-react';
import { formatPrice, generateSKU, compressImageToBase64 } from '../../lib/utils';
import { POPULAR_COLORS, getColorHex, isLightColor } from '../../lib/colors';
import { PRODUCT_CATEGORIES, getProductCategories, getVariantKey, getTotalAvailableVariants } from '../../services/storeService';
import { motion, AnimatePresence } from 'motion/react';
import AdminNav from '../../components/AdminNav';

export default function AdminProducts() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  // Image Upload & Form State
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [customColorInput, setCustomColorInput] = useState('');
  const [trackVariantStock, setTrackVariantStock] = useState(false);
  const [bulkStockInput, setBulkStockInput] = useState('10');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    description: '',
    categories: ['Gym Wear'] as string[],
    stockStatus: 'In Stock',
    images: [] as string[],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Black', 'Heather Gray', 'White'] as string[],
    variantStock: {} as Record<string, number>
  });

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setProducts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        setLoading(false);
        setLoadError('');
      },
      (error) => {
        console.error('Admin products listener error:', error);
        setLoadError(getFriendlyFirebaseError(error, 'Failed to load inventory.'));
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      price: '',
      description: '',
      categories: ['Gym Wear'],
      stockStatus: 'In Stock',
      images: [],
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Black', 'Heather Gray', 'White'],
      variantStock: {}
    });
    setTrackVariantStock(false);
    setBulkStockInput('10');
    setEditingProduct(null);
    setUploadError(null);
    setSubmitError(null);
    setUrlInput('');
    setShowUrlInput(false);
    setUploading(false);
    setCustomColorInput('');
  };

  const handleOpenModal = (product: any = null) => {
    if (product) {
      setEditingProduct(product);
      const cats = getProductCategories(product);
      const hasVarStock = product.variantStock && Object.keys(product.variantStock).length > 0;
      setTrackVariantStock(Boolean(hasVarStock));
      setFormData({
        name: product.name,
        price: product.price.toString(),
        description: product.description,
        categories: cats.length > 0 ? cats : ['Gym Wear'],
        stockStatus: product.stockStatus,
        images: Array.isArray(product.images) ? product.images : [],
        sizes: product.sizes || ['S', 'M', 'L', 'XL'],
        colors: Array.isArray(product.colors) && product.colors.length > 0 ? product.colors : ['Black'],
        variantStock: hasVarStock ? { ...product.variantStock } : {}
      });
    } else {
      resetForm();
    }
    setUploadError(null);
    setSubmitError(null);
    setCustomColorInput('');
    setIsModalOpen(true);
  };

  const toggleCategory = (cat: string) => {
    setFormData(prev => {
      const exists = prev.categories.includes(cat);
      if (exists && prev.categories.length === 1) return prev; // Keep at least 1 category
      return {
        ...prev,
        categories: exists ? prev.categories.filter(c => c !== cat) : [...prev.categories, cat]
      };
    });
  };

  const setVariantQuantity = (size: string, color: string | undefined, val: number) => {
    const key = getVariantKey(size, color);
    const safeVal = Math.max(0, Math.floor(isNaN(val) ? 0 : val));
    setFormData(prev => ({
      ...prev,
      variantStock: {
        ...prev.variantStock,
        [key]: safeVal
      }
    }));
  };

  const applyBulkVariantStock = () => {
    const val = Math.max(0, Math.floor(parseInt(bulkStockInput, 10) || 0));
    const activeColors = formData.colors.length > 0 ? formData.colors : [undefined as any];
    const next: Record<string, number> = {};
    formData.sizes.forEach(sz => {
      activeColors.forEach(col => {
        next[getVariantKey(sz, col)] = val;
      });
    });
    setFormData(prev => ({ ...prev, variantStock: next }));
  };

  const toggleColor = (colorName: string) => {
    setFormData(prev => {
      const exists = prev.colors.some(c => c.toLowerCase() === colorName.toLowerCase());
      return {
        ...prev,
        colors: exists
          ? prev.colors.filter(c => c.toLowerCase() !== colorName.toLowerCase())
          : [...prev.colors, colorName]
      };
    });
  };

  const handleAddCustomColor = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customColorInput.trim();
    if (!trimmed) return;
    if (!formData.colors.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      setFormData(prev => ({
        ...prev,
        colors: [...prev.colors, trimmed]
      }));
    }
    setCustomColorInput('');
  };

  const handleRemoveColor = (colorName: string) => {
    setFormData(prev => ({
      ...prev,
      colors: prev.colors.filter(c => c.toLowerCase() !== colorName.toLowerCase())
    }));
  };

  // Process and optimize uploaded image files
  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
    
    if (fileArray.length === 0) {
      setUploadError('Please select valid image files (PNG, JPG, WebP).');
      return;
    }

    setUploadError(null);
    setUploading(true);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      setUploadStatus(`Optimizing image ${i + 1} of ${fileArray.length}...`);

      try {
        // Step 1: Immediately compress to web-ready JPEG (<100ms)
        const compressedBase64 = await compressImageToBase64(file, 900, 0.75);

        // Add to images state immediately so the admin sees the preview with zero delay
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, compressedBase64]
        }));

        // Step 2: In parallel, attempt background upload to Firebase Storage with a 2-second timeout
        try {
          const storageRef = ref(storage, `products/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
          const uploadPromise = new Promise<string>((resolve, reject) => {
            const task = uploadBytesResumable(storageRef, file);
            task.on(
              'state_changed',
              null,
              (err) => reject(err),
              async () => {
                const url = await getDownloadURL(task.snapshot.ref);
                resolve(url);
              }
            );
          });

          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Storage timeout')), 2200)
          );

          const liveUrl = await Promise.race([uploadPromise, timeoutPromise]);
          if (liveUrl) {
            // Upgrade the base64 URL to the hosted storage URL
            setFormData(prev => ({
              ...prev,
              images: prev.images.map(img => img === compressedBase64 ? liveUrl : img)
            }));
          }
        } catch {
          // If storage upload fails or times out, the high-quality compressed base64 is already safely set!
        }
      } catch (err) {
        console.error('Error optimizing image:', err);
        setUploadError('Could not process some image files. Please try a different photo.');
      }
    }

    setUploading(false);
    setUploadStatus('');

    // Reset the file input so selecting the same file again works
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleAddUrlImage = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('data:image/')) {
      setUploadError('Please enter a valid image URL starting with http:// or https://');
      return;
    }

    setFormData(prev => ({
      ...prev,
      images: [...prev.images, trimmed]
    }));
    setUrlInput('');
    setShowUrlInput(false);
    setUploadError(null);
  };

  const handleRemoveImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const handleSetCover = (index: number) => {
    if (index === 0) return;
    setFormData(prev => {
      const selected = prev.images[index];
      const rest = prev.images.filter((_, i) => i !== index);
      return { ...prev, images: [selected, ...rest] };
    });
  };

  const toggleSize = (size: string) => {
    setFormData(prev => ({
      ...prev,
      sizes: prev.sizes.includes(size) 
        ? prev.sizes.filter(s => s !== size) 
        : [...prev.sizes, size]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validImages = formData.images.filter(img => img && img.trim() !== '');
    if (validImages.length === 0) {
      setSubmitError('Please upload or add at least one product image.');
      return;
    }

    if (formData.sizes.length === 0) {
      setSubmitError('Please select at least one available size.');
      return;
    }

    if (formData.categories.length === 0) {
      setSubmitError('Please select at least one category.');
      return;
    }

    const priceNum = parseFloat(formData.price);
    if (isNaN(priceNum) || priceNum <= 0) {
      setSubmitError('Please enter a valid price greater than 0.');
      return;
    }

    const cleanColors = formData.colors
      .map(c => c.trim())
      .filter(c => c.length > 0);
    const activeColors = cleanColors.length > 0 ? cleanColors : ['Black'];

    const cleanCategories: string[] = Array.from(new Set<string>(formData.categories.map(c => c.trim()).filter(Boolean)));
    const primaryCategory: string = cleanCategories[0] || 'Gym Wear';

    let cleanVariantStock: Record<string, number> = {};
    let effectiveStockStatus = formData.stockStatus;

    if (trackVariantStock) {
      let totalUnits = 0;
      formData.sizes.forEach(size => {
        activeColors.forEach(color => {
          const key = getVariantKey(size, color);
          const raw = formData.variantStock[key];
          const qty = typeof raw === 'number' && !isNaN(raw) ? Math.max(0, Math.floor(raw)) : 0;
          cleanVariantStock[key] = qty;
          totalUnits += qty;
        });
      });
      effectiveStockStatus = totalUnits > 0 ? 'In Stock' : 'Out of Stock';
    }

    const productData = {
      name: formData.name.trim(),
      price: priceNum,
      description: formData.description.trim(),
      category: primaryCategory,
      categories: cleanCategories,
      stockStatus: effectiveStockStatus,
      images: validImages,
      sizes: formData.sizes,
      colors: activeColors,
      variantStock: cleanVariantStock,
      sku: editingProduct ? editingProduct.sku : generateSKU(formData.name, primaryCategory),
      createdAt: editingProduct ? editingProduct.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      setIsSubmitting(true);
      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), productData);
      } else {
        await addDoc(collection(db, 'products'), productData);
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error('Error saving product:', err);
      setSubmitError(getFriendlyFirebaseError(err, 'Failed to save product. Please check your admin permissions or internet connection.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        await deleteDoc(doc(db, 'products', id));
      } catch (err) {
        console.error(err);
        setLoadError(getFriendlyFirebaseError(err, 'Failed to delete product.'));
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AdminNav />

      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-12">
        <div>
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">Inventory</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">Manage products, multi-categories &amp; variant stock</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="px-8 py-4 bg-black text-white font-black uppercase tracking-widest hover:bg-gray-800 transition-all flex items-center justify-center gap-2 shadow-[8px_8px_0px_0px_rgba(0,0,0,0.2)] active:shadow-none active:translate-x-1 active:translate-y-1"
        >
          <Plus className="w-5 h-5" /> Add New Product
        </button>
      </div>

      {loadError && (
        <div className="mb-8 p-4 bg-red-50 border-2 border-red-600 text-red-700 text-xs font-bold flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button type="button" onClick={() => setLoadError('')} className="underline uppercase font-black">Dismiss</button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center font-bold uppercase tracking-widest animate-pulse">Loading Inventory...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {products.map((product) => {
            const categories = getProductCategories(product);
            const totalVariants = getTotalAvailableVariants(product);

            return (
              <div key={product.id} className="bg-white border-2 border-black p-6 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] flex flex-col">
                <div className="aspect-[3/4] bg-gray-100 mb-6 relative overflow-hidden">
                  {product.images?.[0] ? (
                    <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-bold uppercase text-gray-400">No Image</div>
                  )}
                  <div className="absolute top-4 left-4 flex flex-col gap-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 ${product.stockStatus === 'In Stock' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
                      {product.stockStatus}
                    </span>
                    {totalVariants !== null && (
                      <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 bg-black text-white">
                        {totalVariants} Units Tracked
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="flex-1">
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <h3 className="text-xl font-black uppercase italic tracking-tighter">{product.name}</h3>
                    <p className="font-black text-lg shrink-0">{formatPrice(product.price)}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 mb-3">
                    {categories.map((cat) => (
                      <span key={cat} className="text-[9px] font-black uppercase tracking-widest bg-gray-100 border border-gray-300 px-2 py-0.5 text-gray-700">
                        {cat}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400 line-clamp-2 mb-5">{product.description}</p>
                  
                  <div className="flex flex-wrap gap-1 mb-3">
                    {(product.sizes || []).map((s: string) => (
                      <span key={s} className="text-[10px] font-bold border border-gray-200 px-2 py-0.5">{s}</span>
                    ))}
                  </div>

                  {product.colors && product.colors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-6">
                      {product.colors.map((c: string) => {
                        const hex = getColorHex(c);
                        const light = isLightColor(hex);
                        return (
                          <span key={c} className="inline-flex items-center gap-1 text-[10px] font-medium bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-xs">
                            <span 
                              className={`w-2 h-2 rounded-full inline-block ${light ? 'border border-gray-300' : ''}`}
                              style={{ backgroundColor: hex }}
                            />
                            {c}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-6 border-t border-gray-100">
                  <button 
                    onClick={() => handleOpenModal(product)}
                    className="flex-1 py-3 border-2 border-black font-black uppercase tracking-widest text-xs hover:bg-black hover:text-white transition-all flex items-center justify-center gap-2"
                  >
                    <Edit2 className="w-4 h-4" /> Edit
                  </button>
                  <button 
                    onClick={() => handleDelete(product.id)}
                    className="p-3 border-2 border-red-600 text-red-600 hover:bg-red-600 hover:text-white transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-4xl bg-white border-2 border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] sm:shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 sm:p-8 border-b-2 border-black flex justify-between items-center bg-gray-50 sticky top-0 z-10">
                <h2 className="text-xl sm:text-2xl font-black uppercase italic tracking-tighter">
                  {editingProduct ? 'Edit Product' : 'Add New Product'}
                </h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                  <X className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-6 sm:space-y-8">
                <div className="grid md:grid-cols-2 gap-8">
                  {/* Basic Info */}
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-widest">Product Name</label>
                      <input 
                        type="text" 
                        required
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                        placeholder="e.g. Relentless Compression Shirt"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-widest">Price (₦)</label>
                      <input 
                        type="number" 
                        required
                        value={formData.price}
                        onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                        className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50"
                        placeholder="25000"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" /> Categories ({formData.categories.length} selected)
                        </label>
                        <span className="text-[10px] text-gray-500 font-medium">Select all collections that apply</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {PRODUCT_CATEGORIES.map((cat) => {
                          const active = formData.categories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleCategory(cat)}
                              className={`px-3 py-2 text-[11px] font-black uppercase tracking-wider border-2 transition-all ${
                                active
                                  ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                                  : 'bg-white text-gray-700 border-gray-200 hover:border-black'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-widest">Description</label>
                      <textarea 
                        required
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                        className="w-full p-4 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 h-32"
                        placeholder="Describe the product features, materials, etc."
                      />
                    </div>

                    <div className="space-y-4 p-4 border-2 border-black bg-gray-50">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <label className="text-xs font-black uppercase tracking-widest block">
                            Per-Variant Stock Control
                          </label>
                          <span className="text-[10px] text-gray-500 font-medium">
                            Track exact inventory per Size &amp; Colour combination
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTrackVariantStock(v => !v)}
                          className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
                            trackVariantStock ? 'bg-black text-white border-black' : 'bg-white text-gray-700 border-gray-300'
                          }`}
                        >
                          {trackVariantStock ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>

                      {!trackVariantStock ? (
                        <div className="space-y-2 pt-2 border-t border-gray-200">
                          <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Overall Stock Status</label>
                          <div className="flex gap-3">
                            {['In Stock', 'Out of Stock'].map(status => (
                              <button
                                key={status}
                                type="button"
                                onClick={() => setFormData(prev => ({ ...prev, stockStatus: status }))}
                                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-widest border-2 transition-all ${
                                  formData.stockStatus === status ? 'bg-black text-white border-black' : 'bg-white border-gray-200'
                                }`}
                              >
                                {status}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 pt-2 border-t border-gray-200">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              value={bulkStockInput}
                              onChange={(e) => setBulkStockInput(e.target.value)}
                              className="w-24 px-3 py-1.5 border-2 border-black text-xs font-bold bg-white"
                              placeholder="10"
                            />
                            <button
                              type="button"
                              onClick={applyBulkVariantStock}
                              className="px-3 py-1.5 bg-black text-white text-[10px] font-black uppercase tracking-widest hover:bg-gray-800"
                            >
                              Fill All Variants
                            </button>
                          </div>

                          <div className="max-h-56 overflow-y-auto border border-gray-300 bg-white divide-y divide-gray-100">
                            {formData.sizes.map(size => (
                              (formData.colors.length > 0 ? formData.colors : ['Default']).map(col => {
                                const actualColor = formData.colors.length > 0 ? col : undefined;
                                const key = getVariantKey(size, actualColor);
                                const val = formData.variantStock[key] ?? 0;
                                return (
                                  <div key={key} className="flex items-center justify-between px-3 py-2 text-xs">
                                    <span className="font-bold uppercase tracking-wider">
                                      {size} {actualColor ? `• ${actualColor}` : ''}
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      value={val}
                                      onChange={(e) => setVariantQuantity(size, actualColor, parseInt(e.target.value, 10))}
                                      className="w-20 px-2 py-1 border border-gray-300 text-right font-bold focus:border-black focus:outline-none"
                                    />
                                  </div>
                                );
                              })
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Images & Sizes */}
                  <div className="space-y-6">
                    {/* Product Images Management */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <div>
                          <label className="text-xs font-black uppercase tracking-widest block">
                            Product Images ({formData.images.length})
                          </label>
                          <span className="text-[10px] text-gray-500 font-bold">
                            First image is used as the primary storefront cover
                          </span>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => setShowUrlInput(!showUrlInput)}
                          className="text-[10px] font-black uppercase tracking-widest underline hover:text-gray-500 flex items-center gap-1"
                        >
                          <LinkIcon className="w-3 h-3" />
                          {showUrlInput ? 'Hide URL' : '+ Add via URL'}
                        </button>
                      </div>

                      {/* Expandable Web URL Input */}
                      {showUrlInput && (
                        <div className="p-3 bg-gray-50 border-2 border-black space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest block text-gray-700">
                            Image Web Address (URL)
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={urlInput}
                              onChange={(e) => setUrlInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddUrlImage();
                                }
                              }}
                              placeholder="https://images.unsplash.com/photo-..."
                              className="flex-1 p-2.5 text-xs border-2 border-black font-medium focus:outline-none focus:bg-white"
                            />
                            <button
                              type="button"
                              onClick={handleAddUrlImage}
                              className="px-4 py-2.5 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-gray-800 transition-colors"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Drag and Drop Upload Zone */}
                      <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`p-6 sm:p-8 border-2 border-dashed text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                          isDragging 
                            ? 'border-black bg-gray-100 scale-[1.01]' 
                            : 'border-gray-400 bg-gray-50/70 hover:bg-gray-100 hover:border-black'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/*"
                          className="hidden"
                          onChange={handleFileInputChange}
                        />
                        <div className="w-12 h-12 bg-white border-2 border-black rounded-full flex items-center justify-center mb-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                          <Upload className="w-5 h-5 text-black" />
                        </div>
                        <p className="text-xs font-black uppercase tracking-wider mb-1">
                          Drag & drop photos here, or <span className="underline">browse files</span>
                        </p>
                        <p className="text-[10px] text-gray-500 font-medium">
                          Supports PNG, JPG, WebP • Multi-select supported • Auto-optimized
                        </p>
                      </div>

                      {/* Processing Indicator */}
                      {uploading && (
                        <div className="p-3 bg-black text-white flex items-center justify-between text-xs font-bold">
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                            <span>{uploadStatus || 'Processing images...'}</span>
                          </div>
                          <span className="text-[10px] uppercase tracking-widest text-gray-300">Please wait</span>
                        </div>
                      )}

                      {/* Upload Warning/Error */}
                      {uploadError && (
                        <div className="p-3 bg-red-50 border-2 border-red-600 text-red-700 text-xs font-bold flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{uploadError}</span>
                        </div>
                      )}

                      {/* Uploaded Images List / Gallery */}
                      {formData.images.length > 0 ? (
                        <div className="space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                            Attached Photos ({formData.images.length})
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {formData.images.map((img, idx) => (
                              <div 
                                key={idx} 
                                className={`relative group border-2 ${idx === 0 ? 'border-black ring-2 ring-black ring-offset-1' : 'border-gray-300'} bg-white overflow-hidden`}
                              >
                                <div className="aspect-[3/4] w-full bg-gray-100 overflow-hidden">
                                  <img 
                                    src={img} 
                                    alt={`Product ${idx + 1}`} 
                                    className="w-full h-full object-cover" 
                                    referrerPolicy="no-referrer" 
                                  />
                                </div>
                                
                                {/* Top Badges */}
                                <div className="absolute top-1.5 left-1.5 right-1.5 flex justify-between items-center pointer-events-none">
                                  {idx === 0 ? (
                                    <span className="bg-black text-white text-[9px] font-black uppercase px-2 py-0.5 tracking-widest flex items-center gap-1 shadow-sm">
                                      <Star className="w-2.5 h-2.5 fill-current" /> Cover
                                    </span>
                                  ) : (
                                    <span className="bg-gray-800/80 text-white text-[9px] font-bold px-1.5 py-0.5 backdrop-blur-sm">
                                      #{idx + 1}
                                    </span>
                                  )}
                                </div>

                                {/* Action Toolbar */}
                                <div className="p-1.5 bg-white border-t border-gray-200 flex gap-1 items-center justify-between">
                                  {idx !== 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSetCover(idx)}
                                      className="text-[9px] font-black uppercase tracking-wider text-gray-700 hover:text-black hover:underline px-1 py-0.5"
                                    >
                                      Make Cover
                                    </button>
                                  ) : (
                                    <span className="text-[9px] font-black uppercase tracking-wider text-black px-1">
                                      Main Photo
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveImage(idx)}
                                    title="Remove this image"
                                    className="p-1 text-red-600 hover:bg-red-50 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 bg-amber-50 border-2 border-amber-300 text-amber-900 text-xs font-medium flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                          <span>No product images attached yet. Drop image files above or add via web URL.</span>
                        </div>
                      )}
                    </div>

                    {/* Sizes Selection */}
                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-widest">Available Sizes</label>
                      <div className="grid grid-cols-5 gap-2">
                        {['S', 'M', 'L', 'XL', 'XXL'].map(size => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => toggleSize(size)}
                            className={`py-3 text-xs font-black uppercase tracking-widest border-2 transition-all ${
                              formData.sizes.includes(size) ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' : 'border-gray-200 hover:border-black'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Colour Options Selection */}
                    <div className="space-y-3 pt-2">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-black" />
                          <span>Colour Options ({formData.colors.length})</span>
                        </label>
                        <span className="text-[10px] text-gray-500 font-medium">Click presets to toggle or add custom</span>
                      </div>

                      {/* Selected Colours Badges */}
                      {formData.colors.length > 0 ? (
                        <div className="flex flex-wrap gap-2 p-3 bg-gray-50 border border-gray-200 rounded-sm">
                          {formData.colors.map(colorName => {
                            const hex = getColorHex(colorName);
                            const light = isLightColor(hex);
                            return (
                              <span 
                                key={colorName}
                                className="inline-flex items-center gap-2 px-2.5 py-1.5 bg-white border border-gray-300 shadow-xs text-xs font-bold text-gray-900"
                              >
                                <span 
                                  className={`w-3 h-3 rounded-full inline-block shrink-0 ${light ? 'border border-gray-300' : ''}`}
                                  style={{ backgroundColor: hex }}
                                />
                                <span>{colorName}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveColor(colorName)}
                                  className="text-gray-400 hover:text-red-600 p-0.5"
                                  title={`Remove ${colorName}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                          No colours selected. Select from popular presets below or type a custom colour.
                        </div>
                      )}

                      {/* Popular Preset Swatches */}
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">
                          Popular Presets
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {POPULAR_COLORS.map(preset => {
                            const isSelected = formData.colors.some(c => c.toLowerCase() === preset.name.toLowerCase());
                            const light = isLightColor(preset.hex);
                            return (
                              <button
                                key={preset.name}
                                type="button"
                                onClick={() => toggleColor(preset.name)}
                                className={`px-2.5 py-1.5 text-[11px] font-bold border flex items-center gap-1.5 transition-all ${
                                  isSelected 
                                    ? 'border-black bg-black text-white shadow-xs' 
                                    : 'border-gray-200 bg-white hover:border-gray-400 text-gray-800'
                                }`}
                              >
                                <span 
                                  className={`w-2.5 h-2.5 rounded-full inline-block shrink-0 ${
                                    light ? 'border border-gray-300' : 'border border-white/60'
                                  }`}
                                  style={{ backgroundColor: preset.hex }}
                                />
                                <span>{preset.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Add Custom Colour Input */}
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={customColorInput}
                          onChange={(e) => setCustomColorInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomColor();
                            }
                          }}
                          placeholder="Type custom colour (e.g. Sage Green, Titanium, Sand)"
                          className="flex-1 px-3 py-2 border-2 border-gray-300 text-xs font-medium focus:border-black focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddCustomColor()}
                          className="px-4 py-2 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-gray-800 transition-colors"
                        >
                          Add Colour
                        </button>
                      </div>
                    </div>

                    {/* Live Storefront Card Preview */}
                    <div className="p-4 sm:p-5 bg-gray-50 border-2 border-black border-dashed space-y-3">
                      <h4 className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2 text-gray-700">
                        <AlertCircle className="w-3 h-3" /> Live Storefront Preview
                      </h4>
                      <div className="flex gap-4 items-center">
                        {formData.images[0] ? (
                          <div className="aspect-[3/4] w-20 sm:w-24 bg-gray-200 border border-black overflow-hidden shrink-0">
                            <img 
                              src={formData.images[0]} 
                              alt="Cover Preview" 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer" 
                            />
                          </div>
                        ) : (
                          <div className="aspect-[3/4] w-20 sm:w-24 bg-gray-200 border border-dashed border-gray-400 flex flex-col items-center justify-center text-[9px] font-bold text-gray-400 uppercase tracking-widest text-center px-1 shrink-0">
                            <ImageIcon className="w-4 h-4 mb-1" />
                            No Photo
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <span className="text-[9px] font-black uppercase tracking-widest text-gray-600 block mb-1 truncate">
                            {formData.categories.join(' • ')}
                          </span>
                          <h5 className="text-xs sm:text-sm font-black uppercase tracking-tight truncate">
                            {formData.name || 'Untitled Product'}
                          </h5>
                          <p className="text-xs font-bold text-gray-900 mt-1">
                            {formData.price ? formatPrice(parseFloat(formData.price) || 0) : '₦0'}
                          </p>

                          {formData.colors.length > 0 && (
                            <div className="flex items-center gap-1.5 mt-1.5">
                              <div className="flex -space-x-1 items-center">
                                {formData.colors.slice(0, 4).map(c => {
                                  const hex = getColorHex(c);
                                  const light = isLightColor(hex);
                                  return (
                                    <span 
                                      key={c} 
                                      title={c}
                                      className={`w-3 h-3 rounded-full inline-block ${light ? 'border border-gray-300' : 'border border-white ring-1 ring-black/10'}`}
                                      style={{ backgroundColor: hex }}
                                    />
                                  );
                                })}
                              </div>
                              <span className="text-[9px] text-gray-500 font-medium">
                                {formData.colors.length} {formData.colors.length === 1 ? 'colour' : 'colours'}
                              </span>
                            </div>
                          )}

                          {(() => {
                            const activeCols = formData.colors.length > 0 ? formData.colors : [undefined as any];
                            const trackedUnits = trackVariantStock
                              ? formData.sizes.reduce((sum, sz) => sum + activeCols.reduce((s2, col) => s2 + (formData.variantStock[getVariantKey(sz, col)] || 0), 0), 0)
                              : null;
                            const isOut = trackVariantStock ? trackedUnits === 0 : formData.stockStatus !== 'In Stock';
                            return (
                              <span className={`inline-block mt-1 text-[9px] font-black uppercase px-2 py-0.5 border ${
                                !isOut
                                  ? 'border-green-600 text-green-700 bg-green-50' 
                                  : 'border-red-600 text-red-700 bg-red-50'
                              }`}>
                                {trackVariantStock ? `${trackedUnits} Units • ${isOut ? 'Out of Stock' : 'In Stock'}` : formData.stockStatus}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Submit Error Banner */}
                {submitError && (
                  <div className="p-4 bg-red-50 border-2 border-red-600 text-red-700 text-xs font-bold flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="pt-6 sm:pt-8 border-t-2 border-black flex flex-col-reverse sm:flex-row gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSubmitting}
                    className="w-full sm:flex-1 py-4 sm:py-5 border-2 border-black font-black uppercase tracking-widest hover:bg-gray-50 transition-all text-xs disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || uploading}
                    className="w-full sm:flex-[2] py-4 sm:py-5 bg-black text-white font-black uppercase tracking-[0.2em] hover:bg-gray-800 transition-all flex items-center justify-center gap-3 text-xs disabled:opacity-50 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)]"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Saving Product...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-5 h-5 sm:w-6 sm:h-6" />
                        <span>{editingProduct ? 'Update Product' : 'Create Product'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
