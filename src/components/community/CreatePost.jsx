import { useState } from 'react';
import {
  BarChart2,
  BookOpen,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  PenSquare,
} from 'lucide-react';
import Modal from '../Modal';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useToast } from '../../context/ToastContext';
import { readMediaForPost } from '../../data/communityPosts';

const POST_LABELS = {
  text: '',
  photo: 'Photo',
  video: 'Video',
  question: 'Question',
  poll: 'Community Poll',
  knowledge: 'Agricultural Knowledge',
  promotion: 'Product Promotion',
};

export default function CreatePost({
  viewerProfile,
  groups,
  editingPost,
  onClearEdit,
}) {
  const { currentUser } = useAuth();
  const { addPost, editPost } = useCommunity();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [postType, setPostType] = useState('text');
  const [description, setDescription] = useState('');
  const [prefixInput, setPrefixInput] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [groupId, setGroupId] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [docFile, setDocFile] = useState(null);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);

  const isShopkeeper = (currentUser?.type || viewerProfile?.role) === 'shopkeeper';

  const resetForm = () => {
    setPostType('text');
    setDescription('');
    setPrefixInput('');
    setPriceInput('');
    setGroupId('');
    setMediaFile(null);
    setDocFile(null);
    setPollQuestion('');
    setPollOptions(['', '']);
  };

  const openComposer = (type) => {
    resetForm();
    setPostType(type);
    setModalOpen(true);
  };

  const handleClose = () => {
    resetForm();
    setModalOpen(false);
    if (onClearEdit) onClearEdit();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (editingPost) {
      if (!description.trim()) {
        showToast('Post text cannot be empty.', true);
        return;
      }
      editPost(editingPost.id, {
        description: description.trim(),
        prefix: prefixInput.trim() || editingPost.prefix || '',
      });
      handleClose();
      showToast('Post updated!');
      return;
    }

    const cleanedPollOptions = pollOptions
      .map((opt, idx) => ({ id: `opt-${Date.now()}-${idx}`, text: opt.trim(), votes: 0 }))
      .filter((opt) => opt.text);

    if (postType === 'poll' && (!pollQuestion.trim() || cleanedPollOptions.length < 2)) {
      showToast('Enter a poll question and at least 2 options.', true);
      return;
    }

    if (!description.trim() && postType !== 'poll') {
      showToast('Write something before posting.', true);
      return;
    }

    const mediaUrl = await readMediaForPost(mediaFile);
    const docUrl = await readMediaForPost(docFile);

    addPost({
      id: Date.now(),
      authorId: viewerProfile.id,
      authorRole: viewerProfile.role,
      isSeller: viewerProfile.role === 'shopkeeper',
      verified: Boolean(viewerProfile.verified),
      initials: viewerProfile.initials,
      author: viewerProfile.name,
      meta: `Just now • ${viewerProfile.location || 'India'}`,
      groupId: groupId || null,
      prefix:
        prefixInput.trim() ||
        (postType === 'text' ? '' : POST_LABELS[postType] || ''),
      description:
        description.trim() || (postType === 'poll' ? pollQuestion.trim() : ''),
      price: postType === 'promotion' && priceInput.trim() ? priceInput.trim() : null,
      mediaUrl,
      mediaType: mediaFile?.type?.startsWith('video/') ? 'video' : 'image',
      document: docFile
        ? {
            name: docFile.name,
            sizeLabel: `${Math.max(1, Math.round(docFile.size / 1024))} KB`,
            url: docUrl,
          }
        : null,
      poll:
        postType === 'poll'
          ? {
              question: pollQuestion.trim(),
              options: cleanedPollOptions,
              votedBy: {},
            }
          : null,
      likes: 0,
      likedBy: [],
      reposts: 0,
      comments: 0,
      commentList: [],
    });

    handleClose();
    showToast('Published to the unified AgriConnect community!');
  };

  // Sync edit form values cleanly when editingPost is opened
  const isEditing = Boolean(editingPost);
  const effectiveOpen = modalOpen || isEditing;

  const openEditWithPrefill = () => {
    if (isEditing && !description && editingPost.description) {
      setDescription(editingPost.description);
      setPrefixInput(editingPost.prefix || '');
    }
  };
  if (isEditing && !modalOpen && description === '' && editingPost?.description) {
    setDescription(editingPost.description);
    setPrefixInput(editingPost.prefix || '');
  }

  return (
    <>
      <div className="create-post-card" onMouseEnter={openEditWithPrefill}>
        <div className="create-post-top">
          <div
            className={`post-avatar ${
              viewerProfile.role === 'shopkeeper' ? 'seller-avatar' : ''
            }`}
          >
            {viewerProfile.initials}
          </div>
          <button
            type="button"
            className="start-post-trigger"
            onClick={() => openComposer('text')}
            title="Start a post — share crop updates, ask questions, or discuss rates..."
          >
            <PenSquare size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="start-post-trigger-text">
              Start a post — share crop updates, ask questions, or discuss rates...
            </span>
          </button>
        </div>

        <div className="create-post-actions">
          <button
            type="button"
            className="composer-btn"
            onClick={() => openComposer('photo')}
          >
            <ImageIcon size={15} /> Photo / Video
          </button>
          <button
            type="button"
            className="composer-btn"
            onClick={() => openComposer('question')}
          >
            <HelpCircle size={15} /> Ask Question
          </button>
          <button
            type="button"
            className="composer-btn"
            onClick={() => openComposer('poll')}
          >
            <BarChart2 size={15} /> Poll
          </button>
          {isShopkeeper && (
            <button
              type="button"
              className="composer-btn"
              onClick={() => openComposer('promotion')}
            >
              <BookOpen size={15} /> Promote Product
            </button>
          )}
        </div>
      </div>

      <Modal
        isOpen={effectiveOpen}
        title={isEditing ? 'Edit Post' : 'Create Community Post'}
        onClose={handleClose}
      >
        <form onSubmit={handleSubmit}>
          {!isEditing && (
            <div className="two-col-form">
              <div className="form-group">
                <label htmlFor="cpType">Post Format</label>
                <select
                  id="cpType"
                  value={postType}
                  onChange={(e) => setPostType(e.target.value)}
                >
                  <option value="text">Text Post</option>
                  <option value="photo">Photo Post</option>
                  <option value="video">Video Post</option>
                  <option value="question">Ask a Question</option>
                  <option value="poll">Community Poll</option>
                  <option value="knowledge">Share Agricultural Knowledge</option>
                  {isShopkeeper && <option value="promotion">Product Promotion</option>}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="cpGroup">Discussion Group (Optional)</label>
                <select
                  id="cpGroup"
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                >
                  <option value="">General Community Feed</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(postType === 'knowledge' || postType === 'promotion' || isEditing) && (
            <div className="form-group">
              <label htmlFor="cpPrefix">Topic Label / Heading (Optional)</label>
              <input
                id="cpPrefix"
                type="text"
                placeholder={
                  postType === 'promotion'
                    ? 'e.g., Product Promotion: Organic NPK'
                    : 'e.g., Drip Fertigation Tip'
                }
                value={prefixInput}
                onChange={(e) => setPrefixInput(e.target.value)}
              />
            </div>
          )}

          {!isEditing && postType === 'promotion' && (
            <div className="form-group">
              <label htmlFor="cpPrice">Product Price (Optional)</label>
              <input
                id="cpPrice"
                type="text"
                placeholder="e.g., ₹450 / bag"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
              />
            </div>
          )}

          {!isEditing && postType === 'poll' && (
            <div className="poll-builder-box">
              <div className="form-group">
                <label htmlFor="cpPollQ">Poll Question</label>
                <input
                  id="cpPollQ"
                  type="text"
                  placeholder="Ask farmers and shopkeepers..."
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  required
                />
              </div>
              {pollOptions.map((opt, idx) => (
                <div className="form-group" key={idx}>
                  <label>Option {idx + 1}</label>
                  <input
                    type="text"
                    placeholder={`Choice ${idx + 1}`}
                    value={opt}
                    onChange={(e) =>
                      setPollOptions((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item))
                      )
                    }
                    required={idx < 2}
                  />
                </div>
              ))}
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                >
                  + Add Option
                </button>
              )}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="cpDesc">Post Content &amp; #Hashtags</label>
            <textarea
              id="cpDesc"
              rows="4"
              placeholder="Write your update, question, or advice... Add #Wheat #OrganicFarming #Irrigation"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {!isEditing && (
            <div className="two-col-form">
              <div className="form-group">
                <label htmlFor="cpMedia">Photo / Video (Optional)</label>
                <input
                  id="cpMedia"
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => setMediaFile(e.target.files[0] || null)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="cpDoc">
                  <FileText size={13} style={{ verticalAlign: 'middle' }} /> Attach Document (Optional)
                </label>
                <input
                  id="cpDoc"
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.csv"
                  onChange={(e) => setDocFile(e.target.files[0] || null)}
                />
              </div>
            </div>
          )}

          <div className="modal-actions-end">
            <button type="button" className="btn btn-subtle" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {isEditing ? 'Save Changes' : 'Publish Post'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

