import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Mail,
  MapPin,
  Plus,
  Check,
  UserPlus,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';

export default function Profile() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const { currentUser, updateSessionUser } = useAuth();
  const {
    posts,
    profiles,
    getViewerSocial,
    ensureUserProfile,
    updateMyProfile,
    toggleFollow,
    sendConnectionRequest,
    toggleBlockUser,
  } = useCommunity();
  const { allShopProducts } = useMarketplace();
  const { showToast } = useToast();

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const viewerKey = `${viewerRole}:${identity}`;
  const viewerProfile = ensureUserProfile(viewerKey, currentUser, viewerRole);
  const viewerSocial = getViewerSocial(viewerKey);

  const decodedId = id && id !== 'me' ? decodeURIComponent(id) : viewerKey;
  const isSelf =
    decodedId === viewerKey ||
    Boolean(currentUser?.id && decodedId === currentUser.id);
  const profile = isSelf ? viewerProfile : profiles[decodedId] || viewerProfile;

  const [editing, setEditing] = useState(isSelf && searchParams.get('edit') === '1');
  const [form, setForm] = useState({
    name: profile.name || '',
    title: profile.title || '',
    location: profile.location || '',
    experience: profile.experience || '',
    expertise: (profile.expertise || []).join(', '),
    bio: profile.bio || '',
    techniques: profile.techniques || '',
    achievements: profile.achievements || '',
    shopName: (isSelf ? currentUser?.shopName : '') || profile.shopName || '',
    shopAddress: (isSelf ? currentUser?.shopAddress : '') || profile.shopAddress || '',
    shopCategory: (isSelf ? currentUser?.shopCategory : '') || profile.shopCategory || '',
    gstNumber: (isSelf ? currentUser?.gstNumber : '') || profile.gstNumber || '',
    certifications: profile.certifications || '',
    contactInfo: profile.contactInfo || '',
  });

  const isFollowing = viewerSocial.following.includes(profile.id);
  const isConnected = viewerSocial.connections.includes(profile.id);
  const isPending = viewerSocial.pendingSent.includes(profile.id);
  const isBlocked = viewerSocial.blockedIds.includes(profile.id);

  const matchAuthorIds = isSelf
    ? [profile.id, viewerKey, currentUser?.id].filter(Boolean)
    : [profile.id];
  const recentPosts = posts
    .filter((p) => p.authorId && matchAuthorIds.includes(p.authorId))
    .slice(0, 4);

  const handleSave = (e) => {
    e.preventDefault();
    const updated = {
      ...profile,
      name: form.name.trim() || profile.name,
      initials: (form.name.trim() || profile.name).charAt(0).toUpperCase(),
      title: form.title.trim(),
      location: form.location.trim(),
      experience: form.experience.trim(),
      expertise: form.expertise
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      bio: form.bio.trim(),
      techniques: form.techniques.trim(),
      achievements: form.achievements.trim(),
      shopName: form.shopName.trim(),
      shopAddress: form.shopAddress.trim(),
      shopCategory: form.shopCategory.trim(),
      gstNumber: form.gstNumber.trim().toUpperCase(),
      certifications: form.certifications.trim(),
      contactInfo: form.contactInfo.trim(),
    };
    updateMyProfile(viewerKey, updated);
    updateSessionUser({
      name: updated.name,
      location: updated.location,
      bio: updated.bio,
      expertise: updated.expertise,
      ...(viewerRole === 'shopkeeper'
        ? {
            shopName: updated.shopName,
            shopAddress: updated.shopAddress,
            shopCategory: updated.shopCategory,
            gstNumber: updated.gstNumber,
          }
        : {}),
    });
    setEditing(false);
    if (searchParams.has('edit')) {
      searchParams.delete('edit');
      setSearchParams(searchParams);
    }
    showToast('Profile saved!');
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack" style={{ maxWidth: '920px' }}>
        <div className="linkedin-profile-card">
          <div className="profile-cover-strip tall" />
          <div className="profile-full-header">
            <div className="profile-full-avatar-row">
              <div
                className={`post-avatar profile-full-avatar ${
                  profile.role === 'shopkeeper'
                    ? 'seller-avatar'
                    : profile.role === 'expert'
                      ? 'expert-avatar'
                      : ''
                }`}
              >
                {profile.initials}
              </div>

              <div className="profile-full-actions">
                {isSelf ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setEditing((prev) => !prev)}
                  >
                    <Edit3 size={14} /> {editing ? 'Close Editor' : 'Edit Profile'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`btn btn-sm ${isFollowing ? 'btn-subtle' : 'btn-outline'}`}
                      onClick={() => toggleFollow(viewerKey, profile.id)}
                    >
                      {isFollowing ? <Check size={14} /> : <Plus size={14} />}{' '}
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isConnected || isPending}
                      onClick={() => {
                        sendConnectionRequest(viewerKey, profile.id, {
                          name: viewerProfile.name,
                          role: viewerProfile.role,
                        });
                        showToast('Connection request sent!');
                      }}
                    >
                      <UserPlus size={14} />{' '}
                      {isConnected ? 'Connected' : isPending ? 'Pending' : 'Connect'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => navigate(`/messages?to=${encodeURIComponent(profile.id)}`)}
                    >
                      <Mail size={14} /> Message
                    </button>
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm"
                      style={{ color: 'var(--error)' }}
                      onClick={() => {
                        toggleBlockUser(viewerKey, profile.id);
                        showToast(isBlocked ? 'User unblocked.' : 'User blocked.');
                      }}
                    >
                      <Ban size={14} /> {isBlocked ? 'Unblock' : 'Block'}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="post-author-row" style={{ marginTop: '10px' }}>
              <h2 style={{ margin: 0 }}>{profile.name}</h2>
              {profile.verified && (
                <span className="verified-badge">
                  <CheckCircle2 size={13} /> Verified
                </span>
              )}
              <span className={`role-tag ${profile.role}`}>
                {profile.role === 'shopkeeper'
                  ? 'Shopkeeper'
                  : profile.role === 'expert'
                    ? 'Expert'
                    : 'Farmer'}
              </span>
            </div>

            <p style={{ fontSize: '15px', color: 'var(--text-primary)', margin: '4px 0' }}>
              {profile.title}
            </p>
            <div className="post-meta" style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <MapPin size={14} /> {profile.location}
              </span>
              {isSelf ? (
                <>
                  <span>
                    <strong>{viewerSocial.connections.length}</strong> connections
                  </span>
                  <span>
                    <strong>{viewerSocial.following.length}</strong> following
                  </span>
                </>
              ) : (
                <span>
                  <strong>{recentPosts.length}</strong> recent post(s)
                </span>
              )}
            </div>
          </div>
        </div>

        {editing && isSelf && (
          <DashboardCard title="Edit Public Professional Profile">
            <form onSubmit={handleSave}>
              <div className="two-col-form">
                <div className="form-group">
                  <label>Full Name / Display Name</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Headline / Specialization</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
              </div>
              <div className="two-col-form">
                <div className="form-group">
                  <label>Location</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>
                    {profile.role === 'shopkeeper'
                      ? 'Product Categories (comma-separated)'
                      : 'Crops Grown & Interests (comma-separated)'}
                  </label>
                  <input
                    type="text"
                    value={form.expertise}
                    onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Experience</label>
                <input
                  type="text"
                  value={form.experience}
                  onChange={(e) => setForm({ ...form, experience: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>About</label>
                <textarea
                  rows="3"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </div>

              {profile.role === 'shopkeeper' ? (
                <>
                  <div className="two-col-form">
                    <div className="form-group">
                      <label>Shop / Store Name</label>
                      <input
                        type="text"
                        value={form.shopName}
                        onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label>Store Category</label>
                      <input
                        type="text"
                        value={form.shopCategory}
                        onChange={(e) => setForm({ ...form, shopCategory: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="two-col-form">
                    <div className="form-group">
                      <label>Shop Address</label>
                      <input
                        type="text"
                        value={form.shopAddress}
                        onChange={(e) => setForm({ ...form, shopAddress: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label>GSTIN / License No.</label>
                      <input
                        type="text"
                        value={form.gstNumber}
                        onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Certifications &amp; Contact Info</label>
                    <input
                      type="text"
                      value={form.certifications}
                      onChange={(e) => setForm({ ...form, certifications: e.target.value })}
                    />
                  </div>
                </>
              ) : (
                <div className="two-col-form">
                  <div className="form-group">
                    <label>Farming Techniques</label>
                    <input
                      type="text"
                      value={form.techniques}
                      onChange={(e) => setForm({ ...form, techniques: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Achievements</label>
                    <input
                      type="text"
                      value={form.achievements}
                      onChange={(e) => setForm({ ...form, achievements: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="modal-actions-end">
                <button
                  type="button"
                  className="btn btn-subtle"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Profile
                </button>
              </div>
            </form>
          </DashboardCard>
        )}

        <div className="two-col-home-grid">
          <DashboardCard title="About & Background">
            <p style={{ marginBottom: '12px', fontSize: '14px' }}>{profile.bio}</p>
            <div className="detail-list">
              <div className="detail-row">
                <strong>Experience</strong>
                <span style={{ textAlign: 'right', maxWidth: '66%' }}>{profile.experience}</span>
              </div>
              {profile.role === 'shopkeeper' ? (
                <>
                  {( (isSelf ? currentUser?.shopName : '') || profile.shopName ) && (
                    <div className="detail-row">
                      <strong>Shop Name</strong>
                      <span>{(isSelf ? currentUser?.shopName : '') || profile.shopName}</span>
                    </div>
                  )}
                  {( (isSelf ? currentUser?.shopCategory : '') || profile.shopCategory ) && (
                    <div className="detail-row">
                      <strong>Store Category</strong>
                      <span>{(isSelf ? currentUser?.shopCategory : '') || profile.shopCategory}</span>
                    </div>
                  )}
                  {( (isSelf ? currentUser?.shopAddress : '') || profile.shopAddress ) && (
                    <div className="detail-row">
                      <strong>Shop Address</strong>
                      <span>{(isSelf ? currentUser?.shopAddress : '') || profile.shopAddress}</span>
                    </div>
                  )}
                  {( (isSelf ? currentUser?.gstNumber : '') || profile.gstNumber ) && (
                    <div className="detail-row">
                      <strong>GSTIN / License</strong>
                      <span>{(isSelf ? currentUser?.gstNumber : '') || profile.gstNumber}</span>
                    </div>
                  )}
                  {profile.certifications && (
                    <div className="detail-row">
                      <strong>Certifications</strong>
                      <span>{profile.certifications}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <strong>Customer Rating</strong>
                    <span>{profile.rating || '4.8 / 5'}</span>
                  </div>
                </>
              ) : (
                <>
                  {profile.techniques && (
                    <div className="detail-row">
                      <strong>Techniques</strong>
                      <span style={{ textAlign: 'right', maxWidth: '66%' }}>{profile.techniques}</span>
                    </div>
                  )}
                  {profile.achievements && (
                    <div className="detail-row">
                      <strong>Achievements</strong>
                      <span style={{ textAlign: 'right', maxWidth: '66%' }}>{profile.achievements}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="profile-tags-wrap" style={{ marginTop: '14px' }}>
              {(profile.expertise || []).map((tag) => (
                <span className="expertise-chip" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard
            title={profile.role === 'shopkeeper' ? 'Available Store Products & Posts' : 'Recent Community Posts'}
          >
            {profile.role === 'shopkeeper' && (
              <div className="compact-list" style={{ marginBottom: '14px' }}>
                {(() => {
                  const storeProds = (allShopProducts || []).filter((prod) => {
                    if (isSelf && currentUser?.id && prod.sellerId) {
                      return String(prod.sellerId) === String(currentUser.id);
                    }
                    if (!isSelf && prod.sellerId && profile.id) {
                      return String(prod.sellerId) === String(profile.id);
                    }
                    const s = String(prod.seller || '').trim().toLowerCase();
                    const pName = String(profile.name || '').trim().toLowerCase();
                    const sName = String(
                      (isSelf ? currentUser?.shopName : '') || profile.shopName || ''
                    )
                      .trim()
                      .toLowerCase();
                    return s && (s === pName || (sName && s === sName));
                  });
                  if (storeProds.length === 0) {
                    return <p className="post-meta">No store products listed yet.</p>;
                  }
                  return storeProds.slice(0, 3).map((prod) => (
                    <div className="compact-list-row" key={prod.id}>
                      <span>
                        <strong>{prod.name}</strong> ({prod.category})
                      </span>
                      <span className="role-tag shopkeeper">₹{prod.price}/{prod.unit}</span>
                    </div>
                  ));
                })()}
              </div>
            )}

            {recentPosts.length === 0 ? (
              <p className="post-meta">No recent posts shared yet.</p>
            ) : (
              <div className="compact-list">
                {recentPosts.map((post) => (
                  <div className="profile-recent-item" key={post.id}>
                    {post.prefix && <strong>{post.prefix}: </strong>}
                    {post.description}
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

