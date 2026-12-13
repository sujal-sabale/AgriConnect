import { useState } from 'react';
import { Ban, Check, CheckCircle2, Edit3, Mail, Plus, Repeat2, UserCheck } from 'lucide-react';
import Modal from './Modal';

export function ProfileModal({
  isOpen,
  profile,
  isSelf,
  viewerSocial,
  recentPosts,
  onClose,
  onSaveMyProfile,
  onToggleFollow,
  onConnect,
  onMessage,
  onBlock,
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [experience, setExperience] = useState('');
  const [expertiseText, setExpertiseText] = useState('');
  const [bio, setBio] = useState('');

  if (!isOpen || !profile) return null;

  const isFollowing = viewerSocial.following.includes(profile.id);
  const isConnected = viewerSocial.connections.includes(profile.id);
  const isPending = viewerSocial.pendingSent.includes(profile.id);
  const isBlocked = viewerSocial.blockedIds.includes(profile.id);
  const roleLabel =
    profile.role === 'expert'
      ? 'Agronomist / Expert'
      : profile.role === 'shopkeeper'
        ? 'Shopkeeper / Agro Supplier'
        : 'Farmer';

  const startEditing = () => {
    setName(profile.name || '');
    setTitle(profile.title || '');
    setLocation(profile.location || '');
    setExperience(profile.experience || '');
    setExpertiseText((profile.expertise || []).join(', '));
    setBio(profile.bio || '');
    setEditing(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const cleanedName = name.trim() || profile.name;
    onSaveMyProfile({
      ...profile,
      name: cleanedName,
      initials: cleanedName.charAt(0).toUpperCase(),
      title: title.trim() || profile.title,
      location: location.trim() || 'India',
      experience: experience.trim(),
      expertise: expertiseText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      bio: bio.trim(),
    });
    setEditing(false);
  };

  const handleClose = () => {
    setEditing(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={editing ? 'Edit Professional Profile' : 'Community Profile'}
      onClose={handleClose}
    >
      {editing ? (
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label>Display Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Headline / Business Role</label>
            <input
              type="text"
              placeholder="e.g., Organic Vegetable Grower or Certified Seed Dealer"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Location</label>
            <input
              type="text"
              placeholder="City, State"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Agricultural Experience</label>
            <input
              type="text"
              placeholder="Years, farm acreage, or business background"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Crops &amp; Expertise (comma-separated)</label>
            <input
              type="text"
              placeholder="e.g., Wheat, Drip Irrigation, Organic Inputs"
              value={expertiseText}
              onChange={(e) => setExpertiseText(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>About</label>
            <textarea rows="3" value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
            <button type="button" className="btn btn-subtle" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Profile
            </button>
          </div>
        </form>
      ) : (
        <div>
          <div className="profile-modal-head">
            <div
              className={`post-avatar ${
                profile.role === 'shopkeeper'
                  ? 'seller-avatar'
                  : profile.role === 'expert'
                    ? 'expert-avatar'
                    : ''
              }`}
              style={{ width: '56px', height: '56px', fontSize: '20px' }}
            >
              {profile.initials}
            </div>
            <div>
              <div className="post-author-row">
                <h4 style={{ margin: 0 }}>{profile.name}</h4>
                {profile.verified && (
                  <span className="verified-badge">
                    <CheckCircle2 size={12} /> Verified
                  </span>
                )}
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {profile.title}
              </div>
              <div className="post-meta" style={{ marginTop: '4px' }}>
                {roleLabel} • {profile.location}
              </div>
            </div>
          </div>

          <div className="detail-list" style={{ marginTop: '16px' }}>
            <div className="detail-row">
              <strong>Experience</strong>
              <span style={{ textAlign: 'right', maxWidth: '68%' }}>{profile.experience}</span>
            </div>
            <div className="detail-row">
              <strong>Bio</strong>
              <span style={{ textAlign: 'right', maxWidth: '68%' }}>{profile.bio}</span>
            </div>
            {Array.isArray(profile.expertise) && profile.expertise.length > 0 && (
              <div className="detail-row" style={{ alignItems: 'center' }}>
                <strong>Expertise</strong>
                <div className="profile-tags-wrap">
                  {profile.expertise.map((skill) => (
                    <span className="expertise-chip" key={skill}>
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {recentPosts.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <strong style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Recent Posts ({recentPosts.length})
              </strong>
              <div className="profile-recent-posts">
                {recentPosts.slice(0, 2).map((p) => (
                  <div className="profile-recent-item" key={p.id}>
                    {p.prefix && <strong>{p.prefix}: </strong>}
                    {p.description}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="profile-modal-actions">
            {isSelf ? (
              <button type="button" className="btn btn-primary" onClick={startEditing}>
                <Edit3 size={14} /> Edit My Profile
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`btn btn-sm ${isFollowing ? 'btn-subtle' : 'btn-outline'}`}
                  onClick={() => onToggleFollow(profile.id)}
                >
                  {isFollowing ? <Check size={14} /> : <Plus size={14} />}{' '}
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${isConnected ? 'btn-subtle' : 'btn-primary'}`}
                  disabled={isConnected || isPending}
                  onClick={() => onConnect(profile.id)}
                >
                  <UserCheck size={14} />{' '}
                  {isConnected ? 'Connected' : isPending ? 'Request Sent' : 'Connect'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => {
                    handleClose();
                    onMessage(profile.id);
                  }}
                >
                  <Mail size={14} /> Message
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-subtle"
                  style={{ color: 'var(--status-danger)' }}
                  onClick={() => {
                    onBlock(profile.id, profile.name);
                    handleClose();
                  }}
                >
                  <Ban size={14} /> {isBlocked ? 'Unblock' : 'Block'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function RepostModal({ isOpen, post, onClose, onConfirmRepost }) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen || !post) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirmRepost(post.id, note);
      setNote('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Repost to Community" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Add a note (optional)</label>
          <textarea
            rows="3"
            placeholder="Share why this update is useful for growers or suppliers..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <div className="repost-quote-card">
          <strong>{post.author}</strong>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            {post.description}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '18px' }}>
          <button type="button" className="btn btn-subtle" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Repeat2 size={14} /> {submitting ? 'Reposting...' : 'Repost Now'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ReportModal({ isOpen, targetPost, onClose, onSubmitReport }) {
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');

  if (!isOpen || !targetPost) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmitReport(
      {
        type: 'post',
        id: targetPost.id,
        label: `${targetPost.author}'s post`,
      },
      reason,
      details.trim()
    );
    setReason('spam');
    setDetails('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} title="Report Post" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '14px' }}>
          Help keep AgriConnect free of spam, fraud, and harmful crop misinformation.
        </p>
        <div className="form-group">
          <label>Reason</label>
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="spam">Spam or repetitive promotion</option>
            <option value="misinformation">Unsafe agricultural misinformation</option>
            <option value="fraud">Suspected fraud or counterfeit product</option>
            <option value="harassment">Abusive or disrespectful behavior</option>
          </select>
        </div>
        <div className="form-group">
          <label>Additional Details (Optional)</label>
          <textarea
            rows="3"
            placeholder="Describe the issue..."
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
          <button type="button" className="btn btn-subtle" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Submit Report
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateGroupModal({ isOpen, onClose, onCreateGroup }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Crop Practice');
  const [description, setDescription] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    onCreateGroup({ name, category, description });
    setName('');
    setCategory('Crop Practice');
    setDescription('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} title="Create Discussion Group" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Group Name</label>
          <input
            type="text"
            placeholder="e.g., Vidarbha Cotton Growers"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label>Topic / Scope</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Crop Practice">Crop Specific</option>
            <option value="Regional Discussion">Regional Discussion</option>
            <option value="Plant Health">Plant Health &amp; Soil</option>
            <option value="Equipment & Water">Equipment &amp; Water</option>
          </select>
        </div>
        <div className="form-group">
          <label>Description</label>
          <textarea
            rows="3"
            placeholder="What topics will farmers and shopkeepers discuss here?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
          <button type="button" className="btn btn-subtle" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Create Group
          </button>
        </div>
      </form>
    </Modal>
  );
}

