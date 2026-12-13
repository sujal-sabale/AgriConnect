import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  Conversation,
  Group,
  Notification,
  Post,
  UserSocial,
} from '../models/CommunityModels.js';
import User from '../models/User.js';
import {
  createAndEmitNotification,
  emitSocketEvent,
  serializeNotification,
} from '../utils/realtime.js';

const router = Router();
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

function extractHashtags(text = '') {
  const matches = String(text).match(/#[A-Za-z0-9_]+/g) || [];
  return [...new Set(matches.map((tag) => tag.toLowerCase()))];
}

function serializePost(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const commentList = Array.isArray(obj.commentList) ? obj.commentList : [];
  return {
    ...obj,
    id: String(obj._id),
    comments:
      typeof obj.commentsCount === 'number' ? obj.commentsCount : commentList.length,
    likes: typeof obj.likes === 'number' ? obj.likes : 0,
    likedBy: Array.isArray(obj.likedBy) ? obj.likedBy : [],
    commentList,
  };
}

function serializeGroup(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: obj.slug || String(obj._id),
    _mongoId: String(obj._id),
    name: obj.name,
    category: obj.category,
    description: obj.description,
    memberCount: obj.memberCount || 1,
  };
}

async function getOrCreateUserSocial(userId) {
  let doc = await UserSocial.findOne({ userId });
  if (!doc) {
    try {
      doc = await UserSocial.create({ userId });
    } catch (err) {
      if (err?.code === 11000) {
        doc = await UserSocial.findOne({ userId });
      } else {
        throw err;
      }
    }
  }
  return doc;
}

