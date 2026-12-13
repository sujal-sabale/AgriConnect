import { Link } from 'react-router-dom';
import {
  ChevronDown,
  HelpCircle,
  LogOut,
  Settings,
  User,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function ProfileDropdown({
  currentUser,
  isOpen,
  onToggle,
  onClose,
  onLogout,
  menuRef,
}) {
  const { t } = useLanguage();

  const displayName = currentUser?.name
    ? currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1)
    : 'User';
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const roleLabel =
    currentUser?.type === 'shopkeeper' ? t('shopkeeper') : t('farmer');

  return (
    <div className="user-info active" ref={menuRef}>
      <button
        type="button"
        className="user-details-btn"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        <div
          className={`user-avatar ${
            currentUser?.type === 'shopkeeper' ? 'shopkeeper-avatar-bg' : ''
          }`}
        >
          {avatarLetter}
        </div>
        <div className="user-meta-stack">
          <span className="user-name">{displayName}</span>
          <span className="user-role-pill">{roleLabel}</span>
        </div>
        <ChevronDown
          size={15}
          className={`chevron-icon ${isOpen ? 'rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="user-dropdown active" role="menu">
          <div className="dropdown-user-header">
            <strong>{displayName}</strong>
            <span>{currentUser?.email}</span>
          </div>

          <Link to="/profile/me" className="dropdown-item" onClick={onClose} role="menuitem">
            <User size={16} aria-hidden="true" />
            <span>{t('myProfile')}</span>
          </Link>
          <Link to="/settings" className="dropdown-item" onClick={onClose} role="menuitem">
            <Settings size={16} aria-hidden="true" />
            <span>{t('settings')}</span>
          </Link>
          <Link to="/help" className="dropdown-item" onClick={onClose} role="menuitem">
            <HelpCircle size={16} aria-hidden="true" />
            <span>{t('helpSupport')}</span>
          </Link>

          <div className="dropdown-divider" />

          <button
            type="button"
            className="dropdown-item danger"
            onClick={onLogout}
            role="menuitem"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{t('logout')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

