import { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { auth, db, getFriendlyFirebaseError } from '../../lib/firebase';
import { Shield, User as UserIcon, Trash2, Edit2, X, Check, AlertCircle } from 'lucide-react';
import { formatDate } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import AdminNav from '../../components/AdminNav';

export default function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('email', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
      setError('');
    }, (err) => {
      console.error('Admin users listener error:', err);
      setError(getFriendlyFirebaseError(err, 'Failed to load user list.'));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const isCurrentAdminAccount = (userId: string) => auth.currentUser?.uid === userId;

  const handleUpdateRole = async (userId: string, newRole: string) => {
    if (isCurrentAdminAccount(userId)) {
      setError('You cannot modify your own admin role.');
      return;
    }

    try {
      await updateDoc(doc(db, 'users', userId), {
        role: newRole,
        updatedAt: new Date().toISOString()
      });
      setEditingUser(null);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed to update user role:', err);
      setError(getFriendlyFirebaseError(err, 'Failed to update user role.'));
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (isCurrentAdminAccount(userId)) {
      setError('You cannot delete your own active admin account.');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;
    
    try {
      await deleteDoc(doc(db, 'users', userId));
    } catch (err) {
      console.error('Failed to delete user:', err);
      setError(getFriendlyFirebaseError(err, 'Failed to delete user.'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AdminNav />

      <div className="flex justify-between items-end mb-12">
        <div>
          <h1 className="text-4xl font-black uppercase italic tracking-tighter">User Management</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-2">Control access and permissions</p>
        </div>
      </div>

      {error && (
        <div className="mb-8 p-4 bg-red-50 border-2 border-red-200 text-red-600 flex items-center gap-3">
          <AlertCircle className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-widest">{error}</span>
          <button onClick={() => setError('')} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Mobile Card List View */}
      <div className="grid grid-cols-1 gap-4 md:hidden mb-8">
        {users.map((user) => (
          <div key={user.id} className="bg-white border-2 border-black p-5 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-brand-muted rounded-full flex items-center justify-center flex-shrink-0">
                <UserIcon className="w-5 h-5 text-gray-400" />
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-bold uppercase tracking-tight truncate">{user.email}</p>
                <p className="text-[9px] text-gray-400 font-mono truncate">{user.uid}</p>
              </div>
            </div>
            
            <div className="flex justify-between items-center pt-3 border-t border-gray-100 text-xs">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">Role</p>
                <div className="flex items-center gap-1.5 mt-1">
                  {user.role === 'admin' ? (
                    <Shield className="w-3.5 h-3.5 text-red-600" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-blue-600" />
                  )}
                  <span className={`text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${
                    user.role === 'admin' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                  }`}>
                    {user.role}
                  </span>
                </div>
              </div>
              
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">Joined</p>
                <p className="text-[10px] text-gray-700 font-bold uppercase tracking-widest mt-1.5">
                  {formatDate(user.createdAt)}
                </p>
              </div>

              <div>
                <span className="text-[9px] font-black uppercase tracking-widest text-gray-400 block text-right">Actions</span>
                <div className="flex gap-1 mt-1 justify-end">
                  <button 
                    onClick={() => {
                      if (isCurrentAdminAccount(user.id)) {
                        setError('You cannot modify your own admin role.');
                        return;
                      }
                      setEditingUser(user);
                      setIsModalOpen(true);
                    }}
                    className={`p-1.5 transition-colors ${isCurrentAdminAccount(user.id) ? 'opacity-20 cursor-not-allowed' : 'hover:bg-gray-100 text-gray-600'}`}
                    disabled={isCurrentAdminAccount(user.id)}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleDeleteUser(user.id)}
                    className={`p-1.5 transition-colors ${isCurrentAdminAccount(user.id) ? 'opacity-20 cursor-not-allowed' : 'hover:bg-red-100 text-red-600'}`}
                    disabled={isCurrentAdminAccount(user.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white border-2 border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-black text-[10px] uppercase tracking-[0.2em] font-black text-gray-400 bg-gray-50">
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Joined</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-brand-muted rounded-full flex items-center justify-center">
                        <UserIcon className="w-5 h-5 text-gray-400" />
                      </div>
                      <div>
                        <p className="text-sm font-bold uppercase tracking-tight">{user.email}</p>
                        <p className="text-[10px] text-gray-400 font-mono">{user.uid}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {user.role === 'admin' ? (
                        <Shield className="w-4 h-4 text-red-600" />
                      ) : (
                        <UserIcon className="w-4 h-4 text-blue-600" />
                      )}
                      <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded ${
                        user.role === 'admin' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                      }`}>
                        {user.role}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-green-600 uppercase tracking-widest">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-600"></div>
                      Active
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-gray-500 uppercase tracking-widest">
                    {formatDate(user.createdAt)}
                  </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => {
                            if (isCurrentAdminAccount(user.id)) {
                              setError('You cannot modify your own admin role.');
                              return;
                            }
                            setEditingUser(user);
                            setIsModalOpen(true);
                          }}
                          className={`p-2 transition-colors ${isCurrentAdminAccount(user.id) ? 'opacity-20 cursor-not-allowed' : 'hover:bg-gray-100 text-gray-600'}`}
                          title={isCurrentAdminAccount(user.id) ? "Current Session" : "Edit Role"}
                          disabled={isCurrentAdminAccount(user.id)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteUser(user.id)}
                          className={`p-2 transition-colors ${isCurrentAdminAccount(user.id) ? 'opacity-20 cursor-not-allowed' : 'hover:bg-red-50 text-red-600'}`}
                          title={isCurrentAdminAccount(user.id) ? "Current Session" : "Delete User"}
                          disabled={isCurrentAdminAccount(user.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Role Modal */}
      <AnimatePresence>
        {isModalOpen && editingUser && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white border-2 border-black p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]"
            >
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h2 className="text-2xl font-black uppercase italic tracking-tighter">Edit User Role</h2>
                  <p className="text-gray-500 text-xs uppercase tracking-widest mt-1">{editingUser.email}</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-100 transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                <button
                  onClick={() => handleUpdateRole(editingUser.id, 'user')}
                  className={`w-full p-4 border-2 flex items-center justify-between transition-all ${
                    editingUser.role === 'user' ? 'border-black bg-gray-50' : 'border-gray-100 hover:border-black'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <UserIcon className="w-5 h-5" />
                    <div className="text-left">
                      <p className="text-sm font-bold uppercase tracking-tight">Standard User</p>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest">Can browse and shop</p>
                    </div>
                  </div>
                  {editingUser.role === 'user' && <Check className="w-5 h-5" />}
                </button>

                <button
                  onClick={() => handleUpdateRole(editingUser.id, 'admin')}
                  className={`w-full p-4 border-2 flex items-center justify-between transition-all ${
                    editingUser.role === 'admin' ? 'border-black bg-gray-50' : 'border-gray-100 hover:border-black'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-red-600" />
                    <div className="text-left">
                      <p className="text-sm font-bold uppercase tracking-tight">Administrator</p>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest">Full store control</p>
                    </div>
                  </div>
                  {editingUser.role === 'admin' && <Check className="w-5 h-5" />}
                </button>
              </div>

              <div className="mt-8 pt-8 border-t border-gray-100">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-full py-4 border-2 border-black font-black uppercase tracking-widest hover:bg-black hover:text-white transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