router.get('/users', async (req, res) => {
  try {
    const rawQ = String(req.query?.q || '').trim();
    const filter = rawQ
      ? {
          $or: [
            { name: new RegExp(rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
            { location: new RegExp(rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
            { type: new RegExp(rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
            { expertise: new RegExp(rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
          ],
        }
      : {};

    const users = await User.find(filter)
      .select('name type location bio expertise')
      .sort({ createdAt: -1 })
      .limit(100);

    const profiles = users.map((u) => {
      const initials = u.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      return {
        id: String(u._id),
        name: u.name,
        initials: initials || 'AG',
        role: u.type || 'farmer',
        verified: false,
        location: u.location || 'India',
        title:
          u.type === 'shopkeeper'
            ? 'Agricultural Input Supplier'
            : 'Registered AgriConnect Farmer',
        experience:
          u.bio ||
          (u.type === 'shopkeeper'
            ? 'Supplies seeds, fertilizers, and farm advisory.'
            : 'Active member of the AgriConnect farming community.'),
        expertise:
          Array.isArray(u.expertise) && u.expertise.length > 0
            ? u.expertise
            : u.type === 'shopkeeper'
              ? ['Seeds', 'Fertilizers']
              : ['Crop Cultivation', 'Irrigation'],
        bio: u.bio || 'Active AgriConnect community member.',
      };
    });

    return res.json({ users: profiles });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load community users.' });
  }
});

// Groups
router.get('/groups', async (_req, res) => {
  try {
    const groups = await Group.find().sort({ createdAt: 1 });
    return res.json({ groups: groups.map(serializeGroup) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load groups.' });
  }
});

router.post('/groups', requireAuth, async (req, res) => {
  try {
    const { name, category, description } = req.body || {};
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Group name is required.' });
    }
    const slug = `${name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const created = await Group.create({
      slug,
      name: name.trim(),
      category: category?.trim() || 'Regional & Crop',
      description: description?.trim() || '',
      memberCount: 1,
      createdBy: req.user._id,
    });

    const social = await getOrCreateUserSocial(req.user._id);
    if (!social.joinedGroups.includes(slug)) {
      social.joinedGroups.push(slug);
      await social.save();
    }

    return res.status(201).json({ group: serializeGroup(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not create group.' });
  }
});

router.post('/groups/:groupId/toggle-join', requireAuth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const social = await getOrCreateUserSocial(req.user._id);
    const joined = social.joinedGroups.includes(groupId);

    if (joined) {
      social.joinedGroups = social.joinedGroups.filter((id) => id !== groupId);
    } else {
      social.joinedGroups.push(groupId);
    }
    await social.save();

    const groupDoc = await Group.findOne({ slug: groupId });
    if (groupDoc) {
      groupDoc.memberCount = Math.max(
        0,
        Number(groupDoc.memberCount || 1) + (joined ? -1 : 1)
      );
      await groupDoc.save();
    }

    return res.json({
      joined: !joined,
      joinedGroups: social.joinedGroups,
      group: groupDoc ? serializeGroup(groupDoc) : null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update group membership.' });
  }
});

// Social Graph (Follow, Saved, Hidden, Blocked, Reports, Notification Prefs, Connections)
router.get('/social', requireAuth, async (req, res) => {
  try {
    const doc = await getOrCreateUserSocial(req.user._id);
    return res.json({ social: doc.toObject() });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load social settings.' });
  }
});

router.put('/social', requireAuth, async (req, res) => {
  try {
    const doc = await getOrCreateUserSocial(req.user._id);
    const allowed = [
      'following',
      'connections',
      'pendingSent',
      'blockedIds',
      'joinedGroups',
      'savedPosts',
      'hiddenPostIds',
      'reports',
      'notifPrefs',
    ];
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) {
        doc[key] = req.body[key];
      }
    }
    await doc.save();
    return res.json({ social: doc.toObject() });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update social state.' });
  }
});

router.post('/social/connect', requireAuth, async (req, res) => {
  try {
    const { targetId } = req.body || {};
    if (!targetId || targetId === String(req.user._id)) {
      return res.status(400).json({ error: 'Valid targetId required.' });
    }
    const social = await getOrCreateUserSocial(req.user._id);
    if (!social.connections.includes(targetId) && !social.pendingSent.includes(targetId)) {
      social.pendingSent.push(targetId);
      await social.save();
    }

    if (OBJECT_ID_RE.test(String(targetId))) {
      await createAndEmitNotification(req.app, {
        userId: targetId,
        type: 'connection_request',
        fromId: String(req.user._id),
        fromName: req.user.name,
        fromRole: req.user.type,
        text: `${req.user.name} sent you a connection request.`,
      });
    }

    return res.json({ pendingSent: social.pendingSent });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not send connection request.' });
  }
});

router.post('/social/respond-connection', requireAuth, async (req, res) => {
  try {
    const { notifId, fromId, accept } = req.body || {};
    const uid = String(req.user._id);

    const mySocial = await getOrCreateUserSocial(req.user._id);
    if (accept && fromId && !mySocial.connections.includes(fromId)) {
      mySocial.connections.push(fromId);
      await mySocial.save();
    }

    if (fromId && OBJECT_ID_RE.test(String(fromId))) {
      const senderSocial = await getOrCreateUserSocial(fromId);
      senderSocial.pendingSent = senderSocial.pendingSent.filter((id) => id !== uid);
      if (accept && !senderSocial.connections.includes(uid)) {
        senderSocial.connections.push(uid);
      }
      await senderSocial.save();

      if (accept) {
        await createAndEmitNotification(req.app, {
          userId: fromId,
          type: 'interaction',
          fromId: uid,
          fromName: req.user.name,
          fromRole: req.user.type,
          text: `${req.user.name} accepted your connection request.`,
        });
      }
    }

    if (notifId && OBJECT_ID_RE.test(String(notifId))) {
      await Notification.findByIdAndUpdate(notifId, {
        read: true,
        resolved: true,
        accepted: Boolean(accept),
      });
    }

    return res.json({ connections: mySocial.connections });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not respond to connection.' });
  }
});

// Posts & Real-Time Community Feed
router.get('/posts', async (_req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    return res.json({ posts: posts.map(serializePost) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load community posts.' });
  }
});

router.post('/posts', requireAuth, async (req, res) => {
  try {
    const {
      category,
      title,
      prefix,
      price,
      groupId,
      description,
      mediaUrl,
      mediaType,
      document,
      poll,
      repostedFrom,
    } = req.body || {};

    if (!description?.trim() && !poll && !repostedFrom) {
      return res.status(400).json({ error: 'Post content is required.' });
    }

    const uid = String(req.user._id);
    if (repostedFrom?.id) {
      const existingRepost = await Post.findOne({
        authorId: uid,
        'repostedFrom.id': String(repostedFrom.id),
      });
      if (existingRepost) {
        return res.status(409).json({ error: 'You have already reposted this post.' });
      }
    }

    const initials = req.user.name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const desc = (description || poll?.question || '').trim();

    const created = await Post.create({
      author: req.user.name,
      authorId: uid,
      userId: req.user._id,
      authorRole: req.user.type,
      isSeller: req.user.type === 'shopkeeper',
      verified: false,
      initials: initials || 'AG',
      location: req.user.location || 'India',
      meta: `Just now • ${req.user.location || 'India'}`,
      groupId: groupId || null,
      category: category || 'Tips & Advice',
      prefix: prefix?.trim() || '',
      title: title?.trim() || '',
      price: price || null,
      description: desc,
      hashtags: extractHashtags(desc),
      mediaUrl: mediaUrl || null,
      mediaType: mediaType || 'image',
      document: document || null,
      poll: poll || null,
      repostedFrom: repostedFrom || null,
      likes: 0,
      likedBy: [],
      reposts: 0,
      repostedBy: [],
      commentsCount: 0,
      commentList: [],
      createdAtLabel: 'Just now',
    });

    if (repostedFrom?.id && OBJECT_ID_RE.test(String(repostedFrom.id))) {
      const orig = await Post.findById(repostedFrom.id);
      if (orig) {
        if (!Array.isArray(orig.repostedBy)) orig.repostedBy = [];
        if (!orig.repostedBy.includes(uid)) {
          orig.repostedBy.push(uid);
          orig.reposts = Math.max(Number(orig.reposts || 0) + 1, orig.repostedBy.length);
          await orig.save();
          emitSocketEvent(req.app, null, 'community:post_updated', {
            post: serializePost(orig),
          });
        }
        if (orig.userId && String(orig.userId) !== uid) {
          await createAndEmitNotification(req.app, {
            userId: orig.userId,
            type: 'interaction',
            fromId: uid,
            fromName: req.user.name,
            fromRole: req.user.type,
            text: `${req.user.name} reposted your community update.`,
          });
        }
      }
    }

    const serialized = serializePost(created);
    emitSocketEvent(req.app, null, 'community:post_created', { post: serialized });
    return res.status(201).json({ post: serialized });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not create post.' });
  }
});

router.patch('/posts/:id', requireAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const { action, text, commentId, optionId, title, description, prefix } = req.body || {};
    const uid = String(req.user._id);

    if (action === 'like') {
      const idx = post.likedBy.indexOf(uid);
      const added = idx === -1;
      if (added) {
        post.likedBy.push(uid);
      } else {
        post.likedBy.splice(idx, 1);
      }
      post.likes = post.likedBy.length;

      if (added && post.userId && String(post.userId) !== uid) {
        await createAndEmitNotification(req.app, {
          userId: post.userId,
          type: 'interaction',
          fromId: uid,
          fromName: req.user.name,
          fromRole: req.user.type,
          text: `${req.user.name} liked your post.`,
        });
      }
    } else if (action === 'comment' && text?.trim()) {
      const entry = {
        id: `c-${Date.now()}`,
        author: req.user.name,
        authorId: uid,
        authorRole: req.user.type,
        text: text.trim(),
        likes: 0,
        likedBy: [],
        replies: [],
      };
      post.commentList.push(entry);
      post.commentsCount = Number(post.commentsCount || 0) + 1;
      post.markModified('commentList');

      if (post.userId && String(post.userId) !== uid) {
        await createAndEmitNotification(req.app, {
          userId: post.userId,
          type: 'interaction',
          fromId: uid,
          fromName: req.user.name,
          fromRole: req.user.type,
          text: `${req.user.name} commented on your post.`,
        });
      }
    } else if (action === 'reply' && commentId && text?.trim()) {
      post.commentList = (post.commentList || []).map((c) =>
        c.id === commentId
          ? {
              ...c,
              replies: [
                ...(c.replies || []),
                {
                  id: `rep-${Date.now()}`,
                  author: req.user.name,
                  authorId: uid,
                  authorRole: req.user.type,
                  text: text.trim(),
                },
              ],
            }
          : c
      );
      post.commentsCount = Number(post.commentsCount || 0) + 1;
      post.markModified('commentList');
    } else if (action === 'comment_like' && commentId) {
      post.commentList = (post.commentList || []).map((c) => {
        if (c.id !== commentId) return c;
        const likedBy = Array.isArray(c.likedBy) ? [...c.likedBy] : [];
        const idx = likedBy.indexOf(uid);
        if (idx === -1) likedBy.push(uid);
        else likedBy.splice(idx, 1);
        return { ...c, likedBy, likes: likedBy.length };
      });
      post.markModified('commentList');
    } else if (action === 'vote' && post.poll?.options) {
      const votedBy = { ...(post.poll.votedBy || {}) };
      const prevChoice = votedBy[uid];
      if (prevChoice !== optionId) {
        post.poll.options = post.poll.options.map((opt) => {
          if (opt.id === optionId) return { ...opt, votes: Number(opt.votes || 0) + 1 };
          if (opt.id === prevChoice) return { ...opt, votes: Math.max(0, Number(opt.votes || 0) - 1) };
          return opt;
        });
        votedBy[uid] = optionId;
        post.poll.votedBy = votedBy;
        post.markModified('poll');
      }
    } else if (action === 'repost') {
      if (!Array.isArray(post.repostedBy)) post.repostedBy = [];
      if (!post.repostedBy.includes(uid)) {
        post.repostedBy.push(uid);
        post.reposts = Math.max(Number(post.reposts || 0) + 1, post.repostedBy.length);
        if (post.userId && String(post.userId) !== uid) {
          await createAndEmitNotification(req.app, {
            userId: post.userId,
            type: 'interaction',
            fromId: uid,
            fromName: req.user.name,
            fromRole: req.user.type,
            text: `${req.user.name} reposted your community update.`,
          });
        }
      }
    } else if (title !== undefined || description !== undefined || prefix !== undefined) {
      if (post.authorId !== uid && String(post.userId || '') !== uid) {
        return res.status(403).json({ error: 'Only the author can edit this post.' });
      }
      if (title !== undefined) post.title = title;
      if (prefix !== undefined) post.prefix = prefix;
      if (description !== undefined) {
        post.description = description.trim();
        post.hashtags = extractHashtags(description);
      }
      post.edited = true;
    }

    await post.save();
    const serialized = serializePost(post);
    emitSocketEvent(req.app, null, 'community:post_updated', { post: serialized });
    return res.json({ post: serialized });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update post.' });
  }
});

router.delete('/posts/:id', requireAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (
      post.authorId !== String(req.user._id) &&
      String(post.userId || '') !== String(req.user._id) &&
      post.author.trim().toLowerCase() !== req.user.name.trim().toLowerCase()
    ) {
      return res.status(403).json({ error: 'Only the author can delete this post.' });
    }
    if (post.repostedFrom?.id && OBJECT_ID_RE.test(String(post.repostedFrom.id))) {
      const orig = await Post.findById(post.repostedFrom.id);
      if (orig) {
        orig.repostedBy = (orig.repostedBy || []).filter((id) => id !== post.authorId);
        orig.reposts = Math.max(0, Number(orig.reposts || 1) - 1);
        await orig.save();
        emitSocketEvent(req.app, null, 'community:post_updated', {
          post: serializePost(orig),
        });
      }
    }
    await post.deleteOne();
    emitSocketEvent(req.app, null, 'community:post_deleted', { id: req.params.id });
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not delete post.' });
  }
});

// Direct Messages & Group Chats (Real-Time Socket Delivery)
router.get('/messages', requireAuth, async (req, res) => {
  try {
    const uid = String(req.user._id);
    const social = await getOrCreateUserSocial(req.user._id);
    const joinedGroupKeys = (social.joinedGroups || []).map((g) => `group:${g}`);

    const convs = await Conversation.find({
      $or: [
        { participants: uid },
        ...(joinedGroupKeys.length > 0
          ? [{ participants: { $in: joinedGroupKeys } }]
          : []),
      ],
    }).sort({ updatedAt: -1 });

    return res.json({
      conversations: convs.map((c) => {
        const obj = c.toObject();
        const groupKey = (obj.participants || []).find((p) =>
          String(p).startsWith('group:')
        );
        const otherId =
          groupKey || (obj.participants || []).find((p) => p !== uid) || uid;
        return {
          ...obj,
          id: String(obj._id),
          otherParticipantId: otherId,
          messages: (obj.messages || []).map((m) => ({
            ...m,
            id: String(m._id),
            timestamp: m.createdAt
              ? new Date(m.createdAt).getTime()
              : new Date(obj.updatedAt || Date.now()).getTime(),
          })),
        };
      }),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load messages.' });
  }
});

router.post('/messages/mark-read', requireAuth, async (req, res) => {
  try {
    const threadKey = String(req.body?.threadKey || '').trim();
    if (!threadKey) {
      return res.status(400).json({ error: 'threadKey is required.' });
    }
    const social = await getOrCreateUserSocial(req.user._id);
    const nextUnread = { ...(social.unreadMessageThreads || {}) };
    if (nextUnread[threadKey]) {
      delete nextUnread[threadKey];
      social.unreadMessageThreads = nextUnread;
      social.markModified('unreadMessageThreads');
      await social.save();
    }
    return res.json({ unreadMessageThreads: social.unreadMessageThreads || {} });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not mark thread read.' });
  }
});

router.post('/messages/:recipientId', requireAuth, async (req, res) => {
  try {
    const uid = String(req.user._id);
    const { recipientId } = req.params;
    const { recipientName, recipientRole, text, attachment } = req.body || {};
    if (!text?.trim() && !attachment) {
      return res.status(400).json({ error: 'Message text or attachment required.' });
    }

    const isGroup = String(recipientId).startsWith('group:');
    let conv = await Conversation.findOne(
      isGroup
        ? { participants: recipientId }
        : { participants: { $all: [uid, recipientId] } }
    );
    if (!conv) {
      conv = await Conversation.create({
        participants: isGroup ? [recipientId] : [uid, recipientId],
        participantDetails: isGroup
          ? [{ id: recipientId, name: recipientName || 'Discussion Group', role: 'group' }]
          : [
              { id: uid, name: req.user.name, role: req.user.type },
              {
                id: recipientId,
                name: recipientName || 'AgriConnect User',
                role: recipientRole || 'farmer',
              },
            ],
        participantName: recipientName || 'AgriConnect User',
        participantRole: isGroup ? 'group' : recipientRole || 'farmer',
        messages: [],
      });
    }

    const time = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    conv.messages.push({
      senderName: req.user.name,
      senderId: uid,
      text: text?.trim() || '',
      attachment: attachment || null,
      time,
    });
    conv.lastMessage = text?.trim() || attachment?.name || 'Attachment';
    await conv.save();

    const savedMsgDoc = conv.messages[conv.messages.length - 1];
    const senderInitials = req.user.name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const messagePayload = {
      id: String(savedMsgDoc._id),
      senderId: uid,
      senderName: req.user.name,
      senderProfile: {
        id: uid,
        name: req.user.name,
        initials: senderInitials || 'AG',
        role: req.user.type || 'farmer',
        location: req.user.location || 'India',
        title:
          req.user.type === 'shopkeeper'
            ? 'Agricultural Input Supplier'
            : 'Registered AgriConnect Farmer',
      },
      recipientId,
      isGroup,
      text: savedMsgDoc.text,
      attachment: savedMsgDoc.attachment,
      time: savedMsgDoc.time,
      timestamp: savedMsgDoc.createdAt
        ? new Date(savedMsgDoc.createdAt).getTime()
        : Date.now(),
      status: 'Delivered',
    };

    emitSocketEvent(
      req.app,
      isGroup ? null : [`user:${uid}`, `user:${recipientId}`],
      'message:new',
      messagePayload
    );

    if (!isGroup && OBJECT_ID_RE.test(String(recipientId))) {
      const rSocial = await getOrCreateUserSocial(recipientId);
      const nextUnread = { ...(rSocial.unreadMessageThreads || {}) };
      nextUnread[uid] = Number(nextUnread[uid] || 0) + 1;
      rSocial.unreadMessageThreads = nextUnread;
      rSocial.markModified('unreadMessageThreads');
      await rSocial.save();

      await createAndEmitNotification(req.app, {
        userId: recipientId,
        type: 'message',
        fromId: uid,
        fromName: req.user.name,
        fromRole: req.user.type,
        text: `${req.user.name} sent you a message.`,
      });
    } else if (isGroup) {
      const groupSlug = String(recipientId).slice('group:'.length);
      if (groupSlug && !groupSlug.includes('.')) {
        await UserSocial.updateMany(
          { joinedGroups: groupSlug, userId: { $ne: req.user._id } },
          { $inc: { [`unreadMessageThreads.${recipientId}`]: 1 } }
        );
      }
    }

    return res.status(201).json({
      conversation: { ...conv.toObject(), id: String(conv._id) },
      message: messagePayload,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to send message.' });
  }
});

// Persistent + Real-Time Notifications
router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const notifs = await Notification.find({
      $or: [
        { userId: req.user._id },
        { userId: null, targetRole: req.user.type },
        { userId: null, targetRole: '' },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(40);
    return res.json({
      notifications: notifs.map(serializeNotification),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load notifications.' });
  }
});

router.patch('/notifications/read-all', requireAuth, async (req, res) => {
  try {
    await Notification.updateMany(
      {
        $or: [
          { userId: req.user._id },
          { userId: null, targetRole: req.user.type },
          { userId: null, targetRole: '' },
        ],
        read: false,
      },
      { read: true }
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not mark notifications read.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, { read: true });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update notification.' });
  }
});

export default router;
