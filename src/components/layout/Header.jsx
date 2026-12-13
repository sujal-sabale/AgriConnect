import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronDown,
  Globe,
  Menu,
  MessageSquare,
  ShoppingCart,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { languageNames, useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import ProfileDropdown from './ProfileDropdown';

const LANG_OPTIONS = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'hi', short: 'HI', label: 'हिंदी (Hindi)' },
  { code: 'mr', short: 'MR', label: 'मराठी (Marathi)' },
];

export default function Header({ showUserMenu = false, onToggleSidebar }) {
  const { currentUser, logout } = useAuth();
  const { currentLang, changeLanguage, t, isTranslating } = useLanguage();
  const { notifications, unreadMessageCount, markAllNotificationsRead } = useCommunity();
  const { cart } = useMarketplace();
  const navigate = useNavigate();

  const [langOpen, setLangOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const langRef = useRef(null);
  const userRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const unreadCount = notifications.filter((item) => !item.read).length;
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleLogout = () => {
    setUserOpen(false);
    logout();
    navigate('/login');
  };

  const homePath = currentUser?.type === 'shopkeeper' ? '/shopkeeper' : '/farmer';

  return (
    <header className="header">
      <div className="header-inner">
        <div className="nav-left">
          {onToggleSidebar && (
            <button
              type="button"
              className="sidebar-toggle"
              onClick={onToggleSidebar}
              aria-label="Toggle navigation menu"
            >
              <Menu size={20} />
            </button>
          )}
          <Link
            to={currentUser?.type ? homePath : '/login'}
            className="logo"
            data-no-translate="true"
          >
            <img src="Assets/logo.png" alt="AgriConnect Logo" className="site-logo" />
            <span className="logo-text">{t('brandName')}</span>
          </Link>
        </div>

        <div className="nav-right">
          <div className="language-selector" ref={langRef} data-no-translate="true">
            <button
              type="button"
              className="language-btn"
              onClick={() => setLangOpen((prev) => !prev)}
              aria-expanded={langOpen}
            >
              <Globe size={16} aria-hidden="true" />
              <span id="currentLanguage">
                {isTranslating ? '...' : languageNames[currentLang]}
              </span>
              <ChevronDown
                size={14}
                className={langOpen ? 'rotated' : ''}
                aria-hidden="true"
              />
            </button>

            {langOpen && (
              <div className="language-dropdown active" role="menu">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    className="language-option"
                    onClick={() => {
                      changeLanguage(opt.code);
                      setLangOpen(false);
                    }}
                    role="menuitem"
                  >
                    <span>
                      <span className="lang-code">{opt.short}</span>
                      {opt.label}
                    </span>
                    {currentLang === opt.code && <Check size={14} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {showUserMenu && currentUser?.type && (
            <>
              {currentUser.type !== 'shopkeeper' && (
                <Link
                  to="/marketplace/cart"
                  className="header-icon-btn"
                  aria-label={t('cart')}
                  title={t('cart')}
                >
                  <ShoppingCart size={18} />
                  {cartCount > 0 && <span className="header-badge">{cartCount}</span>}
                </Link>
              )}

              <Link
                to="/messages"
                className="header-icon-btn hide-xs"
                aria-label={t('messages')}
                title={t('messages')}
              >
                <MessageSquare size={18} />
                {unreadMessageCount > 0 && (
                  <span className="header-badge">{unreadMessageCount}</span>
                )}
              </Link>

              <div className="notif-menu-wrap" ref={notifRef}>
                <button
                  type="button"
                  className="header-icon-btn"
                  onClick={() => {
                    const nextOpen = !notifOpen;
                    setNotifOpen(nextOpen);
                    if (nextOpen && unreadCount > 0) {
                      markAllNotificationsRead();
                    }
                  }}
                  aria-label={t('notifications')}
                  aria-expanded={notifOpen}
                >
                  <Bell size={18} />
                  {unreadCount > 0 && <span className="header-badge">{unreadCount}</span>}
                </button>

                {notifOpen && (
                  <div className="notif-dropdown" role="menu">
                    <div className="notif-dropdown-head">
                      <strong>{t('notifications')}</strong>
                      <span className="post-meta" style={{ fontSize: '12px' }}>
                        All caught up
                      </span>
                    </div>
                    <div className="notif-dropdown-list">
                      {notifications.length === 0 ? (
                        <div className="notif-dropdown-item">
                          <span className="notif-item-text text-muted">No notifications yet</span>
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((item) => (
                          <Link
                            key={item.id}
                            to="/notifications"
                            className={`notif-dropdown-item ${item.read ? '' : 'unread'}`}
                            onClick={() => setNotifOpen(false)}
                          >
                            <span className="notif-item-text">{item.text}</span>
                            <span className="notif-item-time">{item.time}</span>
                          </Link>
                        ))
                      )}
                    </div>
                    <Link
                      to="/notifications"
                      className="notif-dropdown-footer"
                      onClick={() => setNotifOpen(false)}
                    >
                      {t('viewAll')} {t('notifications')}
                    </Link>
                  </div>
                )}
              </div>

              <ProfileDropdown
                currentUser={currentUser}
                isOpen={userOpen}
                onToggle={() => setUserOpen((prev) => !prev)}
                onClose={() => setUserOpen(false)}
                onLogout={handleLogout}
                menuRef={userRef}
              />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
