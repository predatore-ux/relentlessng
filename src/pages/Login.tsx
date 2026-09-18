import React, { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Lock, LogIn, UserPlus, AlertCircle } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSyncUser = async (user: any) => {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    if (!userDoc.exists()) {
      const role = user.email === 'predatoreepaphras@gmail.com' ? 'admin' : 'user';
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: name || user.displayName || '',
        role: role,
        createdAt: new Date().toISOString()
      }, { merge: true });
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    const provider = new GoogleAuthProvider();
    
    try {
      const result = await signInWithPopup(auth, provider);
      await handleSyncUser(result.user);
      navigate('/account');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const result = await signInWithEmailAndPassword(auth, email, password);
        await handleSyncUser(result.user);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        if (name) {
          await updateProfile(result.user, { displayName: name });
        }
        await handleSyncUser(result.user);
      }
      navigate('/account');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') setError('This email is already registered.');
      else if (err.code === 'auth/wrong-password') setError('Incorrect password.');
      else if (err.code === 'auth/user-not-found') setError('No account found with this email.');
      else setError(err.message || 'Authentication failed');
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
          {isLogin ? 'Welcome Back' : 'Join the Movement'}
        </h1>
        <p className="text-gray-500 uppercase tracking-widest text-[9px] mb-10 leading-relaxed font-bold">
          {isLogin ? 'Re-enter your relentless pursuit' : 'Create your athlete account today'}
        </p>
        
        {error && (
          <div className="mb-8 p-4 bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-widest border-2 border-red-200 flex items-center gap-3 text-left">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mb-8">
          <AnimatePresence mode="wait">
            {!isLogin && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="relative">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="FULL NAME"
                    className="w-full p-4 bg-gray-50 border-2 border-gray-100 font-bold text-xs uppercase tracking-widest focus:border-black transition-all outline-none"
                    required={!isLogin}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="EMAIL ADDRESS"
              className="w-full p-4 bg-gray-50 border-2 border-gray-100 font-bold text-xs uppercase tracking-widest focus:border-black transition-all outline-none"
              required
            />
          </div>

          <div className="relative">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="PASSWORD"
              className="w-full p-4 bg-gray-50 border-2 border-gray-100 font-bold text-xs uppercase tracking-widest focus:border-black transition-all outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-black text-white flex items-center justify-center gap-3 font-black uppercase tracking-widest hover:bg-brand-accent hover:text-black transition-all disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
            ) : (
              <>
                {isLogin ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                {isLogin ? 'Sign In' : 'Create Account'}
              </>
            )}
          </button>
        </form>

        <div className="relative mb-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-4 bg-white text-[9px] font-black text-gray-400 uppercase tracking-widest">OR</span>
          </div>
        </div>

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full py-4 border-2 border-black flex items-center justify-center gap-4 font-black uppercase tracking-widest hover:bg-gray-50 transition-all disabled:opacity-50"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
          Continue with Google
        </button>

        <div className="mt-10 pt-8 border-t border-gray-50">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest leading-relaxed mb-4">
            {isLogin ? "Don't have an account?" : "Already a member?"}
          </p>
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
            className="text-xs font-black uppercase tracking-[0.2em] underline hover:text-brand-accent transition-colors"
          >
            {isLogin ? 'Join Relentless.ng' : 'Back to Sign In'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
