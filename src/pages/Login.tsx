import React, { useState } from 'react';
import {
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification
} from 'firebase/auth';
import { auth, db, getFriendlyFirebaseError } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, UserPlus, AlertCircle, CheckCircle2, KeyRound, ArrowLeft } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const navigate = useNavigate();

  const handleSyncUser = async (user: any) => {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    if (!userDoc.exists()) {
      await setDoc(
        doc(db, 'users', user.uid),
        {
          uid: user.uid,
          email: user.email,
          displayName: name || user.displayName || '',
          role: 'user',
          createdAt: new Date().toISOString()
        },
        { merge: true }
      );
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    setInfoMessage('');
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      await handleSyncUser(result.user);
      navigate('/account');
    } catch (err: any) {
      console.error('Google Sign-In error:', err);
      setError(getFriendlyFirebaseError(err, 'Failed to sign in with Google.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address first.');
      return;
    }
    setLoading(true);
    setError('');
    setInfoMessage('');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMessage(`Password reset email sent to ${email.trim()}. Check your inbox and spam folder.`);
    } catch (err: any) {
      console.error('Password reset error:', err);
      setError(getFriendlyFirebaseError(err, 'Could not send password reset email.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'reset') {
      return handleResetPassword(e);
    }

    setLoading(true);
    setError('');
    setInfoMessage('');

    try {
      if (mode === 'login') {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        await handleSyncUser(result.user);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(result.user, { displayName: name.trim() });
        }
        await handleSyncUser(result.user);
        try {
          await sendEmailVerification(result.user);
        } catch (verErr) {
          console.warn('Could not send verification email:', verErr);
        }
      }
      navigate('/account');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') setError('This email is already registered.');
      else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') setError('Incorrect email or password.');
      else if (err.code === 'auth/user-not-found') setError('No account found with this email.');
      else if (err.code === 'auth/weak-password') setError('Password must be at least 6 characters.');
      else if (err.code === 'auth/too-many-requests') setError('Too many attempts. Please wait a moment or reset your password.');
      else setError(getFriendlyFirebaseError(err, 'Authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[90vh] flex items-center justify-center px-4 py-20 bg-gray-50">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white border-2 border-black p-6 sm:p-10 md:p-12 text-center shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] sm:shadow-[16px_16px_0px_0px_rgba(0,0,0,1)]"
      >
        <BrandLogo className="w-16 h-16 mx-auto mb-6" color="black" />
        <h1 className="text-3xl font-black uppercase italic tracking-tighter mb-2 leading-none">
          {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Join the Movement' : 'Reset Password'}
        </h1>
        <p className="text-gray-500 uppercase tracking-widest text-[9px] mb-8 leading-relaxed font-bold">
          {mode === 'login'
            ? 'Re-enter your relentless pursuit'
            : mode === 'signup'
            ? 'Create your athlete account today'
            : 'Enter your email to receive a reset link'}
        </p>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-700 text-[11px] font-bold border-2 border-red-200 flex items-start gap-3 text-left">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mb-6 p-4 bg-green-50 text-green-800 text-[11px] font-bold border-2 border-green-300 flex items-start gap-3 text-left">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mb-6">
          <AnimatePresence mode="wait">
            {mode === 'signup' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="FULL NAME"
                  className="w-full p-4 bg-gray-50 border-2 border-gray-100 font-bold text-xs tracking-wider focus:border-black transition-all outline-none"
                  required
                />
              </motion.div>
            )}
          </AnimatePresence>

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="EMAIL ADDRESS"
            className="w-full p-4 bg-gray-50 border-2 border-gray-100 font-bold text-xs tracking-wider focus:border-black transition-all outline-none"
            required
          />

          {mode !== 'reset' && (
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="PASSWORD"
              className="w-full p-4 bg-gray-50 border-2 border-gray-100 font-bold text-xs tracking-wider focus:border-black transition-all outline-none"
              required
            />
          )}

          {mode === 'login' && (
            <div className="text-right">
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError('');
                  setInfoMessage('');
                }}
                className="text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-black underline"
              >
                Forgot Password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-black text-white flex items-center justify-center gap-3 font-black uppercase tracking-widest hover:bg-brand-accent hover:text-black transition-all disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
            ) : mode === 'reset' ? (
              <>
                <KeyRound className="w-4 h-4" /> Send Reset Link
              </>
            ) : (
              <>
                {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </>
            )}
          </button>
        </form>

        {mode === 'reset' ? (
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setInfoMessage('');
            }}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </button>
        ) : (
          <>
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-4 bg-white text-[9px] font-black text-gray-400 uppercase tracking-widest">OR</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-4 border-2 border-black flex items-center justify-center gap-4 font-black uppercase tracking-widest hover:bg-gray-50 transition-all disabled:opacity-50"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
              Continue with Google
            </button>

            <div className="mt-10 pt-8 border-t border-gray-50">
              <p className="text-[10px] text-gray-500 uppercase tracking-widest leading-relaxed mb-4">
                {mode === 'login' ? "Don't have an account?" : 'Already a member?'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setError('');
                  setInfoMessage('');
                }}
                className="text-xs font-black uppercase tracking-[0.2em] underline hover:text-brand-accent transition-colors"
              >
                {mode === 'login' ? 'Join Relentless.ng' : 'Back to Sign In'}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
