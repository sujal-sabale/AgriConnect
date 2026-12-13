import { useState } from 'react';
import { Check, Layers, Mail, Plus, UserCheck, Users } from 'lucide-react';

export function GroupsPanel({
  groups,
  viewerSocial,
  searchQuery,
  onToggleJoin,
  onOpenGroupFeed,
  onOpenGroupChat,
  onOpenCreateGroup,
}) {
  const q = searchQuery.trim().toLowerCase();
  const visibleGroups = groups.filter(
    (g) =>
      !q ||
      g.name.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q)
  );

  return (
    <div>
      <div className="community-panel-header">
        <div>
          <h4>Crop &amp; Regional Groups</h4>
          <p className="post-meta">Join focused discussions with growers, suppliers, and experts.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onOpenCreateGroup}>
          <Plus size={14} /> New Group
        </button>
      </div>

      {visibleGroups.length === 0 ? (
        <div className="empty-state">
          <Layers size={28} />
          <h4>No matching groups</h4>
          <p>Try a different search keyword or start a new discussion group.</p>
        </div>
      ) : (
        <div className="directory-grid">
          {visibleGroups.map((group) => {
            const joined = viewerSocial.joinedGroups.includes(group.id);
            return (
              <div className="directory-card" key={group.id}>
                <div className="directory-card-top">
                  <span className="role-tag farmer">{group.category}</span>
                  <span className="post-meta">{group.memberCount} members</span>
                </div>
                <h4 style={{ margin: '10px 0 6px 0' }}>{group.name}</h4>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '14px' }}>
                  {group.description}
                </p>
                <div className="directory-card-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${joined ? 'btn-subtle' : 'btn-primary'}`}
                    onClick={() => onToggleJoin(group.id)}
                  >
                    {joined ? <Check size={14} /> : <UserCheck size={14} />}{' '}
                    {joined ? 'Joined' : 'Join Group'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => onOpenGroupFeed(group.id)}
                  >
                    View Posts
                  </button>
                  {joined && onOpenGroupChat && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => onOpenGroupChat(group.id)}
                    >
                      <Mail size={13} /> Chat
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PeopleDirectoryPanel({
  profiles,
  viewerProfileId,
  viewerSocial,
  searchQuery,
  onOpenProfile,
  onToggleFollow,
  onConnect,
  onStartMessage,
}) {
  const [roleFilter, setRoleFilter] = useState('all');
  const q = searchQuery.trim().toLowerCase();

  const list = Object.values(profiles).filter((profile) => {
    if (profile.id === viewerProfileId) return false;
    if (viewerSocial.blockedIds.includes(profile.id)) return false;
    if (roleFilter === 'connected' && !viewerSocial.connections.includes(profile.id)) return false;
    if (roleFilter === 'following' && !viewerSocial.following.includes(profile.id)) return false;
    if (
      roleFilter !== 'all' &&
      roleFilter !== 'connected' &&
      roleFilter !== 'following' &&
      profile.role !== roleFilter
    ) {
      return false;
    }
    if (!q) return true;
    return (
      profile.name.toLowerCase().includes(q) ||
      profile.title.toLowerCase().includes(q) ||
      profile.location.toLowerCase().includes(q) ||
      (profile.expertise || []).some((e) => e.toLowerCase().includes(q))
    );
  });

  return (
    <div>
      <div className="community-filter-bar">
        <span className="community-filter-info">
          Showing {list.length} community members, shops &amp; experts
        </span>
        <div className="community-filter-pills">
          {[
            { id: 'all', label: 'All' },
            { id: 'farmer', label: 'Farmers' },
            { id: 'shopkeeper', label: 'Shopkeepers' },
            { id: 'expert', label: 'Experts' },
            { id: 'connected', label: 'Connections' },
            { id: 'following', label: 'Following' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`community-filter-btn ${roleFilter === tab.id ? 'active' : ''}`}
              onClick={() => setRoleFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <Users size={28} />
          <h4>No matching profiles found</h4>
          <p>Adjust your search or role filter to discover farmers, shops, and experts.</p>
        </div>
      ) : (
        <div className="directory-grid">
          {list.map((profile) => {
            const isFollowing = viewerSocial.following.includes(profile.id);
            const isConnected = viewerSocial.connections.includes(profile.id);
            const isPending = viewerSocial.pendingSent.includes(profile.id);
            const roleLabel =
              profile.role === 'expert'
                ? 'Expert'
                : profile.role === 'shopkeeper'
                  ? 'Shopkeeper'
                  : 'Farmer';

            return (
              <div className="directory-card" key={profile.id}>
                <div className="post-header" style={{ marginBottom: '10px' }}>
                  <div
                    className={`post-avatar ${
                      profile.role === 'shopkeeper'
                        ? 'seller-avatar'
                        : profile.role === 'expert'
                          ? 'expert-avatar'
                          : ''
                    }`}
                  >
                    {profile.initials}
                  </div>
                  <div>
                    <div className="post-author-row">
                      <button
                        type="button"
                        className="post-author-link"
                        onClick={() => onOpenProfile(profile.id, profile)}
                      >
                        {profile.name}
                      </button>
                      {profile.verified && (
                        <span className="verified-badge">
                          Verified
                        </span>
                      )}
                    </div>
                    <div className="post-meta">
                      {roleLabel} • {profile.location}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                  {profile.title}
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                  {profile.experience}
                </p>

                <div className="profile-tags-wrap" style={{ marginBottom: '14px' }}>
                  {(profile.expertise || []).slice(0, 3).map((tag) => (
                    <span className="expertise-chip" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="directory-card-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${isFollowing ? 'btn-subtle' : 'btn-outline'}`}
                    onClick={() => onToggleFollow(profile.id)}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${isConnected ? 'btn-subtle' : 'btn-primary'}`}
                    disabled={isConnected || isPending}
                    onClick={() => onConnect(profile.id)}
                  >
                    {isConnected ? 'Connected' : isPending ? 'Pending' : 'Connect'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => onStartMessage(profile.id)}
                  >
                    <Mail size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

