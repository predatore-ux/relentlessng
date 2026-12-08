import React, { useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, db, getFriendlyFirebaseError } from '../../lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Shield, AlertCircle, Lock, Mail, Key } from 'lucide-react';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const user = result.user;

      const tokenResult = await user.getIdTokenResult();
      const hasAdminClaim =
        tokenResult.claims.admin === true ||
        tokenResult.claims.role === 'admin';

      if (hasAdminClaim) {
        navigate('/admin');
        return;
      }

      // Otherwise require a verified email and admin role in Firestore
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists() && userDoc.data().role === 'admin') {
        if (!user.emailVerified) {
          await signOut(auth);
          setError('Please verify your email address before accessing the Admin Portal.');
          return;
        }
        navigate('/admin');
      } else {
        await signOut(auth);
        setError('Access Denied: You do not have administrator privileges.');
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Invalid email or password.');
      } else {
        setError(getFriendlyFirebaseError(err, 'Failed to login.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-ink flex items-center justify-center px-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white border-4 border-brand-accent p-12 text-center shadow-[20px_20px_0px_0px_rgba(204,255,0,0.2)]"
      >
        <div className="w-20 h-20 bg-brand-ink rounded-full flex items-center justify-center mx-auto mb-8 border-2 border-brand-accent">
          <Shield className="w-10 h-10 text-brand-accent" />
        </div>
        
        <h1 className="text-3xl font-black uppercase italic tracking-tighter mb-2">Admin Portal</h1>
        <p className="text-gray-500 uppercase tracking-widest text-[10px] mb-12">Authorized Personnel Only</p>
        
        {error && (
          <div className="mb-8 p-4 bg-red-50 border-2 border-red-200 text-red-600 text-[11px] font-bold uppercase tracking-widest flex items-center gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-left">{error}</span>
          </div>
        )}

        <form onSubmit={handleAdminLogin} className="space-y-6">
          <div className="space-y-2 text-left">
            <label className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
              <Mail className="w-3 h-3 text-brand-accent" /> Admin Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-4 border-2 border-gray-100 font-bold focus:outline-none focus:border-brand-accent transition-colors"
              placeholder="admin@relentless.ng"
              required
            />
          </div>

          <div className="space-y-2 text-left">
            <label className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
              <Key className="w-3 h-3 text-brand-accent" /> Admin Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-4 border-2 border-gray-100 font-bold focus:outline-none focus:border-brand-accent transition-colors"
              placeholder="••••••••"
              required
            />
          </div>

          <div className="space-y-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-brand-ink text-white flex items-center justify-center gap-4 font-black uppercase tracking-widest hover:bg-black transition-all disabled:opacity-50 border-2 border-transparent hover:border-brand-accent"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-t-transparent border-brand-accent rounded-full animate-spin"></div>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-brand-accent" />
                  Authenticate Admin
                </>
              )}
            </button>
            
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full py-4 border-2 border-gray-200 text-gray-400 font-bold uppercase tracking-widest text-[11px] hover:border-black hover:text-black transition-all"
            >
              Return to Store
            </button>
          </div>
        </form>

        <div className="mt-12 pt-8 border-t border-gray-100">
          <p className="text-[9px] text-gray-400 uppercase tracking-[0.2em] leading-relaxed">
            Security Notice: All access attempts are logged. <br />
            Unauthorized access is strictly prohibited.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
