import React, { useState, useEffect, useRef } from 'react';
import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage, getFriendlyFirebaseError } from '../../lib/firebase';
import { Plus, Trash2, X, Instagram, Upload, Check, AlertCircle, Loader2, Link as LinkIcon, Sparkles, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { compressImageToBase64 } from '../../lib/utils';
import { GalleryService } from '../../services/storeService';
import AdminNav from '../../components/AdminNav';
import { Link } from 'react-router-dom';

export default function AdminGallery() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Upload & Form State
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [formData, setFormData] = useState({
    username: '',
    imageUrl: ''
  });

  useEffect(() => {
    const q = query(collection(db, 'gallery'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setItems(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
      setLoadError('');
    }, (error) => {
      console.error('Admin gallery listener error:', error);
      setLoadError(getFriendlyFirebaseError(error, 'Failed to load gallery images.'));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const resetForm = () => {
    setFormData({
      username: '',
      imageUrl: ''
    });
    setUploadError(null);
    setSubmitError(null);
    setShowUrlInput(false);
    setUploading(false);
  };

  const handleOpenModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    setUploadError(null);
    setUploading(true);

    try {
      // Step 1: Immediate high quality compression (<100ms)
      const compressedBase64 = await compressImageToBase64(file, 900, 0.75);
      setFormData(prev => ({ ...prev, imageUrl: compressedBase64 }));

      // Step 2: Background upload attempt to Firebase Storage with a 2-second timeout
      try {
        const storageRef = ref(storage, `gallery/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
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
          setFormData(prev => ({ ...prev, imageUrl: liveUrl }));
        }
      } catch {
        // High-quality compressed base64 is safely set as fallback
      }
    } catch (err) {
      console.error('Gallery image processing error:', err);
      setUploadError('Failed to process image file. Please try another image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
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
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!formData.imageUrl || formData.imageUrl.trim() === '') {
      setSubmitError('Please upload or enter a photo for the gallery.');
      return;
    }

    const galleryData: any = {
      imageUrl: formData.imageUrl.trim(),
      createdAt: serverTimestamp()
    };

    if (formData.username && formData.username.trim() !== '') {
      galleryData.username = formData.username.trim().replace(/^@/, '');
    }

    try {
      setIsSubmitting(true);
      await addDoc(collection(db, 'gallery'), galleryData);
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error(err);
      setSubmitError(getFriendlyFirebaseError(err, 'Failed to add photo to gallery. Please check your admin permissions.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to remove this image from the gallery?')) {
      try {
        await deleteDoc(doc(db, 'gallery', id));
      } catch (err) {
        console.error(err);
        setLoadError(getFriendlyFirebaseError(err, 'Failed to remove photo from gallery.'));
      }
    }
  };

  const handleSeedLookbook = async () => {
    if (window.confirm('Populate the gallery with authentic @relentless.ng workout and gym wear photos?')) {
      try {
        setLoadError('');
        setIsSeeding(true);
        await GalleryService.seedRelentlessLookbook();
      } catch (err) {
        console.error('Failed to seed lookbook photos:', err);
        setLoadError(getFriendlyFirebaseError(err, 'Failed to seed lookbook. Please check permissions.'));
      } finally {
        setIsSeeding(false);
      }
    }
  };

  const handleClearGallery = async () => {
    if (window.confirm('Are you sure you want to remove ALL pictures from the community gallery?')) {
      try {
        setLoadError('');
        setIsClearing(true);
        await GalleryService.clearAllGallery();
      } catch (err) {
        console.error('Failed to clear gallery:', err);
        setLoadError(getFriendlyFirebaseError(err, 'Failed to clear gallery.'));
      } finally {
        setIsClearing(false);
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AdminNav />

      {/* Info Notice */}
      <div className="bg-amber-50 border-2 border-black p-4 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        <div className="flex items-start gap-3">
          <Instagram className="w-5 h-5 text-black shrink-0 mt-0.5" />
          <p className="text-xs font-bold text-gray-800 leading-relaxed">
            <strong className="uppercase">Homepage Lookbook:</strong> Photos in this gallery automatically appear on the home page under the <strong className="text-black">"MAKE A STATEMENT"</strong> section. You can upload photos directly from Instagram, tag athlete usernames, or toggle the entire section on/off in <Link to="/admin/settings" className="underline font-black">Store Settings</Link>.
          </p>
        </div>
        <a 
          href="https://instagram.com/relentless.ng" 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-black underline shrink-0 hover:text-brand-accent"
        >
          View @relentless.ng <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">Community Gallery & Lookbook</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">
            Showing photos for @relentless.ng on the homepage ({items.length} photos active)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={handleSeedLookbook}
            disabled={isSeeding}
            className="px-5 py-3 bg-white border-2 border-black text-black font-black uppercase tracking-widest text-xs hover:bg-gray-100 transition-all flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-0.5 active:translate-y-0.5 disabled:opacity-50"
          >
            {isSeeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-500" />}
            Sync @relentless.ng Photos
          </button>
          {items.length > 0 && (
            <button 
              onClick={handleClearGallery}
              disabled={isClearing}
              className="px-4 py-3 bg-white border-2 border-red-300 text-red-600 font-bold uppercase tracking-widest text-xs hover:bg-red-50 transition-all flex items-center gap-1.5 disabled:opacity-50"
              title="Clear all photos from gallery"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All
            </button>
          )}
          <button 
            onClick={() => handleOpenModal()}
            className="px-6 py-3 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-all flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)] active:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <Plus className="w-4 h-4" /> Add Photo
          </button>
        </div>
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
        <div className="p-12 text-center font-bold uppercase tracking-widest animate-pulse">Loading Gallery...</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {items.map((item) => (
            <div key={item.id} className="bg-white border-2 border-black p-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative group">
              <div className="aspect-square bg-gray-100 mb-4 overflow-hidden relative">
                <img src={item.imageUrl} alt="" className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all" referrerPolicy="no-referrer" />
                <button 
                  onClick={() => handleDelete(item.id)}
                  className="absolute top-2 right-2 p-2 bg-white border border-black text-red-600 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 hover:text-white"
                  title="Remove photo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 overflow-hidden">
                  <Instagram className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                  <span className="text-[11px] font-black uppercase tracking-wider text-black truncate">
                    @{item.username || 'relentless.ng'}
                  </span>
                </div>
                <a 
                  href={`https://instagram.com/${(item.username || 'relentless.ng').replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-400 hover:text-black"
                  title="Open on Instagram"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="col-span-full py-20 text-center border-2 border-dashed border-gray-300 bg-gray-50 p-8">
              <Instagram className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="font-black uppercase italic text-gray-800 tracking-tighter text-2xl mb-2">The lookbook gallery is empty</p>
              <p className="text-gray-500 text-xs uppercase tracking-widest max-w-md mx-auto mb-6">
                Upload your own athlete photos, or click below to populate authentic @relentless.ng fitness and apparel pictures.
              </p>
              <div className="flex justify-center gap-4">
                <button 
                  onClick={handleSeedLookbook}
                  disabled={isSeeding}
                  className="px-6 py-3 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-all flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)]"
                >
                  <Sparkles className="w-4 h-4 text-brand-accent" />
                  Seed @relentless.ng Lookbook Photos
                </button>
                <button 
                  onClick={() => handleOpenModal()}
                  className="px-6 py-3 bg-white border-2 border-black font-black uppercase tracking-widest text-xs hover:bg-gray-100 transition-all flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> Upload Custom Photo
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload Modal */}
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
              className="relative w-full max-w-lg bg-white border-2 border-black shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] sm:shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] max-h-[90vh] overflow-y-auto"
            >
              <div className="p-5 sm:p-6 border-b-2 border-black flex justify-between items-center bg-gray-50 sticky top-0 z-10">
                <h2 className="text-lg sm:text-xl font-black uppercase italic tracking-tighter">Add Community Photo</h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 sm:space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest">Athlete Instagram Username (Optional)</label>
                    <div className="relative">
                      <Instagram className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input 
                        type="text" 
                        value={formData.username}
                        onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                        className="w-full p-4 pl-12 border-2 border-black font-bold focus:outline-none focus:bg-gray-50 text-sm"
                        placeholder="e.g. relentless_athlete"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black uppercase tracking-widest">Gallery Photo</label>
                      <button 
                        type="button" 
                        onClick={() => setShowUrlInput(!showUrlInput)}
                        className="text-[10px] font-black uppercase tracking-widest underline hover:text-gray-500 flex items-center gap-1"
                      >
                        <LinkIcon className="w-3 h-3" />
                        {showUrlInput ? 'Hide URL' : '+ Add via URL'}
                      </button>
                    </div>

                    {showUrlInput && (
                      <div className="p-3 bg-gray-50 border-2 border-black space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-widest block text-gray-700">Image Web Address</label>
                        <input 
                          type="text" 
                          value={formData.imageUrl}
                          onChange={(e) => setFormData(prev => ({ ...prev, imageUrl: e.target.value }))}
                          className="w-full p-2.5 text-xs border-2 border-black font-medium focus:outline-none focus:bg-white"
                          placeholder="https://images.unsplash.com/..."
                        />
                      </div>
                    )}

                    {/* Drag and Drop Zone */}
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`p-6 border-2 border-dashed text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                        isDragging 
                          ? 'border-black bg-gray-100' 
                          : 'border-gray-400 bg-gray-50 hover:bg-gray-100 hover:border-black'
                      }`}
                    >
                      <input 
                        ref={fileInputRef}
                        type="file" 
                        className="hidden" 
                        accept="image/*"
                        onChange={handleFileUpload}
                      />
                      <div className="w-10 h-10 bg-white border-2 border-black rounded-full flex items-center justify-center mb-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        <Upload className="w-4 h-4 text-black" />
                      </div>
                      <p className="text-xs font-black uppercase tracking-wider mb-0.5">
                        Drag & drop photo, or <span className="underline">browse</span>
                      </p>
                      <p className="text-[10px] text-gray-500 font-medium">PNG, JPG, WebP (auto-optimized)</p>
                    </div>

                    {uploading && (
                      <div className="p-3 bg-black text-white flex items-center gap-2 text-xs font-bold">
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Optimizing photo...</span>
                      </div>
                    )}

                    {uploadError && (
                      <div className="p-3 bg-red-50 border-2 border-red-600 text-red-700 text-xs font-bold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{uploadError}</span>
                      </div>
                    )}

                    {formData.imageUrl ? (
                      <div className="aspect-square w-full bg-gray-100 border-2 border-black overflow-hidden relative">
                        <img src={formData.imageUrl} alt="Gallery Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, imageUrl: '' }))}
                          className="absolute top-2 right-2 p-1.5 bg-black/80 text-white hover:bg-red-600 transition-colors"
                          title="Remove image"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-square w-full bg-gray-50 border-2 border-black border-dashed flex flex-col items-center justify-center text-gray-400 p-6 text-center">
                        <AlertCircle className="w-6 h-6 mb-2 opacity-25" />
                        <p className="text-[10px] font-black uppercase tracking-widest leading-tight">No image attached yet</p>
                      </div>
                    )}
                  </div>
                </div>

                {submitError && (
                  <div className="p-3 bg-red-50 border-2 border-red-600 text-red-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="pt-6 border-t-2 border-black flex flex-col-reverse sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={isSubmitting}
                    className="w-full sm:flex-1 py-4 border-2 border-black font-black uppercase tracking-widest text-xs hover:bg-gray-50 transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!formData.imageUrl || uploading || isSubmitting}
                    className="w-full sm:flex-[2] py-4 bg-black text-white font-black uppercase tracking-widest text-xs hover:bg-gray-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Add to Gallery</span>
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
