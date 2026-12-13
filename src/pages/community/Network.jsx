import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mail, UserCheck, UserPlus, X } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useToast } from '../../context/ToastContext';

export default function Network() {
  const { currentUser } = useAuth();
  const {
    profiles,
    notifications,
    getViewerSocial,
    ensureUserProfile,
    toggleFollow,
    sendConnectionRequest,
    cancelConnectionRequest,
    respondConnection,
  } = useCommunity();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState(
    ['discover', 'requests', 'connections', 'following', 'followers'].includes(initialTab)
      ? initialTab
      : 'discover'
  ); // 'discover' | 'requests' | 'connections' | 'following' | 'followers'
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const viewerKey = `${viewerRole}:${identity}`;
  const viewerProfile = ensureUserProfile(viewerKey, currentUser, viewerRole);
  const viewerSocial = getViewerSocial(viewerKey);

  const incomingRequests = notifications.filter(
    (n) => n.type === 'connection_request' && !n.resolved
  );

  const viewerNameLower = (currentUser?.name || '').trim().toLowerCase();
  const allOthers = Object.values(profiles).filter((p) => {
    if (p.id === viewerKey || (currentUser?.id && p.id === currentUser.id)) {
      return false;
    }
    if (
      viewerNameLower &&
      p.name?.trim().toLowerCase() === viewerNameLower &&
      p.role === viewerRole
    ) {
      return false;
    }
    return !viewerSocial.blockedIds.includes(p.id);
  });
  const locations = [...new Set(allOthers.map((p) => p.location).filter(Boolean))];
  const q = search.trim().toLowerCase();

  const filteredList = allOthers.filter((person) => {
    if (tab === 'connections' && !viewerSocial.connections.includes(person.id)) return false;
    if (tab === 'following' && !viewerSocial.following.includes(person.id)) return false;
    if (tab === 'followers' && !viewerSocial.connections.includes(person.id)) return false;
    if (roleFilter !== 'all' && person.role !== roleFilter) return false;
    if (locationFilter !== 'all' && person.location !== locationFilter) return false;
    if (q) {
      const hay = `${person.name} ${person.title} ${person.location} ${(person.expertise || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="My Agricultural Network"
          subtitle="Connect with farmers, verified shopkeepers, and agronomy experts across regions"
        >
          <div className="community-filter-bar">
            <div className="community-filter-pills">
              {[
                { id: 'discover', label: 'Suggested People' },
                { id: 'requests', label: `Requests (${incomingRequests.length + viewerSocial.pendingSent.length})` },
                { id: 'connections', label: `Connections (${viewerSocial.connections.length})` },
                { id: 'following', label: `Following (${viewerSocial.following.length})` },
                { id: 'followers', label: `Followers (${viewerSocial.connections.length})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`community-filter-btn ${tab === item.id ? 'active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {tab === 'requests' ? (
            <div className="dashboard-stack">
              <div>
                <h4 style={{ marginBottom: '10px' }}>Received Requests ({incomingRequests.length})</h4>
                {incomingRequests.length === 0 ? (
                  <p className="post-meta">No pending incoming connection requests.</p>
                ) : (
                  <div className="notification-list">
                    {incomingRequests.map((req) => (
                      <div className="notification-row unread" key={req.id}>
                        <div>
                          <strong>{req.fromName}</strong>
                          <div className="post-meta">{req.text}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              respondConnection(viewerKey, req.id, req.fromId, true);
                              showToast(`Connected with ${req.fromName}`);
                            }}
                          >
                            <UserCheck size={14} /> Accept
                          </button>
                          <button
                            type="button"
                            className="btn btn-subtle btn-sm"
                            onClick={() => {
                              respondConnection(viewerKey, req.id, req.fromId, false);
                              showToast('Request declined.');
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 style={{ marginBottom: '10px' }}>
                  Pending Sent Requests ({viewerSocial.pendingSent.length})
                </h4>
                {viewerSocial.pendingSent.length === 0 ? (
                  <p className="post-meta">No outgoing connection requests awaiting reply.</p>
                ) : (
                  <div className="notification-list">
                    {viewerSocial.pendingSent.map((id) => (
                      <div className="notification-row" key={id}>
                        <div>
                          <strong>{profiles[id]?.name || id}</strong>
                          <div className="post-meta">{profiles[id]?.title}</div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            cancelConnectionRequest(viewerKey, id);
                            showToast('Connection request cancelled.');
                          }}
                        >
                          <X size={14} /> Cancel Request
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="filter-row" style={{ marginBottom: '16px' }}>
                <div className="form-group">
                  <label>Search Network</label>
                  <SearchBar
                    value={search}
                    onChange={setSearch}
                    placeholder="Search name, crop, business, or location..."
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="netRole">Role</label>
                  <select
                    id="netRole"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                  >
                    <option value="all">All Roles</option>
                    <option value="farmer">Farmers</option>
                    <option value="shopkeeper">Shopkeepers</option>
                    <option value="expert">Experts</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="netLoc">Location</label>
                  <select
                    id="netLoc"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                  >
                    <option value="all">All Locations</option>
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredList.length === 0 ? (
                <EmptyState
                  title="No matching network profiles"
                  description="Try adjusting your role, location, or search filter."
                />
              ) : (
                <div className="directory-grid">
                  {filteredList.map((person) => {
                    const isFollowing = viewerSocial.following.includes(person.id);
                    const isConnected = viewerSocial.connections.includes(person.id);
                    const isPending = viewerSocial.pendingSent.includes(person.id);

                    return (
                      <div className="directory-card" key={person.id}>
                        <div className="post-header" style={{ marginBottom: '10px' }}>
                          <div
                            className={`post-avatar ${
                              person.role === 'shopkeeper'
                                ? 'seller-avatar'
                                : person.role === 'expert'
                                  ? 'expert-avatar'
                                  : ''
                            }`}
                          >
                            {person.initials}
                          </div>
                          <div>
                            <div className="post-author-row">
                              <Link
                                to={`/profile/${encodeURIComponent(person.id)}`}
                                className="post-author-link"
                              >
                                {person.name}
                              </Link>
                              {person.verified && (
                                <span className="verified-badge">
                                  <CheckCircle2 size={11} /> Verified
                                </span>
                              )}
                            </div>
                            <div className="post-meta">
                              {person.role} • {person.location}
                            </div>
                          </div>
                        </div>

                        <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                          {person.title}
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                          {person.experience}
                        </p>

                        <div className="directory-card-actions">
                          {isConnected ? (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => navigate(`/messages?to=${encodeURIComponent(person.id)}`)}
                            >
                              <Mail size={14} /> Message
                            </button>
                          ) : isPending ? (
                            <button
                              type="button"
                              className="btn btn-subtle btn-sm"
                              onClick={() => {
                                cancelConnectionRequest(viewerKey, person.id);
                                showToast('Request cancelled.');
                              }}
                            >
                              Cancel
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                sendConnectionRequest(viewerKey, person.id, {
                                  name: viewerProfile.name,
                                  role: viewerProfile.role,
                                });
                                showToast(`Connection request sent to ${person.name}`);
                              }}
                            >
                              <UserPlus size={14} /> Connect
                            </button>
                          )}

                          <button
                            type="button"
                            className={`btn btn-sm ${isFollowing ? 'btn-subtle' : 'btn-outline'}`}
                            onClick={() => toggleFollow(viewerKey, person.id)}
                          >
                            {isFollowing ? 'Following' : 'Follow'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}

