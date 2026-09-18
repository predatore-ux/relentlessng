import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Package, Users, Instagram, Settings } from 'lucide-react';

interface AdminNavProps {
  pendingOrdersCount?: number;
}

export default function AdminNav({ pendingOrdersCount }: AdminNavProps) {
  const location = useLocation();
  const currentPath = location.pathname;

  const links = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, badge: pendingOrdersCount },
    { to: '/admin/products', label: 'Inventory', icon: Package },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/gallery', label: 'Gallery', icon: Instagram },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  const isActive = (to: string, exact?: boolean) => {
    if (exact) {
      return currentPath === to;
    }
    return currentPath === to || currentPath.startsWith(`${to}/`);
  };

  return (
    <div className="mb-8 border-b-2 border-black bg-white">
      <div className="flex items-center overflow-x-auto scrollbar-none gap-2 sm:gap-4 py-2">
        {links.map((link) => {
          const active = isActive(link.to, link.exact);
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-widest whitespace-nowrap transition-all border-2 ${
                active
                  ? 'bg-black text-white border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,0.15)]'
                  : 'bg-white text-gray-700 border-transparent hover:border-gray-300 hover:text-black'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{link.label}</span>
              {typeof link.badge === 'number' && link.badge > 0 && (
                <span
                  className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    active ? 'bg-amber-400 text-black' : 'bg-amber-500 text-white'
                  }`}
                >
                  {link.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
