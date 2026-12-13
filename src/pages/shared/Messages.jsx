import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  FileText,
  Layers,
  Paperclip,
  Plus,
  Send,
  User,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useToast } from '../../context/ToastContext';
import { readMediaForPost } from '../../data/communityPosts';

function getThreadLastTimestamp(thread = []) {
  if (!Array.isArray(thread) || thread.length === 0) return 0;
  const last = thread[thread.length - 1];
  const raw =
    Number(last?.timestamp) ||
    (last?.createdAt ? Date.parse(last.createdAt) : 0);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return 1;
}

export default function Messages() {
  const { currentUser } = useAuth();
  const {
    profiles,
    groups,
    messages,
    unreadMessageThreads,
    markThreadRead,
    setActiveChatThread,
    getViewerSocial,
    ensureUserProfile,
    sendDirectMessage,
    toggleBlockUser,
  } = useCommunity();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTo = searchParams.get('to') || null;
  const [selectedId, setSelectedId] = useState(initialTo);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialTo));
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const messagesEndRef = useRef(null);

  const viewerRole = currentUser?.type || 'farmer';
  const identity = (currentUser?.email || currentUser?.name || viewerRole)
    .trim()
    .toLowerCase();
  const viewerKey = `${viewerRole}:${identity}`;
  const viewerProfile = ensureUserProfile(viewerKey, currentUser, viewerRole);
  const viewerSocial = getViewerSocial(viewerKey);

  const allConversations = useMemo(() => {
    const personContacts = Object.values(profiles).filter(
      (p) =>
        p.id !== viewerKey &&
        p.id !== currentUser?.id &&
        !viewerSocial.blockedIds.includes(p.id)
    );

    const joinedGroupsList = (groups || [])
      .filter((g) => viewerSocial.joinedGroups.includes(g.id))
      .map((g) => ({
        id: `group:${g.id}`,
        groupId: g.id,
        isGroup: true,
        name: g.name,
        initials: g.name
          .split(' ')
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        role: 'group',
        title: `${g.category} • Group Chat`,
        location: `${g.memberCount} members`,
        experience: g.description,
        verified: false,
      }));

    return [...personContacts, ...joinedGroupsList].sort((a, b) => {
      const tsB = getThreadLastTimestamp(messages[b.id]);
      const tsA = getThreadLastTimestamp(messages[a.id]);
      if (tsB !== tsA) return tsB - tsA;
      return 0;
    });
  }, [
    profiles,
    groups,
    messages,
    viewerKey,
    currentUser?.id,
    viewerSocial.blockedIds,
    viewerSocial.joinedGroups,
  ]);

  const contacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return allConversations.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.title || '').toLowerCase().includes(q)
      );
    }
    return allConversations.filter(
      (c) => (messages[c.id] || []).length > 0 || c.id === selectedId
    );
  }, [allConversations, messages, search, selectedId]);

  const hasSearch = search.trim().length > 0;
  const activeId =
    allConversations.find((c) => c.id === selectedId)?.id ||
    (!hasSearch
      ? contacts.find((c) => (messages[c.id] || []).length > 0)?.id
      : null) ||
    null;
  const activeRecipient = activeId
    ? allConversations.find((c) => c.id === activeId) || profiles[activeId] || null
    : null;
  const thread = useMemo(
    () => (activeId ? messages[activeId] || [] : []),
    [activeId, messages]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeId, thread.length]);

  useEffect(() => {
    setActiveChatThread(activeId || null);
    if (activeId && unreadMessageThreads[activeId]) {
      markThreadRead(activeId);
    }
    return () => {
      setActiveChatThread(null);
    };
  }, [activeId, unreadMessageThreads, markThreadRead, setActiveChatThread]);

  const handleSelectContact = (id) => {
    setSelectedId(id);
    setSearch('');
    setMobileShowChat(true);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeId || (!draft.trim() && !attachmentFile)) return;
    let attachment = null;
    if (attachmentFile) {
      const url = await readMediaForPost(attachmentFile);
      attachment = {
        name: attachmentFile.name,
        isImage: attachmentFile.type.startsWith('image/'),
        url,
      };
    }
    sendDirectMessage(activeId, viewerProfile, draft, attachment);
    setDraft('');
    setAttachmentFile(null);
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Messages"
          subtitle="Direct conversations & group chats ordered by most recent message"
          action={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setNewChatOpen(true)}
            >
              <Plus size={14} /> New Conversation
            </button>
          }
        >
          <div className={`messages-three-pane ${mobileShowChat ? 'mobile-chat-open' : ''}`}>
            {/* Left Conversation List (Most recent message always on top) */}
            <aside className="msg-list-col">
              <div style={{ padding: '10px' }}>
                <SearchBar
                  value={search}
                  onChange={setSearch}
                  placeholder="Search people or groups..."
                />
              </div>
              <div className="msg-contacts-scroll">
                {contacts.length === 0 ? (
                  <div className="empty-state" style={{ padding: '24px 16px' }}>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      {search.trim() ? 'No matching people or groups.' : 'No conversations yet.'}
                    </p>
                    {!search.trim() && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setNewChatOpen(true)}
                      >
                        <Plus size={14} /> Start Conversation
                      </button>
                    )}
                  </div>
                ) : (
                  contacts.map((contact) => {
                  const list = messages[contact.id] || [];
                  const last = list[list.length - 1];
                  const unreadCount = Number(unreadMessageThreads[contact.id] || 0);
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      className={`dm-contact-item ${activeId === contact.id ? 'active' : ''}`}
                      onClick={() => handleSelectContact(contact.id)}
                    >
                      <div
                        className={`post-avatar ${
                          contact.role === 'shopkeeper'
                            ? 'seller-avatar'
                            : contact.role === 'expert' || contact.isGroup
                              ? 'expert-avatar'
                              : ''
                        }`}
                        style={{ width: '38px', height: '38px', fontSize: '13px' }}
                      >
                        {contact.isGroup ? <Users size={16} /> : contact.initials}
                      </div>
                      <div className="dm-contact-info">
                        <div className="dm-contact-name" style={{ fontWeight: unreadCount > 0 ? 700 : undefined }}>
                          {contact.name}
                          {contact.verified && (
                            <CheckCircle2 size={12} color="#16A34A" style={{ marginLeft: '4px' }} />
                          )}
                        </div>
                        <div className="dm-contact-preview">
                          {last
                            ? contact.isGroup && last.senderName
                              ? `${last.senderName}: ${last.text || last.attachment?.name}`
                              : last.text || last.attachment?.name
                            : contact.title}
                        </div>
                      </div>
                      <div style={{ marginLeft: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                        {last?.time && (
                          <span
                            className="post-meta"
                            style={{ fontSize: '11px', whiteSpace: 'nowrap' }}
                          >
                            {last.time}
                          </span>
                        )}
                        {unreadCount > 0 && (
                          <span className="header-badge" style={{ position: 'static' }}>
                            {unreadCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                }))}
              </div>
            </aside>

            {/* Centre Active Conversation */}
            <section className="msg-chat-col">
              {activeRecipient ? (
                <>
                  <div className="dm-chat-header msg-mobile-head">
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm msg-back-btn"
                      onClick={() => setMobileShowChat(false)}
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <div>
                      <div className="post-author-row">
                        <strong>{activeRecipient.name}</strong>
                        {activeRecipient.isGroup && (
                          <span className="role-tag farmer">Group</span>
                        )}
                        {activeRecipient.verified && (
                          <span className="verified-badge">
                            <CheckCircle2 size={11} /> Verified
                          </span>
                        )}
                      </div>
                      <div className="post-meta">
                        {activeRecipient.title} • {activeRecipient.location}
                      </div>
                    </div>
                  </div>

                  <div className="dm-messages-list" data-no-translate="true">
                    {thread.length === 0 ? (
                      <div className="empty-state" style={{ margin: 'auto 0' }}>
                        <h4>Start chatting in {activeRecipient.name}</h4>
                        <p>Send a text message or attach an image or document.</p>
                      </div>
                    ) : (
                      thread.map((msg) => {
                        const isMine =
                          msg.senderId === viewerProfile.id ||
                          (currentUser?.id && msg.senderId === currentUser.id);
                        return (
                          <div key={msg.id} className={`dm-bubble ${isMine ? 'mine' : 'theirs'}`}>
                            <div className="dm-bubble-sender">
                              {isMine ? 'You' : msg.senderName}
                            </div>
                            {msg.text && <div>{msg.text}</div>}
                            {msg.attachment && (
                              <div className="dm-attachment-chip">
                                {msg.attachment.isImage && msg.attachment.url ? (
                                  <img
                                    src={msg.attachment.url}
                                    alt={msg.attachment.name}
                                    style={{ maxWidth: '180px', borderRadius: '8px', marginTop: '6px' }}
                                  />
                                ) : (
                                  <span className="doc-link-row">
                                    <FileText size={14} /> {msg.attachment.name}
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="dm-bubble-time">
                              {msg.time} {msg.status ? `• ${msg.status}` : ''}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {attachmentFile && (
                    <div className="msg-attachment-preview">
                      <span>Attached: {attachmentFile.name}</span>
                      <button type="button" onClick={() => setAttachmentFile(null)}>
                        Remove
                      </button>
                    </div>
                  )}

                  <form className="dm-input-bar" onSubmit={handleSend}>
                    <label className="btn btn-outline btn-sm msg-attach-label" title="Attach image or document">
                      <Paperclip size={15} />
                      <input
                        type="file"
                        accept="image/*,.pdf,.doc,.docx,.txt"
                        hidden
                        onChange={(e) => setAttachmentFile(e.target.files[0] || null)}
                      />
                    </label>
                    <input
                      type="text"
                      className="comment-input"
                      placeholder="Type a message..."
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Send size={14} /> Send
                    </button>
                  </form>
                </>
              ) : (
                <div className="empty-state" style={{ margin: 'auto 24px' }}>
                  <h4>{hasSearch ? 'Select a contact to chat' : 'No messages yet'}</h4>
                  <p>
                    {hasSearch
                      ? 'Click on a matching person or group from the search results on the left to open the chat.'
                      : 'Your inbox starts empty. Start a new conversation with any farmer, shopkeeper, or group when you are ready to chat.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: '12px' }}
                    onClick={() => setNewChatOpen(true)}
                  >
                    <Plus size={14} /> Start New Conversation
                  </button>
                </div>
              )}
            </section>

            {/* Right Info Panel (Desktop) */}
            {activeRecipient && (
              <aside className="msg-info-col">
                <div
                  className={`post-avatar ${
                    activeRecipient.role === 'shopkeeper'
                      ? 'seller-avatar'
                      : activeRecipient.role === 'expert' || activeRecipient.isGroup
                        ? 'expert-avatar'
                        : ''
                  }`}
                  style={{ width: '52px', height: '52px', fontSize: '18px', margin: '0 auto 10px' }}
                >
                  {activeRecipient.isGroup ? <Users size={22} /> : activeRecipient.initials}
                </div>
                <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                  <strong>{activeRecipient.name}</strong>
                  <div className="post-meta">{activeRecipient.location}</div>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '14px' }}>
                  {activeRecipient.experience}
                </p>
                <div className="dashboard-stack" style={{ gap: '8px' }}>
                  {activeRecipient.isGroup ? (
                    <Link
                      to={`/community?group=${encodeURIComponent(activeRecipient.groupId)}`}
                      className="btn btn-outline btn-sm"
                    >
                      <Layers size={14} /> Open Group Feed
                    </Link>
                  ) : (
                    <>
                      <Link
                        to={`/profile/${encodeURIComponent(activeRecipient.id)}`}
                        className="btn btn-outline btn-sm"
                      >
                        <User size={14} /> View Profile
                      </Link>
                      <button
                        type="button"
                        className="btn btn-subtle btn-sm"
                        style={{ color: 'var(--error)' }}
                        onClick={() => {
                          toggleBlockUser(viewerKey, activeRecipient.id);
                          showToast(`Blocked ${activeRecipient.name}.`);
                          navigate('/community');
                        }}
                      >
                        <Ban size={14} /> Block User
                      </button>
                    </>
                  )}
                </div>
              </aside>
            )}
          </div>
        </DashboardCard>
      </div>

      <Modal
        isOpen={newChatOpen}
        title="Start New Conversation"
        onClose={() => setNewChatOpen(false)}
      >
        <div className="notification-list">
          {allConversations.map((p) => (
            <button
              key={p.id}
              type="button"
              className="notification-row"
              style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
              onClick={() => {
                handleSelectContact(p.id);
                setNewChatOpen(false);
              }}
            >
              <div>
                <strong>{p.name}</strong>
                <div className="post-meta">
                  {p.isGroup ? 'Group Chat' : p.role} • {p.location}
                </div>
              </div>
              <span className="btn btn-outline btn-sm">Message</span>
            </button>
          ))}
        </div>
      </Modal>
    </DashboardLayout>
  );
}
