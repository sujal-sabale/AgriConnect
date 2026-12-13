import { useNavigate } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import EmptyState from '../../components/common/EmptyState';
import FeedPostCard from '../../components/FeedPostCard';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useToast } from '../../context/ToastContext';

export default function SavedPosts() {
  const { currentUser } = useAuth();
  const {
    posts,
    profiles,
    groups,
    getViewerSocial,
    toggleLike,
    addComment,
    replyToComment,
    toggleCommentLike,
    toggleSavePost,
    votePoll,
    toggleFollow,
  } = useCommunity();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const likerKey = `${viewerRole}:${identity}`;
  const viewerSocial = getViewerSocial(likerKey);

  const savedList = posts.filter((p) => viewerSocial.savedPosts.includes(p.id));
  const groupMap = Object.fromEntries(groups.map((g) => [g.id, g.name]));

  return (
    <DashboardLayout>
      <div className="dashboard-stack" style={{ maxWidth: '820px' }}>
        <DashboardCard
          title="Saved Posts"
          subtitle="Bookmarked farming guides, offers, and community discussions"
        >
          {savedList.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="No saved posts yet"
              description="Open the options menu on any community post and choose Save Post to keep it here."
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate('/community')}
                >
                  Browse Community
                </button>
              }
            />
          ) : (
            <div>
              {savedList.map((post) => (
                <FeedPostCard
                  key={post.id}
                  post={post}
                  likerKey={likerKey}
                  viewerRole={viewerRole}
                  viewerProfileId={likerKey}
                  groupName={post.groupId ? groupMap[post.groupId] : null}
                  isFollowingAuthor={viewerSocial.following.includes(post.authorId)}
                  isAuthorVerified={Boolean(profiles[post.authorId]?.verified)}
                  isSaved
                  onLike={(postId) => toggleLike(postId, likerKey)}
                  onComment={addComment}
                  onReplyComment={replyToComment}
                  onLikeComment={(postId, commentId) =>
                    toggleCommentLike(postId, commentId, likerKey)
                  }
                  onRepost={() => navigate('/community')}
                  onShare={() => showToast(`Shared ${post.author}'s post!`)}
                  onSavePost={(postId) => {
                    toggleSavePost(likerKey, postId);
                    showToast('Removed from Saved Posts.');
                  }}
                  onCopyLink={() => showToast('Link copied!')}
                  onHidePost={() => {}}
                  onVotePoll={(postId, optId) => votePoll(postId, optId, likerKey)}
                  onSelectHashtag={() => navigate('/community')}
                  onSelectGroup={(gId) => navigate(`/community?group=${encodeURIComponent(gId)}`)}
                  onOpenProfile={(id) => navigate(`/profile/${encodeURIComponent(id || 'me')}`)}
                  onToggleFollow={(id) => toggleFollow(likerKey, id)}
                  onStartMessage={(id) => navigate(`/messages?to=${encodeURIComponent(id)}`)}
                  onOpenReport={() => showToast('Report from the main community feed.')}
                  onBlockAuthor={() => {}}
                />
              ))}
            </div>
          )}
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}

