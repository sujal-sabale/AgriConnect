import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, ShieldAlert, UserCheck } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';

export default function Notifications() {
  const { currentUser } = useAuth();
  const {
    notifications,
    profiles,
    getViewerSocial,
    respondConnection,
    markNotificationRead,
    markAllNotificationsRead,
    toggleBlockUser,
    updateNotifPrefs,
  } = useCommunity();
  const { shopProducts } = useMarketplace();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    if (!notifications.some((n) => !n.read)) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) markAllNotificationsRead();
    });
    return () => {
      active = false;
    };
  }, [notifications, markAllNotificationsRead]);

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

  const lowStockItems =
    viewerRole === 'shopkeeper'
      ? shopProducts.filter(
          (p) =>
            Number(p.stockQty ?? 0) <= 10 ||
            p.stockStatus === 'low-stock' ||
            p.stockStatus === 'out-of-stock'
        )
      : [];

  const roleAlerts =
    viewerRole === 'shopkeeper'
      ? lowStockItems.length > 0
        ? [
            {
              id: 'role-shop-low-stock',
              type: 'alert',
              text: `Inventory Alert: ${lowStockItems
                .slice(0, 3)
                .map((p) => p.name)
                .join(', ')}${lowStockItems.length > 3 ? ` and ${lowStockItems.length - 3} more` : ''} ${
                lowStockItems.length === 1 ? 'is' : 'are'
              } low on stock (10 units or below).`,
              time: 'Live',
              read: true,
            },
          ]
        : []
      : [
          {
            id: 'role-farm-1',
            type: 'alert',
            text: 'Weather & Mandi Digest: Check updated weather advisories and reference market rates.',
            time: 'Today',
            read: true,
          },
        ];

  const allItems = [...roleAlerts, ...notifications].filter((item) => {
    if (categoryFilter === 'all') return true;
    return item.type === categoryFilter;
  });

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Notifications Center"
          subtitle="Connection requests, community replies, messages, and role-relevant alerts"
          action={
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                markAllNotificationsRead();
                showToast('All notifications marked as read.');
              }}
            >
              <Check size={14} /> Mark All as Read
            </button>
          }
        >
          <div className="community-filter-bar">
            <div className="community-filter-pills">
              {[
                { id: 'all', label: 'All' },
                { id: 'connection_request', label: 'Connections' },
                { id: 'message', label: 'Messages' },
                { id: 'interaction', label: 'Community' },
                { id: 'alert', label: viewerRole === 'shopkeeper' ? 'Inventory' : 'Advisories' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`community-filter-btn ${categoryFilter === cat.id ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {allItems.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications in this category"
              description="New interactions, connection requests, and alerts will appear here."
            />
          ) : (
            <div className="notification-list">
              {allItems.map((item) => (
                <div
                  key={item.id}
                  className={`notification-row ${item.read ? '' : 'unread'}`}
                >
                  <div className="notification-row-main">
                    <Bell size={16} className="text-brand" />
                    <div>
                      <div style={{ fontSize: '14px' }}>{item.text}</div>
                      <div className="post-meta">{item.time}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {item.type === 'connection_request' && !item.resolved && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            respondConnection(viewerKey, item.id, item.fromId, true);
                            showToast('Connection accepted!');
                          }}
                        >
                          <UserCheck size={14} /> Accept
                        </button>
                        <button
                          type="button"
                          className="btn btn-subtle btn-sm"
                          onClick={() => {
                            respondConnection(viewerKey, item.id, item.fromId, false);
                            showToast('Request declined.');
                          }}
                        >
                          Ignore
                        </button>
                      </>
                    )}
                    {item.type === 'message' && item.fromId && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate(`/messages?to=${encodeURIComponent(item.fromId)}`)}
                      >
                        Reply
                      </button>
                    )}
                    {!item.read && !String(item.id).startsWith('role-') && (
                      <button
                        type="button"
                        className="btn btn-subtle btn-sm"
                        onClick={() => markNotificationRead(item.id)}
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <div className="two-col-home-grid">
          <DashboardCard title="Notification Preferences" subtitle="Choose which alerts appear first">
            <div className="compact-list">
              {[
                { key: 'interactions', label: 'Likes, comments & reposts' },
                { key: 'connections', label: 'Connection requests & network updates' },
                { key: 'messages', label: 'Direct messages' },
                {
                  key: 'alerts',
                  label:
                    viewerRole === 'shopkeeper'
                      ? 'Inventory & order alerts'
                      : 'Weather, mandi & scheme alerts',
                },
              ].map((row) => (
                <label className="compact-list-row pref-toggle-row" key={row.key}>
                  <span>{row.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[row.key])}
                    onChange={(e) =>
                      updateNotifPrefs(viewerKey, { [row.key]: e.target.checked })
                    }
                  />
                </label>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard
            title="Blocked Accounts & Safety"
            subtitle="Manage blocked profiles and submitted reports"
          >
            {viewerSocial.blockedIds.length === 0 ? (
              <div className="post-meta">
                <ShieldAlert size={15} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                No accounts blocked. Reports submitted: {viewerSocial.reports.length}.
              </div>
            ) : (
              <div className="notification-list">
                {viewerSocial.blockedIds.map((id) => (
                  <div className="notification-row" key={id}>
                    <span>{profiles[id]?.name || id}</span>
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
      </div>
    </DashboardLayout>
  );
}

