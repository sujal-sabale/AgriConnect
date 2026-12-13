import { NavLink } from 'react-router-dom';
import { Home, MessageSquare, ShoppingBag, ShoppingCart, User, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useLanguage } from '../../context/LanguageContext';

export default function MobileNavigation() {
  const { currentUser } = useAuth();
  const { unreadMessageCount } = useCommunity();
  const { t } = useLanguage();

  const isShopkeeper = currentUser?.type === 'shopkeeper';
  const homePath = isShopkeeper ? '/shopkeeper' : '/farmer';

  const items = [
    { to: homePath, icon: Home, label: t('home'), end: true },
    { to: '/community', icon: Users, label: t('community') },
    isShopkeeper
      ? { to: '/shopkeeper/orders', icon: ShoppingBag, label: t('orders') }
      : { to: '/marketplace', icon: ShoppingCart, label: t('marketplace') },
    { to: '/messages', icon: MessageSquare, label: t('messages') },
    { to: '/profile/me', icon: User, label: t('profile') },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Primary Navigation">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `mobile-nav-item ${isActive ? 'active' : ''}`
            }
            style={{ position: 'relative' }}
          >
            <Icon size={20} aria-hidden="true" />
            {item.to === '/messages' && unreadMessageCount > 0 && (
              <span className="header-badge" style={{ top: '2px', right: '14px' }}>
                {unreadMessageCount}
              </span>
            )}
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

