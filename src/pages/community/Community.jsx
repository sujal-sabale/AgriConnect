import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, Hash, Layers, Mail, UserCheck, UserPlus, Users } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import CreatePost from '../../components/community/CreatePost';
import FeedPostCard from '../../components/FeedPostCard';
import SearchBar from '../../components/common/SearchBar';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/Modal';
import { ReportModal, RepostModal } from '../../components/CommunityModals';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';

const FEED_FILTERS = [
  { id: 'all', label: 'All Posts' },
  { id: 'farmer', label: 'Farmers' },
  { id: 'shopkeeper', label: 'Shopkeepers' },
  { id: 'following', label: 'Following' },
];

export default function Community() {
  const { currentUser } = useAuth();
  const {
    posts,
    profiles,
    groups,
    getViewerSocial,
    ensureUserProfile,
    deletePost,
    hasRepostedPost,
    repostPost,
    toggleLike,
    addComment,
    replyToComment,
    toggleCommentLike,
    votePoll,
    toggleSavePost,
    hidePost,
    toggleFollow,
    reportContent,
    toggleBlockUser,
  } = useCommunity();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialGroup = searchParams.get('group') || '';

  const [roleFilter, setRoleFilter] = useState('all');
  const [selectedHashtag, setSelectedHashtag] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroup);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [repostTarget, setRepostTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [editingPost, setEditingPost] = useState(null);
  const [deletingPost, setDeletingPost] = useState(null);

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const likerKey = `${viewerRole}:${identity}`;
  const viewerProfile = ensureUserProfile(likerKey, currentUser, viewerRole);
  const viewerSocial = getViewerSocial(likerKey);
  const dashboardPath = viewerRole === 'shopkeeper' ? '/shopkeeper' : '/farmer';

  const groupMap = useMemo(() => {
    const map = {};
    groups.forEach((g) => {
      map[g.id] = g.name;
    });
    return map;
  }, [groups]);

  const trendingHashtags = useMemo(() => {
    const counts = {};
    posts.forEach((p) => {
      if (viewerSocial.blockedIds.includes(p.authorId)) return;
      (p.hashtags || []).forEach((tag) => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [posts, viewerSocial.blockedIds]);

  const q = searchQuery.trim().toLowerCase();

  const matchingPeople = useMemo(() => {
    if (!q) return [];
    const viewerNameLower = (currentUser?.name || '').trim().toLowerCase();
    return Object.values(profiles).filter((profile) => {
      if (profile.id === likerKey || profile.id === currentUser?.id) return false;
      if (
        viewerNameLower &&
        profile.name?.trim().toLowerCase() === viewerNameLower &&
        profile.role === viewerRole
      ) {
        return false;
      }
      if (viewerSocial.blockedIds.includes(profile.id)) return false;
      if (roleFilter === 'following' && !viewerSocial.following.includes(profile.id)) {
        return false;
      }
      if (roleFilter === 'farmer' && profile.role !== 'farmer') return false;
      if (roleFilter === 'shopkeeper' && profile.role !== 'shopkeeper') return false;

      const hay = `${profile.name || ''} ${profile.title || ''} ${profile.location || ''} ${profile.role || ''} ${(profile.expertise || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    q,
    profiles,
    likerKey,
    currentUser?.id,
    currentUser?.name,
    viewerRole,
    viewerSocial.blockedIds,
    viewerSocial.following,
    roleFilter,
  ]);

  const visiblePosts = posts.filter((post) => {
    if (post.authorId && viewerSocial.blockedIds.includes(post.authorId)) return false;
    if (viewerSocial.hiddenPostIds.includes(post.id)) return false;

    const role = post.authorRole || (post.isSeller ? 'shopkeeper' : 'farmer');
    if (roleFilter === 'following' && !viewerSocial.following.includes(post.authorId)) {
      return false;
    }
    if (roleFilter === 'farmer' && role !== 'farmer') return false;
    if (roleFilter === 'shopkeeper' && role !== 'shopkeeper') return false;

    if (selectedHashtag && !(post.hashtags || []).includes(selectedHashtag)) {
      return false;
    }
    if (selectedGroupId && post.groupId !== selectedGroupId) {
      return false;
    }

    if (q) {
      const hay = `${post.author} ${post.prefix || ''} ${post.description || ''} ${(post.hashtags || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const handleConfirmDelete = () => {
    if (!deletingPost) return;
    deletePost(deletingPost.id);
    setDeletingPost(null);
    showToast('Post deleted.');
  };

  return (
    <DashboardLayout>
      <div className="community-three-col">
        {/* Main Feed */}
        <section className="community-center-col" aria-label="Unified Agricultural Feed">
          <CreatePost
            viewerProfile={viewerProfile}
            groups={groups}
            editingPost={editingPost}
            onClearEdit={() => setEditingPost(null)}
          />

          <div className="community-search-strip">
            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                if (!val && searchParams.has('q')) {
                  searchParams.delete('q');
                  setSearchParams(searchParams);
                }
              }}
              placeholder="Search community posts, people, or topics..."
              ariaLabel="Search community posts"
            />
          </div>

          <div className="community-filter-bar">
            <div className="community-filter-pills">
              {FEED_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  className={`community-filter-btn ${roleFilter === filter.id ? 'active' : ''}`}
                  onClick={() => setRoleFilter(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <span className="community-filter-info">
              {q && matchingPeople.length > 0
                ? `${matchingPeople.length} member${matchingPeople.length === 1 ? '' : 's'} • `
                : ''}
              {visiblePosts.length} post{visiblePosts.length === 1 ? '' : 's'}
            </span>
          </div>

          {(selectedHashtag || selectedGroupId) && (
            <div className="active-context-chips">
              {selectedGroupId && (
                <span className="context-chip">
                  Group: <strong>{groupMap[selectedGroupId] || selectedGroupId}</strong>
                  <button type="button" onClick={() => setSelectedGroupId('')}>
                    &times;
                  </button>
                </span>
              )}
              {selectedHashtag && (
                <span className="context-chip">
                  Topic: <strong>{selectedHashtag}</strong>
                  <button type="button" onClick={() => setSelectedHashtag('')}>
                    &times;
                  </button>
                </span>
              )}
            </div>
          )}

          {q && matchingPeople.length > 0 && (
            <div className="agri-card" style={{ marginBottom: '16px' }}>
              <div className="community-panel-header" style={{ marginBottom: '12px' }}>
                <h4 style={{ margin: 0 }}>
                  People Matching &ldquo;{searchQuery.trim()}&rdquo; ({matchingPeople.length})
                </h4>
                <Link to="/community/network" className="btn btn-outline btn-sm">
                  View Network
                </Link>
              </div>
              <div className="directory-grid">
                {matchingPeople.map((person) => {
                  const isFollowing = viewerSocial.following.includes(person.id);
                  const roleLabel =
                    person.role === 'expert'
                      ? 'Expert'
                      : person.role === 'shopkeeper'
                        ? 'Shopkeeper'
                        : 'Farmer';
                  return (
                    <div className="directory-card" key={person.id}>
                      <div className="post-header" style={{ marginBottom: '8px' }}>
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
                            <button
                              type="button"
                              className="post-author-link"
                              onClick={() =>
                                navigate(`/profile/${encodeURIComponent(person.id)}`)
                              }
                            >
                              {person.name}
                            </button>
                            {person.verified && (
                              <span className="verified-badge">Verified</span>
                            )}
                          </div>
                          <div className="post-meta">
                            {roleLabel} • {person.location}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                        {person.title}
                      </div>
                      <div className="directory-card-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${isFollowing ? 'btn-subtle' : 'btn-outline'}`}
                          onClick={() => {
                            toggleFollow(likerKey, person.id);
                            showToast(
                              isFollowing
                                ? `Unfollowed ${person.name}`
                                : `Following ${person.name}`
                            );
                          }}
                        >
                          {isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />}{' '}
                          {isFollowing ? 'Following' : 'Follow'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() =>
                            navigate(`/messages?to=${encodeURIComponent(person.id)}`)
                          }
                        >
                          <Mail size={14} /> Message
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {visiblePosts.length === 0 && matchingPeople.length === 0 ? (
            <EmptyState
              title="No matching posts or people found"
              description="Clear your search or filters, or share a new post above."
            />
          ) : visiblePosts.length === 0 ? null : (
            <div>
              {visiblePosts.map((post) => {
                const authorProfile = post.authorId ? profiles[post.authorId] : null;
                return (
                  <FeedPostCard
                    key={post.id}
                    post={post}
                    likerKey={likerKey}
                    viewerRole={viewerRole}
                    viewerProfileId={likerKey}
                    groupName={post.groupId ? groupMap[post.groupId] : null}
                    isFollowingAuthor={
                      post.authorId ? viewerSocial.following.includes(post.authorId) : false
                    }
                    isAuthorVerified={Boolean(authorProfile?.verified)}
                    isSaved={viewerSocial.savedPosts.includes(post.id)}
                    onLike={(postId) =>
                      toggleLike(postId, likerKey, {
                        name: viewerProfile.name,
                        role: viewerProfile.role,
                      })
                    }
                    onComment={addComment}
                    onReplyComment={replyToComment}
                    onLikeComment={(postId, commentId) =>
                      toggleCommentLike(postId, commentId, likerKey)
                    }
                    onRepost={(targetPost) => {
                      if (hasRepostedPost(targetPost.id, likerKey)) {
                        showToast('You have already reposted this post.', true);
                        return;
                      }
                      setRepostTarget(targetPost);
                    }}
                    onShare={(targetPost) => {
                      navigator.clipboard?.writeText(window.location.href).catch(() => {});
                      showToast(`Shared ${targetPost.author}'s post!`);
                    }}
                    onSavePost={(postId) => {
                      const alreadySaved = viewerSocial.savedPosts.includes(postId);
                      toggleSavePost(likerKey, postId);
                      showToast(alreadySaved ? 'Removed from Saved Posts' : 'Post saved!');
                    }}
                    onCopyLink={() => {
                      navigator.clipboard?.writeText(window.location.href).catch(() => {});
                      showToast('Post link copied!');
                    }}
                    onHidePost={(postId) => {
                      hidePost(likerKey, postId);
                      showToast('Post hidden from your feed.');
                    }}
                    onEditPost={(targetPost) => setEditingPost(targetPost)}
                    onDeletePost={(targetPost) => setDeletingPost(targetPost)}
                    onVotePoll={(postId, optionId) => votePoll(postId, optionId, likerKey)}
                    onSelectHashtag={(tag) =>
                      setSelectedHashtag((prev) => (prev === tag ? '' : tag))
                    }
                    onSelectGroup={(gId) => setSelectedGroupId(gId)}
                    onOpenProfile={(authorId) =>
                      navigate(`/profile/${encodeURIComponent(authorId || 'me')}`)
                    }
                    onToggleFollow={(targetId) => {
                      toggleFollow(likerKey, targetId);
                      showToast(
                        viewerSocial.following.includes(targetId)
                          ? 'Unfollowed'
                          : `Following ${profiles[targetId]?.name || 'member'}`
                      );
                    }}
                    onStartMessage={(recipientId) =>
                      navigate(`/messages?to=${encodeURIComponent(recipientId)}`)
                    }
                    onOpenReport={(targetPost) => setReportTarget(targetPost)}
                    onBlockAuthor={(targetId, targetName) => {
                      toggleBlockUser(likerKey, targetId);
                      showToast(`Blocked ${targetName}.`);
                    }}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Feed Helper Rail (No Profile Card — use My Profile for profile details) */}
        <aside className="community-left-rail">
          <div className="rail-card">
            <div className="rail-card-title">
              <Layers size={15} /> Community Shortcuts
            </div>
            <div className="profile-card-links" style={{ padding: 0, borderTop: 'none' }}>
              <Link to="/community/network">
                <Users size={15} /> {t('myNetwork')}
              </Link>
              <Link to="/community/groups">
                <Layers size={15} /> {t('groups')}
              </Link>
              <Link to="/community/saved">
                <Bookmark size={15} /> {t('savedPosts')}
              </Link>
              <Link to={dashboardPath}>
                <ArrowLeft size={15} /> {t('returnDashboard')}
              </Link>
            </div>
          </div>

          <div className="rail-card">
            <div className="rail-card-title">
              <Hash size={15} /> Topics
            </div>
            <div className="hashtag-cloud">
              {trendingHashtags.map(([tag]) => (
                <button
                  key={tag}
                  type="button"
                  className={`hashtag-pill ${selectedHashtag === tag ? 'active' : ''}`}
                  onClick={() =>
                    setSelectedHashtag((prev) => (prev === tag ? '' : tag))
                  }
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <RepostModal
        isOpen={Boolean(repostTarget)}
        post={repostTarget}
        onClose={() => setRepostTarget(null)}
        onConfirmRepost={async (postId, note) => {
          const result = await repostPost(postId, note, {
            authorId: likerKey,
            authorRole: viewerProfile.role,
            verified: viewerProfile.verified,
            initials: viewerProfile.initials,
            author: viewerProfile.name,
          });
          if (result?.duplicate) {
            showToast('You have already reposted this post.', true);
          } else if (result?.error) {
            showToast(result.error, true);
          } else {
            showToast('Reposted to the community!');
          }
        }}
      />

      <ReportModal
        isOpen={Boolean(reportTarget)}
        targetPost={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitReport={(target, reason, details) => {
          reportContent(likerKey, target, reason, details);
          showToast('Report submitted.');
        }}
      />

      <Modal
        isOpen={Boolean(deletingPost)}
        title="Delete Post"
        onClose={() => setDeletingPost(null)}
      >
        <p style={{ marginBottom: '18px' }}>
          Delete this post? This cannot be undone.
        </p>
        <div className="modal-actions-end">
          <button
            type="button"
            className="btn btn-subtle"
            onClick={() => setDeletingPost(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleConfirmDelete}
          >
            Delete
          </button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
