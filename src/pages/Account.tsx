import React, { useState, useEffect, useCallback } from 'react';
import { auth, db, getFriendlyFirebaseError } from '../lib/firebase';
import { signOut, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { useNavigate, Link } from 'react-router-dom';
import { formatDate } from '../lib/utils';
import { Review, ReviewService } from '../services/storeService';
import {
  User,
  Package,
  Settings,
  LogOut,
  ChevronRight,
  Mail,
  Calendar,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Star,
  Trash2,
  Edit2,
  RefreshCw,
  KeyRound
} from 'lucide-react';

type AccountTab = 'overview' | 'reviews' | 'settings';

export default function Account() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<AccountTab>('overview');

  // Verification & Reset State
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  // Settings Form State
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Lagos');
  const [savingSettings, setSavingSettings] = useState(false);

  // My Reviews State
  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');

  const navigate = useNavigate();

  const fetchUserData = useCallback(async (currentUser: any) => {
    if (!currentUser) {
      navigate('/login');
      return;
    }

    setUser(currentUser);
    setLoadError('');

    try {
      const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setProfile(data);
        setDisplayName(data.displayName || currentUser.displayName || '');
        setPhone(data.phone || '');
        setAddress(data.defaultAddress?.address || '');
        setCity(data.defaultAddress?.city || '');
        setStateName(data.defaultAddress?.state || 'Lagos');
      } else {
        const newProfile = {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName || '',
          role: 'user',
          createdAt: new Date().toISOString()
        };
        await setDoc(doc(db, 'users', currentUser.uid), newProfile, { merge: true });
        setProfile(newProfile);
        setDisplayName(newProfile.displayName);
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
      setLoadError(getFriendlyFirebaseError(error, 'Failed to load your profile data.'));
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      fetchUserData(currentUser);
    });
    return () => unsubscribe();
  }, [fetchUserData]);

  // Subscribe to user's reviews when on reviews tab
  useEffect(() => {
    if (!user?.uid || activeTab !== 'reviews') return;
    setReviewsLoading(true);
    setReviewsError('');
    const unsubscribe = ReviewService.subscribeToUserReviews(
      user.uid,
      (data) => {
        setMyReviews(data);
        setReviewsLoading(false);
      },
      (errMsg) => {
        setReviewsError(errMsg);
        setReviewsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [user?.uid, activeTab]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/');
    } catch (error) {
      setActionMessage({ type: 'error', text: getFriendlyFirebaseError(error, 'Could not sign out.') });
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setSendingVerification(true);
    setActionMessage(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setActionMessage({
        type: 'success',
        text: `Verification email sent to ${auth.currentUser.email}. Check your inbox and click the link.`
      });
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: getFriendlyFirebaseError(err, 'Failed to send verification email.')
      });
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser({ ...auth.currentUser });
    setActionMessage({
      type: auth.currentUser.emailVerified ? 'success' : 'error',
      text: auth.currentUser.emailVerified
        ? 'Your email is now verified!'
        : 'Email is not verified yet. Please click the link in your verification email.'
    });
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    setActionMessage(null);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setActionMessage({
        type: 'success',
        text: `Password reset email sent to ${user.email}.`
      });
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: getFriendlyFirebaseError(err, 'Failed to send password reset email.')
      });
    } finally {
      setSendingReset(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSavingSettings(true);
    setActionMessage(null);
    try {
      if (displayName.trim() !== (auth.currentUser.displayName || '')) {
        await updateProfile(auth.currentUser, { displayName: displayName.trim() });
      }
      const updates = {
        displayName: displayName.trim(),
        phone: phone.trim(),
        defaultAddress: {
          address: address.trim(),
          city: city.trim(),
          state: stateName
        },
        updatedAt: new Date().toISOString()
      };
      await updateDoc(doc(db, 'users', auth.currentUser.uid), updates);
      setProfile((prev: any) => ({ ...prev, ...updates }));
      setActionMessage({ type: 'success', text: 'Account settings saved successfully!' });
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: getFriendlyFirebaseError(err, 'Could not save account settings.')
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateReview = async (reviewId: string) => {
    if (!editComment.trim()) return;
    try {
      await ReviewService.updateReview(reviewId, { rating: editRating, comment: editComment.trim() });
      setEditingReviewId(null);
      setActionMessage({ type: 'success', text: 'Review updated.' });
    } catch (err) {
      setActionMessage({ type: 'error', text: getFriendlyFirebaseError(err, 'Could not update review.') });
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await ReviewService.deleteReview(reviewId);
      setActionMessage({ type: 'success', text: 'Review deleted.' });
    } catch (err) {
      setActionMessage({ type: 'error', text: getFriendlyFirebaseError(err, 'Could not delete review.') });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] animate-pulse">Loading Profile</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-10">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 bg-black text-brand-accent flex items-center justify-center rounded-full border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,0.1)]">
            <User className="w-10 h-10" />
          </div>
          <div>
            <h1 className="text-4xl font-black uppercase italic tracking-tighter">
              {profile?.displayName || user?.displayName || 'My Account'}
            </h1>
            <p className="text-gray-500 uppercase tracking-widest text-[10px] mt-1">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 px-6 py-3 border-2 border-black font-black uppercase tracking-widest text-[10px] hover:bg-black hover:text-white transition-all group cursor-pointer"
        >
          <LogOut className="w-4 h-4 group-hover:translate-x-1 transition-transform" /> Sign Out
        </button>
      </div>

      {loadError && (
        <div className="mb-8 p-4 bg-red-50 border-2 border-red-300 text-red-700 text-xs font-bold flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button onClick={() => fetchUserData(auth.currentUser)} className="underline font-black uppercase">
            Retry
          </button>
        </div>
      )}

      {actionMessage && (
        <div
          className={`mb-8 p-4 border-2 text-xs font-bold flex items-center gap-3 ${
            actionMessage.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-700'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionMessage.text}</span>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          {activeTab === 'overview' && (
            <>
              <div className="bg-white border-2 border-black p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
                <h2 className="text-xl font-black uppercase italic tracking-tighter mb-8 flex items-center gap-3">
                  <User className="w-5 h-5" /> Profile Information
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  <div className="space-y-1">
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Email Address</p>
                    <div className="flex items-center gap-2 font-bold text-sm break-all">
                      <Mail className="w-4 h-4 text-brand-accent bg-black p-0.5 shrink-0" /> {user?.email}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Email Verification</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 border ${
                          user?.emailVerified
                            ? 'bg-green-50 text-green-700 border-green-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        {user?.emailVerified ? 'Verified' : 'Unverified'}
                      </span>
                      {!user?.emailVerified && (
                        <>
                          <button
                            type="button"
                            disabled={sendingVerification}
                            onClick={handleResendVerification}
                            className="text-[10px] font-black uppercase underline hover:text-gray-600"
                          >
                            {sendingVerification ? 'Sending...' : 'Send Link'}
                          </button>
                          <button
                            type="button"
                            onClick={handleRefreshVerification}
                            className="text-[10px] font-black uppercase underline text-gray-500 flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" /> Check
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Account Role</p>
                    <div className="flex items-center gap-2 font-bold text-sm uppercase">
                      <ShieldCheck className="w-4 h-4 text-brand-accent bg-black p-0.5" /> {profile?.role || 'User'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Member Since</p>
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Calendar className="w-4 h-4 text-brand-accent bg-black p-0.5" />
                      {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'N/A'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-black text-white p-8">
                <h3 className="text-lg font-black uppercase italic tracking-tighter mb-4 text-brand-accent">Relentless Status</h3>
                <p className="text-gray-400 text-xs leading-relaxed uppercase tracking-widest">
                  You are currently a <span className="text-white font-bold">{profile?.role || 'User'}</span> member of our community.
                  Use the dashboard menu to track your orders, edit your default delivery address, reset your password, or manage your product reviews.
                </p>
              </div>
            </>
          )}

          {activeTab === 'settings' && (
            <div className="bg-white border-2 border-black p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] space-y-8">
              <div className="flex justify-between items-center border-b border-gray-200 pb-4">
                <h2 className="text-xl font-black uppercase italic tracking-tighter flex items-center gap-2">
                  <Settings className="w-5 h-5" /> Account Settings
                </h2>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest">Full Name</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your full name"
                      maxLength={100}
                      className="w-full p-3 border-2 border-black text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest">Phone Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                      maxLength={40}
                      className="w-full p-3 border-2 border-black text-xs font-bold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest">Default Delivery Street Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street address, landmark"
                    className="w-full p-3 border-2 border-black text-xs font-bold focus:outline-none"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest">City / LGA</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Lekki / Ikeja"
                      className="w-full p-3 border-2 border-black text-xs font-bold focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest">State</label>
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="Lagos"
                      className="w-full p-3 border-2 border-black text-xs font-bold focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-8 py-3.5 bg-black text-white text-xs font-black uppercase tracking-widest hover:bg-gray-800 disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Preferences'}
                </button>
              </form>

              <div className="pt-6 border-t-2 border-gray-100 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-widest">Security & Password</h3>
                <p className="text-xs text-gray-500">
                  Send a password reset link to <span className="font-bold text-black">{user?.email}</span>.
                </p>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={handleSendPasswordReset}
                  className="px-5 py-3 border-2 border-black text-xs font-black uppercase tracking-widest flex items-center gap-2 hover:bg-black hover:text-white transition-colors disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  {sendingReset ? 'Sending...' : 'Send Password Reset Email'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="bg-white border-2 border-black p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] space-y-6">
              <h2 className="text-xl font-black uppercase italic tracking-tighter flex items-center gap-2 border-b border-gray-200 pb-4">
                <Star className="w-5 h-5" /> My Product Reviews ({myReviews.length})
              </h2>

              {reviewsError && (
                <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{reviewsError}</span>
                </div>
              )}

              {reviewsLoading ? (
                <div className="py-12 text-center text-xs font-black uppercase tracking-widest animate-pulse">
                  Loading Your Reviews...
                </div>
              ) : myReviews.length === 0 ? (
                <div className="py-12 text-center space-y-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-gray-500">
                    You haven't written any product reviews yet.
                  </p>
                  <Link
                    to="/collections/all"
                    className="inline-block px-6 py-3 bg-black text-white text-xs font-black uppercase tracking-widest"
                  >
                    Browse Gear
                  </Link>
                </div>
              ) : (
                <div className="space-y-6">
                  {myReviews.map((review) => (
                    <div key={review.id} className="p-4 border-2 border-gray-200 space-y-3">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <Link
                            to={`/product/${review.productId}`}
                            className="text-sm font-black uppercase tracking-tight hover:underline"
                          >
                            {review.productName || `Product #${review.productId.slice(0, 8)}`}
                          </Link>
                          <p className="text-[10px] text-gray-400 uppercase font-bold mt-0.5">
                            {review.createdAt ? formatDate(review.createdAt) : 'Just now'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReviewId(review.id);
                              setEditRating(review.rating);
                              setEditComment(review.comment);
                            }}
                            className="p-1.5 border border-gray-300 hover:border-black"
                            title="Edit Review"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(review.id)}
                            className="p-1.5 border border-red-200 text-red-600 hover:bg-red-50"
                            title="Delete Review"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {editingReviewId === review.id ? (
                        <div className="space-y-3 pt-2">
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map(s => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setEditRating(s)}
                                className={editRating >= s ? 'text-black' : 'text-gray-300'}
                              >
                                <Star className={`w-4 h-4 ${editRating >= s ? 'fill-current' : ''}`} />
                              </button>
                            ))}
                          </div>
                          <textarea
                            value={editComment}
                            onChange={(e) => setEditComment(e.target.value)}
                            className="w-full p-3 border-2 border-black text-xs font-medium"
                            rows={3}
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateReview(review.id)}
                              className="px-4 py-2 bg-black text-white text-[10px] font-black uppercase tracking-widest"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingReviewId(null)}
                              className="px-4 py-2 border border-black text-[10px] font-black uppercase tracking-widest"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex text-black">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-current' : 'text-gray-200'}`} />
                            ))}
                          </div>
                          <p className="text-xs text-gray-700 leading-relaxed">{review.comment}</p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar Menu */}
        <div className="space-y-4">
          <h3 className="text-sm font-black uppercase tracking-[0.3em] mb-4 pl-2">Dashboard</h3>

          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`w-full text-left flex items-center justify-between p-5 border-2 border-black transition-colors group shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer ${
              activeTab === 'overview' ? 'bg-brand-accent' : 'bg-white hover:bg-brand-accent'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-black text-white rounded-sm">
                <User className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-tight">Profile Overview</p>
                <p className="text-[8px] text-gray-500 uppercase tracking-widest mt-0.5">Identity & verification</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" />
          </button>

          <Link
            to="/orders"
            className="flex items-center justify-between p-5 bg-white border-2 border-black hover:bg-brand-accent transition-colors group shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-black text-white rounded-sm">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-tight">Order History</p>
                <p className="text-[8px] text-gray-500 uppercase tracking-widest mt-0.5">Track and view your past orders</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`w-full text-left flex items-center justify-between p-5 border-2 border-black transition-colors group shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer ${
              activeTab === 'reviews' ? 'bg-brand-accent' : 'bg-white hover:bg-brand-accent'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-black text-white rounded-sm">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-tight">My Reviews</p>
                <p className="text-[8px] text-gray-500 uppercase tracking-widest mt-0.5">View & edit your reviews</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`w-full text-left flex items-center justify-between p-5 border-2 border-black transition-colors group shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer ${
              activeTab === 'settings' ? 'bg-brand-accent' : 'bg-white hover:bg-brand-accent'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="p-2 bg-black text-white rounded-sm">
                <Settings className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-tight">Settings</p>
                <p className="text-[8px] text-gray-500 uppercase tracking-widest mt-0.5">Profile, address & password</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
