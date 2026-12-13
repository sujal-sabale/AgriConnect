import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Lock, ShieldAlert, User } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services';

export default function Settings() {
  const { currentUser } = useAuth();
  const { profiles, getViewerSocial, updateNotifPrefs, toggleBlockUser } = useCommunity();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const viewerKey = `${viewerRole}:${identity}`;
  const viewerSocial = getViewerSocial(viewerKey);
  const prefs = viewerSocial.notifPrefs || {
    interactions: true,
    connections: true,
    messages: true,
    alerts: true,
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      showToast('Enter both your current password and new password.', true);
      return;
    }
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', true);
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match.', true);
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully!');
    } catch (err) {
      showToast(err?.message || 'Unable to change password right now.', true);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack" style={{ maxWidth: '820px' }}>
        <DashboardCard
          title={t('settings')}
          subtitle="Manage account security, alert preferences, and blocked users"
        >
          <div className="detail-list" style={{ marginBottom: '18px' }}>
            <div className="detail-row">
              <span className="detail-label">Account Holder</span>
              <span className="detail-value">{currentUser?.name || 'User'}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Email</span>
              <span className="detail-value">{currentUser?.email || '—'}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Role</span>
              <span className="detail-value" style={{ textTransform: 'capitalize' }}>
                {viewerRole}
              </span>
            </div>
            {viewerRole === 'shopkeeper' && currentUser?.shopName && (
              <div className="detail-row">
                <span className="detail-label">Shop Name</span>
                <span className="detail-value">{currentUser.shopName}</span>
              </div>
            )}
            <div className="detail-row">
              <span className="detail-label">Location</span>
              <span className="detail-value">{currentUser?.location || 'India'}</span>
            </div>
          </div>

          <Link to="/profile/me" className="btn btn-outline btn-sm">
            <User size={14} /> Edit Profile Details in My Profile
          </Link>
        </DashboardCard>

        <DashboardCard
          title="Change Password"
          subtitle="Update your account password to keep your AgriConnect account secure"
        >
          <form onSubmit={handlePasswordSubmit}>
            <div className="two-col-form">
              <div className="form-group">
                <label htmlFor="curPassword">Current Password</label>
                <input
                  id="curPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
              <div className="form-group">
                <label htmlFor="newPassword">New Password</label>
                <input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div className="form-group" style={{ maxWidth: '360px' }}>
              <label htmlFor="confirmPassword">Confirm New Password</label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={savingPassword}
            >
              <Lock size={14} /> {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </DashboardCard>

        <DashboardCard
          title="Notification Preferences"
          subtitle="Choose which activity alerts you want to receive"
        >
          <div className="compact-list">
            {[
              { key: 'interactions', label: 'Likes, comments & replies on posts' },
              { key: 'connections', label: 'Connection requests & acceptances' },
              { key: 'messages', label: 'Direct message notifications' },
              {
                key: 'alerts',
                label:
                  viewerRole === 'shopkeeper'
                    ? 'Low stock & order notifications'
                    : 'Weather & mandi advisories',
              },
            ].map((item) => (
              <label key={item.key} className="compact-list-row pref-toggle-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Bell size={14} className="text-brand" /> {item.label}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={() => {
                    updateNotifPrefs(viewerKey, {
                      ...prefs,
                      [item.key]: !prefs[item.key],
                    });
                    showToast('Notification preference updated.');
                  }}
                />
              </label>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard
          title="Blocked Accounts"
          subtitle="Unblock users if you want to see their posts or exchange messages again"
        >
          {viewerSocial.blockedIds.length === 0 ? (
            <p className="post-meta">
              <Check size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
              No blocked accounts right now.
            </p>
          ) : (
            <div className="compact-list">
              {viewerSocial.blockedIds.map((id) => (
                <div key={id} className="compact-list-row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <ShieldAlert size={14} /> {profiles[id]?.name || id}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      toggleBlockUser(viewerKey, id);
                      showToast('User unblocked.');
                    }}
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
