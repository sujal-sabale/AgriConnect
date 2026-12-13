import { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Bookmark,
  CheckCircle2,
  CornerDownRight,
  Download,
  Edit3,
  EyeOff,
  FileText,
  Flag,
  Languages,
  Link2,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Check,
  Repeat2,
  Share2,
  ThumbsUp,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { translateText } from '../services/translationService';

function renderDescriptionWithHashtags(text, onSelectHashtag) {
  if (!text) return null;
  const parts = text.split(/(#[A-Za-z0-9_]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#') && part.length > 1) {
      return (
        <button
          key={idx}
          type="button"
          className="hashtag-link"
          onClick={() => onSelectHashtag(part.toLowerCase())}
        >
          {part}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function FeedPostCard({
  post,
  likerKey,
  viewerRole,
  viewerProfileId,
  groupName,
  isFollowingAuthor,
  isAuthorVerified,
  isSaved,
  onLike,
  onComment,
  onReplyComment,
  onLikeComment,
  onRepost,
  onShare,
  onSavePost,
  onCopyLink,
  onHidePost,
  onEditPost,
  onDeletePost,
  onVotePoll,
  onSelectHashtag,
  onSelectGroup,
  onOpenProfile,
  onToggleFollow,
  onStartMessage,
  onOpenReport,
  onBlockAuthor,
}) {
  const { currentUser } = useAuth();
  const { currentLang } = useLanguage();
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [translatedDesc, setTranslatedDesc] = useState(null);
  const [translatingPost, setTranslatingPost] = useState(false);
  const menuRef = useRef(null);

  const handleToggleTranslatePost = async () => {
    if (translatedDesc && translatedDesc.lang === currentLang) {
      setTranslatedDesc(null);
      return;
    }
    setTranslatingPost(true);
    try {
      const target = currentLang === 'en' ? 'hi' : currentLang;
      const result = await translateText(post.description || '', target, 'en');
      setTranslatedDesc({ lang: currentLang, text: result });
    } catch {
      setTranslatedDesc(null);
    } finally {
      setTranslatingPost(false);
    }
  };

  useEffect(() => {
    const closeMenu = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', closeMenu);
    return () => document.removeEventListener('click', closeMenu);
  }, []);

  const commenterName = currentUser.name
    ? currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1)
    : viewerRole === 'shopkeeper'
      ? 'Shop Owner'
      : 'Farmer';

  const handleSubmitComment = (e) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onComment(post.id, {
      authorId: viewerProfileId,
      author: commenterName,
      authorRole: viewerRole || currentUser.type || 'farmer',
      text: trimmed,
    });
    setCommentText('');
  };

  const handleSubmitReply = (e, commentId) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || !onReplyComment) return;
    onReplyComment(post.id, commentId, {
      authorId: viewerProfileId,
      author: commenterName,
      authorRole: viewerRole || currentUser.type || 'farmer',
      text: trimmed,
    });
    setReplyText('');
    setReplyingToId(null);
  };

  const commentList = post.commentList || [];
  const role = post.authorRole || (post.isSeller ? 'shopkeeper' : 'farmer');
  const isShopkeeperPost = role === 'shopkeeper';
  const isExpertPost = role === 'expert';
  const viewerIds = [likerKey, viewerProfileId, currentUser?.id].filter(Boolean);
  const isPostLiked =
    Array.isArray(post.likedBy) && post.likedBy.some((id) => viewerIds.includes(id));
  const isReposted =
    Array.isArray(post.repostedBy) &&
    post.repostedBy.some((id) => viewerIds.includes(id));
  const isSelf = Boolean(post.authorId && viewerIds.includes(post.authorId));
  const verified = Boolean(post.verified || isAuthorVerified);
  const roleLabel = isExpertPost ? 'Expert' : isShopkeeperPost ? 'Shopkeeper' : 'Farmer';
  const isPromoPost = Boolean(
    post.offer ||
      post.price ||
      (post.prefix && post.prefix.toLowerCase().includes('product promotion')) ||
      (post.prefix && post.prefix.toLowerCase().includes('special offer'))
  );

  const poll = post.poll;
  const totalPollVotes = poll
    ? poll.options.reduce((sum, opt) => sum + (opt.votes || 0), 0)
    : 0;
  const userPollChoice =
    poll?.votedBy?.[likerKey] ||
    (currentUser?.id ? poll?.votedBy?.[currentUser.id] : undefined);

  return (
    <article className={`feed-post fade-in ${isPromoPost ? 'promotional-post' : ''}`}>
      {post.repostedFrom && (
        <div className="repost-banner">
          <Repeat2 size={14} aria-hidden="true" />
          <span>{post.author} reposted to the community</span>
        </div>
      )}

      {isPromoPost && (
        <div className="promo-distinction-tag">Sponsored / Product Promotion</div>
      )}

      <div className="post-header-row">
        <div className="post-header" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`post-avatar post-avatar-btn ${
              isShopkeeperPost ? 'seller-avatar' : isExpertPost ? 'expert-avatar' : ''
            }`}
            onClick={() => onOpenProfile(post.authorId, post)}
            title={`View ${post.author}'s profile`}
          >
            {post.initials}
          </button>
          <div>
            <div className="post-author-row">
              <button
                type="button"
                className="post-author-link"
                onClick={() => onOpenProfile(post.authorId, post)}
              >
                {post.author}
              </button>
              {verified && (
                <span className="verified-badge" title="Verified Profile">
                  <CheckCircle2 size={12} aria-hidden="true" /> Verified
                </span>
              )}
              <span className={`role-tag ${role}`}>{roleLabel}</span>
            </div>
            <p className="post-meta">
              {post.meta}
              {post.edited ? ' • Edited' : ''}
              {groupName && (
                <>
                  {' '}
                  •{' '}
                  <button
                    type="button"
                    className="post-group-link"
                    onClick={() => onSelectGroup(post.groupId)}
                  >
                    {groupName}
                  </button>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="post-header-actions">
          {!isSelf && post.authorId && (
            <button
              type="button"
              className={`follow-pill-btn ${isFollowingAuthor ? 'following' : ''}`}
              onClick={() => onToggleFollow(post.authorId)}
            >
              {isFollowingAuthor ? <Check size={12} /> : <Plus size={12} />}
              {isFollowingAuthor ? 'Following' : 'Follow'}
            </button>
          )}
          <div className="post-more-wrapper" ref={menuRef}>
            <button
              type="button"
              className="post-more-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Post options"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal size={17} />
            </button>
            {menuOpen && (
              <div className="post-more-menu" role="menu">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSavePost(post.id);
                  }}
                >
                  <Bookmark size={14} /> {isSaved ? 'Unsave Post' : 'Save Post'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onCopyLink(post);
                  }}
                >
                  <Link2 size={14} /> Copy Post Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProfile(post.authorId, post);
                  }}
                >
                  <User size={14} /> View Profile
                </button>
                {!isSelf && post.authorId && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onStartMessage(post.authorId);
                    }}
                  >
                    <Mail size={14} /> Send Message
                  </button>
                )}
                {isSelf && onEditPost && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEditPost(post);
                    }}
                  >
                    <Edit3 size={14} /> Edit Post
                  </button>
                )}
                {isSelf && onDeletePost && (
                  <button
                    type="button"
                    className="danger-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onDeletePost(post);
                    }}
                  >
                    <Trash2 size={14} /> Delete Post
                  </button>
                )}
                {!isSelf && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onHidePost(post.id);
                      }}
                    >
                      <EyeOff size={14} /> Hide Post
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenReport(post);
                      }}
                    >
                      <Flag size={14} /> Report Post
                    </button>
                    {post.authorId && (
                      <button
                        type="button"
                        className="danger-item"
                        onClick={() => {
                          setMenuOpen(false);
                          onBlockAuthor(post.authorId, post.author);
                        }}
                      >
                        <Ban size={14} /> Block {post.author}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {(post.prefix || post.description) && (
        <div style={{ marginTop: '12px' }} data-no-translate="true">
          <p style={{ margin: 0 }}>
            {post.prefix && <strong>{post.prefix}: </strong>}
            {translatedDesc && translatedDesc.lang === currentLang
              ? translatedDesc.text
              : renderDescriptionWithHashtags(post.description, onSelectHashtag)}
          </p>
          {post.description && (
            <button
              type="button"
              className="link-text-btn"
              style={{ marginTop: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              onClick={handleToggleTranslatePost}
              disabled={translatingPost}
            >
              <Languages size={13} />
              {translatingPost
                ? 'Translating...'
                : translatedDesc && translatedDesc.lang === currentLang
                  ? 'Show Original'
                  : 'Translate Post'}
            </button>
          )}
        </div>
      )}

      {post.repostedFrom && (
        <div className="repost-quote-card">
          <div className="repost-quote-header">
            <strong>{post.repostedFrom.author}</strong>
            {post.repostedFrom.verified && (
              <span className="verified-badge">
                <CheckCircle2 size={11} />
              </span>
            )}
            <span className="post-meta">{post.repostedFrom.meta}</span>
          </div>
          <p style={{ margin: '6px 0 0 0', fontSize: '14px' }}>
            {post.repostedFrom.prefix && <strong>{post.repostedFrom.prefix}: </strong>}
            {renderDescriptionWithHashtags(post.repostedFrom.description, onSelectHashtag)}
          </p>
        </div>
      )}

      {post.price && (
        <p style={{ color: 'var(--primary-green)', fontWeight: 700, margin: '10px 0' }}>
          Price: {post.price}
        </p>
      )}

      {post.expertReply && (
        <div className="expert-reply-box">
          <p style={{ margin: 0, color: 'var(--primary-green)' }}>
            <strong>{post.expertReply.author}:</strong>
          </p>
          <p style={{ margin: '4px 0 0 0' }}>{post.expertReply.text}</p>
        </div>
      )}

      {post.offer && (
        <div className="offer-highlight-box">
          {post.offer.code && (
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--accent-amber-hover)' }}>
              Offer Code: {post.offer.code}
            </p>
          )}
          {post.offer.validTill && (
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)' }}>
              Valid till: {post.offer.validTill}
            </p>
          )}
          {post.offer.message && (
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)' }}>
              {post.offer.message}
            </p>
          )}
        </div>
      )}

      {post.document && (
        <div className="post-document-card">
          <div className="post-document-info">
            <FileText size={20} color="#1F5132" />
            <div>
              <div className="post-document-name">{post.document.name}</div>
              <div className="post-meta">{post.document.sizeLabel || 'Attached Document'}</div>
            </div>
          </div>
          {post.document.url ? (
            <a
              href={post.document.url}
              download={post.document.name}
              className="btn btn-outline btn-sm"
            >
              <Download size={14} /> Open
            </a>
          ) : (
            <span className="doc-badge">Reference PDF</span>
          )}
        </div>
      )}

      {poll && (
        <div className="post-poll-box">
          <div className="post-poll-question">{poll.question}</div>
          <div className="post-poll-options">
            {poll.options.map((opt) => {
              const pct =
                totalPollVotes > 0 ? Math.round((opt.votes / totalPollVotes) * 100) : 0;
              const selected = userPollChoice === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`poll-option-btn ${selected ? 'selected' : ''}`}
                  onClick={() => onVotePoll(post.id, opt.id)}
                >
                  <span
                    className="poll-option-bar"
                    style={{ width: userPollChoice ? `${pct}%` : '0%' }}
                  />
                  <span className="poll-option-label">
                    {selected && <CheckCircle2 size={14} />}
                    {opt.text}
                  </span>
                  {userPollChoice && <span className="poll-option-pct">{pct}%</span>}
                </button>
              );
            })}
          </div>
          <div className="post-poll-meta">{totalPollVotes} total votes</div>
        </div>
      )}

      {post.mediaUrl && (
        <div style={{ margin: '14px 0' }}>
          {post.mediaType === 'video' ? (
            <video
              src={post.mediaUrl}
              controls
              style={{ width: '100%', maxHeight: '400px', borderRadius: '12px' }}
            />
          ) : (
            <img
              src={post.mediaUrl}
              alt="Post attachment"
              style={{ width: '100%', maxHeight: '400px', objectFit: 'cover', borderRadius: '12px' }}
            />
          )}
        </div>
      )}

      <div className="post-actions">
        <button
          type="button"
          className={`action-btn ${isPostLiked ? 'liked' : ''}`}
          onClick={() => onLike(post.id)}
        >
          <ThumbsUp size={15} /> Like ({post.likes})
        </button>
        <button
          type="button"
          className="action-btn"
          onClick={() => setCommentsOpen((prev) => !prev)}
        >
          <MessageSquare size={15} /> Comment ({post.comments})
        </button>
        <button
          type="button"
          className={`action-btn ${isReposted ? 'liked' : ''}`}
          onClick={() => onRepost(post)}
        >
          <Repeat2 size={15} /> {isReposted ? 'Reposted' : 'Repost'} ({post.reposts || 0})
        </button>
        <button type="button" className="action-btn" onClick={() => onShare(post)}>
          <Share2 size={15} /> Share
        </button>
      </div>

      {commentsOpen && (
        <div className="post-comments">
          {commentList.length > 0 && (
            <div className="comment-list" data-no-translate="true">
              {commentList.map((c, idx) => {
                const commentId = c.id ?? `legacy-${idx}`;
                const isCommentLiked =
                  Array.isArray(c.likedBy) &&
                  c.likedBy.some((id) => viewerIds.includes(id));
                const commentLikes = Number.isFinite(c.likes) ? c.likes : 0;
                const replies = c.replies || [];

                return (
                  <div key={commentId}>
                    <div className="comment-item">
                      <div className="comment-item-body">
                        <button
                          type="button"
                          className="comment-author-btn"
                          onClick={() =>
                            c.authorId &&
                            onOpenProfile(c.authorId, {
                              author: c.author,
                              authorRole: c.authorRole,
                            })
                          }
                        >
                          {c.author}
                        </button>
                        {c.authorRole && (
                          <span className={`role-tag ${c.authorRole}`} style={{ marginLeft: '6px' }}>
                            {c.authorRole === 'shopkeeper'
                              ? 'Shopkeeper'
                              : c.authorRole === 'expert'
                                ? 'Expert'
                                : 'Farmer'}
                          </span>
                        )}
                        <span>: {c.text}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        {onLikeComment && (
                          <button
                            type="button"
                            className={`comment-like-btn ${isCommentLiked ? 'liked' : ''}`}
                            onClick={() => onLikeComment(post.id, commentId)}
                          >
                            <ThumbsUp size={12} /> {commentLikes}
                          </button>
                        )}
                        {onReplyComment && (
                          <button
                            type="button"
                            className="comment-like-btn"
                            onClick={() =>
                              setReplyingToId((prev) => (prev === commentId ? null : commentId))
                            }
                          >
                            Reply
                          </button>
                        )}
                      </div>
                    </div>

                    {replies.length > 0 && (
                      <div className="comment-replies-list">
                        {replies.map((r) => (
                          <div className="comment-reply-item" key={r.id}>
                            <CornerDownRight size={13} />
                            <span>
                              <strong>{r.author}:</strong> {r.text}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {replyingToId === commentId && (
                      <form
                        className="comment-form"
                        style={{ marginTop: '6px', paddingLeft: '18px' }}
                        onSubmit={(e) => handleSubmitReply(e, commentId)}
                      >
                        <input
                          type="text"
                          className="comment-input"
                          placeholder={`Reply to ${c.author}...`}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                        />
                        <button type="submit" className="btn btn-primary btn-sm">
                          Send
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <form className="comment-form" onSubmit={handleSubmitComment}>
            <input
              type="text"
              className="comment-input"
              placeholder="Write a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Comment
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
