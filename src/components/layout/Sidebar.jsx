import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  ChevronDown,
  CloudSun,
  FileSpreadsheet,
  HelpCircle,
  Home,
  Landmark,
  LogOut,
  Megaphone,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tractor,
  TrendingUp,
  User,
  UserCheck,
  Users,
  Warehouse,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export default function Sidebar({ isOpen, onClose, onLogout }) {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [moreOpen, setMoreOpen] = useState(false);

  const isShopkeeper = currentUser?.type === 'shopkeeper';

  const farmerPrimary = [
    { to: '/farmer', icon: Home, label: t('home'), end: true },
    { to: '/community', icon: Users, label: t('community'), end: true },
    { to: '/farmer/weather', icon: CloudSun, label: t('weather') },
    { to: '/farmer/market-prices', icon: TrendingUp, label: t('marketPrices') },
    { to: '/marketplace', icon: ShoppingCart, label: t('marketplace'), end: true },
    { to: '/farmer/farming-assistant', icon: Sparkles, label: t('farmingAssistant') },
    { to: '/messages', icon: MessageSquare, label: t('messages') },
  ];

  const farmerMore = [
    { to: '/community/network', icon: UserCheck, label: t('myNetwork') },
    { to: '/community/saved', icon: Bookmark, label: t('savedPosts') },
    { to: '/farmer/government-schemes', icon: Landmark, label: t('governmentSchemes') },
    { to: '/marketplace/orders', icon: ShoppingBag, label: t('myOrders') },
    { to: '/settings', icon: Settings, label: t('settings') },
    { to: '/help', icon: HelpCircle, label: t('helpSupport') },
  ];

  const shopkeeperPrimary = [
    { to: '/shopkeeper', icon: Home, label: t('home'), end: true },
    { to: '/community', icon: Users, label: t('community'), end: true },
    { to: '/shopkeeper/products', icon: Package, label: t('myProducts') },
    { to: '/shopkeeper/orders', icon: ShoppingBag, label: t('orders') },
    { to: '/shopkeeper/inventory', icon: Warehouse, label: t('inventory') },
    { to: '/shopkeeper/billing', icon: FileSpreadsheet, label: t('billingInvoices') },
    { to: '/messages', icon: MessageSquare, label: t('messages') },
  ];

  const shopkeeperMore = [
    { to: '/marketplace/rent-equipment', icon: Tractor, label: t('rentEquipment') },
    { to: '/shopkeeper/customers', icon: Users, label: t('customers') },
    { to: '/shopkeeper/analytics', icon: BarChart3, label: t('salesAnalytics') },
    { to: '/shopkeeper/promotions', icon: Megaphone, label: t('promotions') },
    { to: '/community/network', icon: UserCheck, label: t('myNetwork') },
    { to: '/community/saved', icon: Bookmark, label: t('savedPosts') },
    { to: '/settings', icon: Settings, label: t('settings') },
    { to: '/help', icon: HelpCircle, label: t('helpSupport') },
  ];

  const primaryLinks = isShopkeeper ? shopkeeperPrimary : farmerPrimary;
  const moreLinks = isShopkeeper ? shopkeeperMore : farmerMore;

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`} id="appSidebar" aria-label="Sidebar Navigation">
      <div className="sidebar-scroll">
        <div className="sidebar-section-label">
          {isShopkeeper ? t('shopkeeper') : t('farmer')}
        </div>

        <nav className="sidebar-nav">
          {primaryLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={onClose}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-group" style={{ marginTop: '14px' }}>
          <button
            type="button"
            className="sidebar-group-toggle"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
          >
            <span>{t('more')} Tools</span>
            <ChevronDown
              size={14}
              className={!moreOpen ? 'rotated-right' : ''}
              aria-hidden="true"
            />
          </button>

          {moreOpen && (
            <nav className="sidebar-nav">
              {moreLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                    onClick={onClose}
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      <div className="sidebar-footer">
        <NavLink to="/profile/me" className="btn btn-subtle btn-sm" onClick={onClose}>
          <User size={15} aria-hidden="true" />
          <span>{t('myProfile')}</span>
        </NavLink>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onLogout}
        >
          <LogOut size={15} aria-hidden="true" />
          <span>{t('logout')}</span>
        </button>
      </div>
    </aside>
  );
}
