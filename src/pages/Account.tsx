import { useState, useEffect } from 'react';
import { auth, db } from '../lib/firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { User, Package, Settings, LogOut, ChevronRight, Mail, Calendar, ShieldCheck } from 'lucide-react';

export default function Account() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUserData = async (currentUser: any) => {
      if (!currentUser) {
        navigate('/login');
        return;
      }

      setUser(currentUser);
      
      try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
          setProfile(userDoc.data());
        } else {
          // Create profile if it doesn't exist
          const newProfile = {
            uid: currentUser.uid,
            email: currentUser.email,
            role: currentUser.email === 'predatoreepaphras@gmail.com' ? 'admin' : 'user',
            createdAt: new Date().toISOString()
          };
          await setDoc(doc(db, 'users', currentUser.uid), newProfile, { merge: true });
          setProfile(newProfile);
        }
      } catch (error) {
        console.error('Error fetching user profile:', error);
      } finally {
        setLoading(false);
      }
    };

    // Check immediate
    if (auth.currentUser) {
      fetchUserData(auth.currentUser);
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!loading && currentUser) return; // Prevent double fetch
      fetchUserData(currentUser);
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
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

  const menuItems = [
    { label: 'Order History', icon: Package, path: '/orders', desc: 'Track and view your past orders' },
    { label: 'My Reviews', icon: ShieldCheck, path: '#', desc: 'View your submitted product reviews' },
    { label: 'Settings', icon: Settings, path: '#', desc: 'Manage your account preferences' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-12">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 bg-black text-brand-accent flex items-center justify-center rounded-full border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,0.1)]">
            <User className="w-10 h-10" />
          </div>
          <div>
            <h1 className="text-4xl font-black uppercase italic tracking-tighter">My Account</h1>
            <p className="text-gray-500 uppercase tracking-widest text-[10px] mt-1">{user?.email}</p>
          </div>
        </div>
        <button 
          onClick={handleLogout}
          className="flex items-center gap-2 px-6 py-3 border-2 border-black font-black uppercase tracking-widest text-[10px] hover:bg-black hover:text-white transition-all group"
        >
          <LogOut className="w-4 h-4 group-hover:translate-x-1 transition-transform" /> Sign Out
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white border-2 border-black p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
            <h2 className="text-xl font-black uppercase italic tracking-tighter mb-8 flex items-center gap-3">
              <User className="w-5 h-5" /> Profile Information
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="space-y-1">
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Email Address</p>
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Mail className="w-4 h-4 text-brand-accent bg-black p-0.5" /> {user?.email}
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
              Your relentless journey continues with every step you take towards your goal.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-black uppercase tracking-[0.3em] mb-4 pl-2">Dashboard</h3>
          {menuItems.map((item, idx) => (
            <Link 
              key={idx}
              to={item.path}
              className="flex items-center justify-between p-5 bg-white border-2 border-black hover:bg-brand-accent transition-colors group shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none translate-x-[-2px] translate-y-[-2px] hover:translate-x-0 hover:translate-y-0"
            >
              <div className="flex items-center gap-4">
                <div className="p-2 bg-black text-white rounded-sm group-hover:bg-white group-hover:text-black transition-colors">
                  <item.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-tight">{item.label}</p>
                  <p className="text-[8px] text-gray-400 uppercase tracking-widest mt-0.5 group-hover:text-black">{item.desc}</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all translate-x-[-10px] group-hover:translate-x-0" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
