import { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  COMMUNITY_SOCIAL_KEY,
  COMMUNITY_STORAGE_KEY,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_GROUPS,
  INITIAL_PROFILES,
  extractHashtags,
} from '../data/communityPosts';
import { TOKEN_STORAGE_KEY, apiClient, isBackendConfigured } from '../services/apiClient';
import { connectSocket, disconnectSocket } from '../services/socketClient';
import { useAuth } from './AuthContext';

const CommunityContext = createContext(null);
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

function hasAuthToken() {
  try {
    return Boolean(isBackendConfigured && localStorage.getItem(TOKEN_STORAGE_KEY));
  } catch {
    return false;
  }
}

function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function normalizeComment(comment, idx) {
  return {
    ...comment,
    id: comment.id ?? `legacy-${idx}`,
    likes: Number.isFinite(comment.likes) ? comment.likes : 0,
    likedBy: Array.isArray(comment.likedBy) ? comment.likedBy : [],
    replies: Array.isArray(comment.replies) ? comment.replies : [],
  };
}

function normalizePost(post) {
  const { liked: _legacyLiked, ...rest } = post;
  return {
    ...rest,
    hashtags: Array.isArray(post.hashtags)
      ? post.hashtags
      : extractHashtags(post.description || ''),
    likes: Number.isFinite(post.likes) ? post.likes : 0,
    likedBy: Array.isArray(post.likedBy) ? post.likedBy : [],
    reposts: Number.isFinite(post.reposts) ? post.reposts : 0,
    repostedBy: Array.isArray(post.repostedBy) ? post.repostedBy : [],
    commentList: Array.isArray(post.commentList)
      ? post.commentList.map(normalizeComment)
      : [],
  };
}

function toggleLikeState(item, likerKey) {
  const likedBy = Array.isArray(item.likedBy) ? item.likedBy : [];
  const alreadyLiked = likedBy.includes(likerKey);
  const nextLikedBy = alreadyLiked
    ? likedBy.filter((key) => key !== likerKey)
    : [...likedBy, likerKey];
  const currentLikes = Number.isFinite(item.likes) ? item.likes : 0;

  return {
    ...item,
    likedBy: nextLikedBy,
    likes: alreadyLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1,
  };
}

function createDefaultViewerSocial() {
  return {
    following: [],
    connections: [],
    pendingSent: [],
    blockedIds: [],
    joinedGroups: [],
    savedPosts: [],
    hiddenPostIds: [],
    reports: [],
    notifPrefs: {
      interactions: true,
      connections: true,
      messages: true,
      alerts: true,
    },
  };
}

function createInitialSocialState() {
  return {
    profiles: INITIAL_PROFILES,
    groups: INITIAL_GROUPS,
    messages: {},
    notifications: [],
    unreadMessageThreads: {},
    ownerKey: null,
    viewerState: {},
  };
}

function loadStoredPosts() {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEY);
    if (!raw) return INITIAL_COMMUNITY_POSTS.map(normalizePost);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.map(normalizePost)
      : INITIAL_COMMUNITY_POSTS.map(normalizePost);
  } catch {
    return INITIAL_COMMUNITY_POSTS.map(normalizePost);
  }
}

function loadStoredSocial() {
  try {
    const raw = localStorage.getItem(COMMUNITY_SOCIAL_KEY);
    if (!raw) return createInitialSocialState();
    const parsed = JSON.parse(raw);
    return {
      profiles: { ...INITIAL_PROFILES, ...(parsed?.profiles || {}) },
      groups:
        Array.isArray(parsed?.groups) && parsed.groups.length > 0
          ? parsed.groups
          : INITIAL_GROUPS,
      messages: isBackendConfigured ? {} : parsed?.messages || {},
      notifications: isBackendConfigured
        ? []
        : Array.isArray(parsed?.notifications)
          ? parsed.notifications
          : [],
      unreadMessageThreads: isBackendConfigured
        ? {}
        : parsed?.unreadMessageThreads || {},
      ownerKey: parsed?.ownerKey || null,
      viewerState: parsed?.viewerState || {},
    };
  } catch {
    return createInitialSocialState();
  }
}

function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota limits.
  }
}

function saveStoredPosts(posts) {
  try {
    localStorage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(posts));
  } catch {
    const compactPosts = posts.map((post) => ({
      ...post,
      mediaUrl:
        typeof post.mediaUrl === 'string' && post.mediaUrl.startsWith('data:')
          ? null
          : post.mediaUrl,
      document:
        post.document &&
        typeof post.document.url === 'string' &&
        post.document.url.startsWith('data:')
          ? { ...post.document, url: null }
          : post.document,
    }));
    saveToStorage(COMMUNITY_STORAGE_KEY, compactPosts);
  }
}

function buildViewerKeyFromUser(user) {
  if (!user) return null;
  const role = user.type || 'farmer';
  const identity = (user.email || user.name || role).trim().toLowerCase();
  return `${role}:${identity}`;
}

export function CommunityProvider({ children }) {
  const { currentUser } = useAuth();
  const [posts, setPosts] = useState(loadStoredPosts);
  const [social, setSocial] = useState(loadStoredSocial);
  const activeChatThreadRef = useRef(null);

  const setActiveChatThread = (threadKey) => {
    activeChatThreadRef.current = threadKey || null;
  };

  useEffect(() => {
    saveStoredPosts(posts);
  }, [posts]);

  useEffect(() => {
    saveToStorage(COMMUNITY_SOCIAL_KEY, social);
  }, [social]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (!event.newValue) return;
      try {
        if (event.key === COMMUNITY_STORAGE_KEY) {
          const parsed = JSON.parse(event.newValue);
          if (Array.isArray(parsed)) setPosts(parsed.map(normalizePost));
        } else if (event.key === COMMUNITY_SOCIAL_KEY) {
          const parsed = JSON.parse(event.newValue);
          if (parsed && typeof parsed === 'object') setSocial(parsed);
        }
      } catch {
        // Ignore invalid cross-tab updates.
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Load public community directory, posts, and groups from MongoDB
  useEffect(() => {
    if (!isBackendConfigured) return;
    let cancelled = false;

    Promise.allSettled([
      apiClient.get('/api/community/users'),
      apiClient.get('/api/community/posts'),
      apiClient.get('/api/community/groups'),
    ]).then(([usersRes, postsRes, groupsRes]) => {
      if (cancelled) return;

      if (postsRes.status === 'fulfilled') {
        const dbPosts = postsRes.value?.data?.posts;
        if (Array.isArray(dbPosts) && dbPosts.length > 0) {
          setPosts(dbPosts.map(normalizePost));
        }
      }

      setSocial((prev) => {
        let nextProfiles = prev.profiles;
        if (usersRes.status === 'fulfilled') {
          const users = usersRes.value?.data?.users;
          if (Array.isArray(users) && users.length > 0) {
            nextProfiles = { ...prev.profiles };
            const existingNames = new Map(
              Object.values(nextProfiles).map((p) => [
                `${String(p.name || '').trim().toLowerCase()}:${p.role || 'farmer'}`,
                p.id,
              ])
            );
            users.forEach((u) => {
              const nameRoleKey = `${String(u.name || '').trim().toLowerCase()}:${u.role || 'farmer'}`;
              const existingKey = existingNames.get(nameRoleKey);
              if (!existingKey) {
                nextProfiles[u.id] = u;
                existingNames.set(nameRoleKey, u.id);
              }
            });
          }
        }

        const dbGroups =
          groupsRes.status === 'fulfilled' ? groupsRes.value?.data?.groups : null;
        return {
          ...prev,
          profiles: nextProfiles,
          groups:
            Array.isArray(dbGroups) && dbGroups.length > 0 ? dbGroups : prev.groups,
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load authenticated user's social graph, messages, notifications & attach Socket.IO
  useEffect(() => {
    const token = getAuthToken();
    const viewerKey = buildViewerKeyFromUser(currentUser);
    if (!isBackendConfigured || !token || !currentUser?.id) {
      disconnectSocket();
      return undefined;
    }

    let cancelled = false;

    Promise.allSettled([
      apiClient.get('/api/community/social'),
      apiClient.get('/api/community/messages'),
      apiClient.get('/api/community/notifications'),
    ]).then(([socialRes, msgRes, notifRes]) => {
      if (cancelled) return;
      setSocial((prev) => {
        const nextViewerState = { ...prev.viewerState };
        if (socialRes.status === 'fulfilled' && socialRes.value?.data?.social && viewerKey) {
          const srvSocial = socialRes.value.data.social;
          nextViewerState[viewerKey] = {
            ...createDefaultViewerSocial(),
            ...(prev.viewerState[viewerKey] || {}),
            following: srvSocial.following || [],
            connections: srvSocial.connections || [],
            pendingSent: srvSocial.pendingSent || [],
            blockedIds: srvSocial.blockedIds || [],
            joinedGroups: Array.isArray(srvSocial.joinedGroups)
              ? srvSocial.joinedGroups
              : [],
            savedPosts: srvSocial.savedPosts || [],
            hiddenPostIds: srvSocial.hiddenPostIds || [],
            reports: srvSocial.reports || [],
            notifPrefs: srvSocial.notifPrefs || createDefaultViewerSocial().notifPrefs,
          };
        }

        const nextMessages =
          msgRes.status === 'fulfilled' ? {} : { ...prev.messages };
        const hydratedProfiles = { ...prev.profiles };
        if (msgRes.status === 'fulfilled') {
          const convs = msgRes.value?.data?.conversations;
          if (Array.isArray(convs)) {
            convs.forEach((conv) => {
              const otherId = conv.otherParticipantId;
              if (otherId) {
                nextMessages[otherId] = conv.messages || [];
              }
              (conv.participantDetails || []).forEach((pd) => {
                if (
                  pd?.id &&
                  !String(pd.id).startsWith('group:') &&
                  String(pd.id) !== String(currentUser.id) &&
                  !hydratedProfiles[pd.id]
                ) {
                  hydratedProfiles[pd.id] = {
                    id: pd.id,
                    name: pd.name || 'AgriConnect User',
                    initials: (pd.name || 'A').charAt(0).toUpperCase(),
                    role: pd.role || 'farmer',
                    location: 'India',
                    title:
                      pd.role === 'shopkeeper'
                        ? 'Agricultural Input Supplier'
                        : 'Registered AgriConnect Farmer',
                  };
                }
              });
            });
          }
        }

        const nextNotifs =
          notifRes.status === 'fulfilled' &&
          Array.isArray(notifRes.value?.data?.notifications)
            ? notifRes.value.data.notifications
            : [];

        const nextUnreadThreads =
          socialRes.status === 'fulfilled' &&
          socialRes.value?.data?.social?.unreadMessageThreads
            ? socialRes.value.data.social.unreadMessageThreads
            : {};

        return {
          ...prev,
          ownerKey: viewerKey,
          profiles: hydratedProfiles,
          viewerState: nextViewerState,
          messages: nextMessages,
          notifications: nextNotifs,
          unreadMessageThreads: nextUnreadThreads,
        };
      });
    });

    const socket = connectSocket(token);
    if (!socket) {
      return () => {
        cancelled = true;
      };
    }

    const onPostCreated = ({ post } = {}) => {
      if (!post) return;
      setPosts((prev) =>
        prev.some((p) => p.id === post.id)
          ? prev
          : [normalizePost(post), ...prev]
      );
    };

    const onPostUpdated = ({ post } = {}) => {
      if (!post) return;
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? normalizePost(post) : p))
      );
    };

    const onPostDeleted = ({ id } = {}) => {
      if (!id) return;
      setPosts((prev) => prev.filter((p) => p.id !== id));
    };

    const onMessageNew = (msg) => {
      if (!msg) return;
      const uid = String(currentUser.id);
      const isGroupThread = String(msg.recipientId || '').startsWith('group:');
      const threadKey = isGroupThread
        ? msg.recipientId
        : msg.senderId === uid
          ? msg.recipientId
          : msg.senderId;
      if (!threadKey) return;

      setSocial((prev) => {
        if (isGroupThread && viewerKey) {
          const joined =
            prev.viewerState[viewerKey]?.joinedGroups ||
            createDefaultViewerSocial().joinedGroups;
          const groupSlug = threadKey.slice('group:'.length);
          if (!joined.includes(groupSlug)) return prev;
        }

        const currentThread = prev.messages[threadKey] || [];
        if (currentThread.some((m) => m.id === msg.id)) return prev;
        const normalizedMsg = {
          ...msg,
          timestamp: msg.timestamp || Date.now(),
        };
        // Replace optimistic pending bubble if matching text/sender
        const withoutTemp = currentThread.filter(
          (m) =>
            !(
              String(m.id).startsWith('dm-temp-') &&
              m.text === msg.text &&
              (m.senderId === msg.senderId || m.senderName === msg.senderName)
            )
        );
        const nextProfiles =
          msg.senderProfile?.id &&
          msg.senderProfile.id !== uid &&
          !prev.profiles[msg.senderProfile.id]
            ? { ...prev.profiles, [msg.senderProfile.id]: msg.senderProfile }
            : prev.profiles;

        const nextUnreadThreads = { ...(prev.unreadMessageThreads || {}) };
        if (
          msg.senderId !== uid &&
          activeChatThreadRef.current !== threadKey
        ) {
          nextUnreadThreads[threadKey] =
            Number(nextUnreadThreads[threadKey] || 0) + 1;
        }

        return {
          ...prev,
          profiles: nextProfiles,
          unreadMessageThreads: nextUnreadThreads,
          messages: {
            ...prev.messages,
            [threadKey]: [...withoutTemp, normalizedMsg],
          },
        };
      });
    };

    const onNotificationNew = (notif) => {
      if (!notif?.id) return;
      setSocial((prev) => {
        if (prev.notifications.some((n) => n.id === notif.id)) return prev;
        return {
          ...prev,
          notifications: [notif, ...prev.notifications],
        };
      });
    };

    socket.on('community:post_created', onPostCreated);
    socket.on('community:post_updated', onPostUpdated);
    socket.on('community:post_deleted', onPostDeleted);
    socket.on('message:new', onMessageNew);
    socket.on('notification:new', onNotificationNew);

    return () => {
      cancelled = true;
      socket.off('community:post_created', onPostCreated);
      socket.off('community:post_updated', onPostUpdated);
      socket.off('community:post_deleted', onPostDeleted);
      socket.off('message:new', onMessageNew);
      socket.off('notification:new', onNotificationNew);
    };
  }, [currentUser]);

  const getViewerSocial = (viewerKey) => ({
    ...createDefaultViewerSocial(),
    ...(social.viewerState[viewerKey] || {}),
  });

  const updateViewerSocial = (viewerKey, updater, syncServer = true) => {
    setSocial((prev) => {
      const current = {
        ...createDefaultViewerSocial(),
        ...(prev.viewerState[viewerKey] || {}),
      };
      const updated = updater(current);
      if (syncServer && hasAuthToken()) {
        apiClient.put('/api/community/social', updated).catch(() => {});
      }
      return {
        ...prev,
        viewerState: {
          ...prev.viewerState,
          [viewerKey]: updated,
        },
      };
    });
  };

  const ensureUserProfile = (viewerKey, userObj, viewerRole) => {
    const existing = social.profiles[viewerKey];
    const LEGACY_PLACEHOLDERS = new Set([
      'Active member of the unified AgriConnect community.',
      'Supplying seeds, fertilizers, and farm advisory to local growers.',
      'Sharing seasonal crop updates, irrigation ideas, and field results.',
      'Drip scheduling and mulching',
      'Reduced seasonal irrigation usage',
      'Registered Agro Input Dealer',
      'Agricultural Input Supplier',
      'Independent Crop Grower',
      '4.8 / 5',
    ]);
    const pickUserField = (userVal, existingVal) => {
      if (userVal !== undefined && userVal !== null && String(userVal).trim() !== '') {
        return userVal;
      }
      if (existingVal && !LEGACY_PLACEHOLDERS.has(String(existingVal).trim())) {
        return existingVal;
      }
      return '';
    };

    const rawName = userObj?.name
      ? userObj.name.charAt(0).toUpperCase() + userObj.name.slice(1)
      : existing?.name || (viewerRole === 'shopkeeper' ? 'Shop Owner' : 'Farmer');

    const userExpertise = Array.isArray(userObj?.expertise) ? userObj.expertise : null;
    const cleanExistingExpertise = Array.isArray(existing?.expertise)
      ? existing.expertise
      : [];

    return {
      ...(existing || {}),
      id: viewerKey,
      name: rawName,
      initials: rawName.charAt(0).toUpperCase(),
      role: viewerRole,
      verified: Boolean(existing?.verified),
      location: userObj?.location || existing?.location || '',
      title: pickUserField(userObj?.title, existing?.title),
      experience: pickUserField(userObj?.experience, existing?.experience),
      expertise:
        userExpertise && userExpertise.length > 0
          ? userExpertise
          : existing
            ? cleanExistingExpertise
            : [],
      bio: pickUserField(userObj?.bio, existing?.bio),
      techniques: pickUserField(userObj?.techniques, existing?.techniques),
      achievements: pickUserField(userObj?.achievements, existing?.achievements),
      shopName:
        viewerRole === 'shopkeeper'
          ? userObj?.shopName || existing?.shopName || ''
          : '',
      shopAddress:
        viewerRole === 'shopkeeper'
          ? userObj?.shopAddress || existing?.shopAddress || ''
          : '',
      shopCategory:
        viewerRole === 'shopkeeper'
          ? userObj?.shopCategory || existing?.shopCategory || ''
          : '',
      gstNumber:
        viewerRole === 'shopkeeper'
          ? userObj?.gstNumber || existing?.gstNumber || ''
          : '',
      certifications:
        viewerRole === 'shopkeeper'
          ? pickUserField(userObj?.certifications, existing?.certifications)
          : '',
      rating: '',
      contactInfo: userObj?.email || existing?.contactInfo || '',
    };
  };

  const updateMyProfile = (viewerKey, profileData) => {
    setSocial((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [viewerKey]: {
          ...(prev.profiles[viewerKey] || {}),
          ...profileData,
          id: viewerKey,
        },
      },
    }));
  };

  const pushNotification = (notification) => {
    setSocial((prev) => ({
      ...prev,
      notifications: [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: 'Just now',
          read: false,
          ...notification,
        },
        ...prev.notifications,
      ],
    }));
  };

  const addPost = (newPost) => {
    const normalized = normalizePost({
      ...newPost,
      hashtags: extractHashtags(newPost.description || ''),
    });
    setPosts((prev) => [normalized, ...prev]);

    if (hasAuthToken()) {
      apiClient
        .post('/api/community/posts', newPost)
        .then((res) => {
          const saved = res?.data?.post;
          if (!saved) return;
          setPosts((prev) => {
            const withoutDup = prev.filter((p) => p.id !== saved.id);
            return withoutDup.map((p) =>
              p.id === normalized.id ? normalizePost(saved) : p
            );
          });
        })
        .catch(() => {});
    }
  };

  const editPost = (postId, updates) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? normalizePost({
              ...post,
              ...updates,
              hashtags: extractHashtags(updates.description ?? post.description ?? ''),
              edited: true,
            })
          : post
      )
    );
    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient.patch(`/api/community/posts/${postId}`, updates).catch(() => {});
    }
  };

  const getViewerIds = (fallbackKey = '') => {
    const derived = buildViewerKeyFromUser(currentUser);
    return [fallbackKey, derived, currentUser?.id].filter(Boolean);
  };

  const hasRepostedPost = (postId, viewerKey = '') => {
    const item = posts.find((p) => p.id === postId);
    const targetId = item?.repostedFrom?.id || postId;
    const targetPost = posts.find((p) => p.id === targetId) || item;
    const ids = getViewerIds(viewerKey);
    if (
      Array.isArray(targetPost?.repostedBy) &&
      targetPost.repostedBy.some((id) => ids.includes(id))
    ) {
      return true;
    }
    return posts.some(
      (p) =>
        p.repostedFrom?.id === targetId &&
        p.authorId &&
        ids.includes(p.authorId)
    );
  };

  const deletePost = (postId) => {
    const removing = posts.find((p) => p.id === postId);
    const origId = removing?.repostedFrom?.id;
    const ids = getViewerIds(removing?.authorId || '');

    setPosts((prev) =>
      prev
        .filter((post) => post.id !== postId)
        .map((post) => {
          if (!origId || post.id !== origId) return post;
          return {
            ...post,
            reposts: Math.max(0, Number(post.reposts || 1) - 1),
            repostedBy: (post.repostedBy || []).filter((id) => !ids.includes(id)),
          };
        })
    );
    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient.delete(`/api/community/posts/${postId}`).catch(() => {});
    }
  };

  const repostPost = async (postId, note, sharerMeta) => {
    const original = posts.find((p) => p.id === postId);
    if (!original) return { error: 'Post not found.' };
    const targetPost = original.repostedFrom ? original.repostedFrom : original;

    if (hasRepostedPost(targetPost.id, sharerMeta.authorId)) {
      return { duplicate: true };
    }

    const tempId = `repost-temp-${Date.now()}`;
    const activeAuthorId = currentUser?.id || sharerMeta.authorId;
    const cleanNote = String(note || '').trim();
    const repostPayload = {
      id: tempId,
      authorId: activeAuthorId,
      authorRole: sharerMeta.authorRole,
      isSeller: sharerMeta.authorRole === 'shopkeeper',
      verified: sharerMeta.verified,
      initials: sharerMeta.initials,
      author: sharerMeta.author,
      meta: 'Just now • Reposted to Community',
      description: cleanNote,
      hashtags: extractHashtags(cleanNote),
      repostedFrom: {
        id: targetPost.id,
        authorId: targetPost.authorId,
        author: targetPost.author,
        authorRole: targetPost.authorRole,
        verified: targetPost.verified,
        meta: targetPost.meta,
        prefix: targetPost.prefix,
        description: targetPost.description,
      },
      likes: 0,
      likedBy: [],
      reposts: 0,
      repostedBy: [],
      comments: 0,
      commentList: [],
    };
    const repostEntry = normalizePost(repostPayload);

    setPosts((prev) => [
      repostEntry,
      ...prev.map((p) =>
        p.id === targetPost.id
          ? {
              ...p,
              reposts: Number(p.reposts || 0) + 1,
              repostedBy: [...new Set([...(p.repostedBy || []), activeAuthorId])],
            }
          : p
      ),
    ]);

    if (hasAuthToken()) {
      try {
        const res = await apiClient.post('/api/community/posts', repostPayload);
        const saved = res?.data?.post;
        if (saved) {
          setPosts((prev) => {
            const withoutDup = prev.filter((p) => p.id !== saved.id);
            return withoutDup.map((p) =>
              p.id === tempId ? normalizePost(saved) : p
            );
          });
        }
        return { ok: true, post: saved };
      } catch (err) {
        setPosts((prev) =>
          prev
            .filter((p) => p.id !== tempId)
            .map((p) =>
              p.id === targetPost.id
                ? {
                    ...p,
                    reposts: Math.max(0, Number(p.reposts || 1) - 1),
                    repostedBy: (p.repostedBy || []).filter(
                      (id) => id !== activeAuthorId
                    ),
                  }
                : p
            )
        );
        return {
          error: err?.response?.data?.error || 'Could not repost right now.',
        };
      }
    }

    if (targetPost.authorId && targetPost.authorId !== sharerMeta.authorId) {
      pushNotification({
        type: 'interaction',
        fromId: sharerMeta.authorId,
        fromName: sharerMeta.author,
        fromRole: sharerMeta.authorRole,
        text: `${sharerMeta.author} reposted ${targetPost.author}'s post to the community.`,
      });
    }
    return { ok: true, post: repostEntry };
  };

  const toggleLike = (postId, likerKey, likerMeta) => {
    const target = posts.find((p) => p.id === postId);
    const activeLiker =
      hasAuthToken() && OBJECT_ID_RE.test(String(postId)) && currentUser?.id
        ? currentUser.id
        : likerKey;
    const wasLiked = Array.isArray(target?.likedBy) && target.likedBy.includes(activeLiker);

    setPosts((prev) =>
      prev.map((post) => (post.id === postId ? toggleLikeState(post, activeLiker) : post))
    );

    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient
        .patch(`/api/community/posts/${postId}`, { action: 'like' })
        .catch(() => {});
    } else if (!wasLiked && target && likerMeta && target.authorId !== likerKey) {
      pushNotification({
        type: 'interaction',
        fromId: likerKey,
        fromName: likerMeta.name,
        fromRole: likerMeta.role,
        text: `${likerMeta.name} liked ${target.author}'s post.`,
      });
    }
  };

  const addComment = (postId, newComment) => {
    const target = posts.find((p) => p.id === postId);
    const commentWithMeta = {
      id: Date.now(),
      likes: 0,
      likedBy: [],
      replies: [],
      ...newComment,
    };
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: post.comments + 1,
              commentList: [...(post.commentList || []), commentWithMeta],
            }
          : post
      )
    );
    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient
        .patch(`/api/community/posts/${postId}`, {
          action: 'comment',
          text: newComment.text,
        })
        .catch(() => {});
    } else if (target && newComment.authorId !== target.authorId) {
      pushNotification({
        type: 'interaction',
        fromId: newComment.authorId || 'member',
        fromName: newComment.author,
        fromRole: newComment.authorRole || 'farmer',
        text: `${newComment.author} commented on ${target.author}'s post.`,
      });
    }
  };

  const replyToComment = (postId, commentId, reply) => {
    const replyEntry = {
      id: `rep-${Date.now()}`,
      ...reply,
    };
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          comments: post.comments + 1,
          commentList: (post.commentList || []).map((c, idx) => {
            const cId = c.id ?? `legacy-${idx}`;
            return cId === commentId
              ? { ...c, replies: [...(c.replies || []), replyEntry] }
              : c;
          }),
        };
      })
    );
    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient
        .patch(`/api/community/posts/${postId}`, {
          action: 'reply',
          commentId,
          text: reply.text,
        })
        .catch(() => {});
    }
  };

  const toggleCommentLike = (postId, commentId, likerKey) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextComments = (post.commentList || []).map((comment, idx) => {
          const currentId = comment.id ?? `legacy-${idx}`;
          return currentId === commentId ? toggleLikeState(comment, likerKey) : comment;
        });
        return { ...post, commentList: nextComments };
      })
    );
    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient
        .patch(`/api/community/posts/${postId}`, {
          action: 'comment_like',
          commentId,
        })
        .catch(() => {});
    }
  };

  const votePoll = (postId, optionId, voterKey) => {
    const activeVoter =
      hasAuthToken() && OBJECT_ID_RE.test(String(postId)) && currentUser?.id
        ? currentUser.id
        : voterKey;

    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId || !post.poll) return post;
        const prevChoice = post.poll.votedBy?.[activeVoter];
        if (prevChoice === optionId) return post;
        const nextOptions = post.poll.options.map((opt) => {
          if (opt.id === optionId) return { ...opt, votes: opt.votes + 1 };
          if (opt.id === prevChoice) return { ...opt, votes: Math.max(0, opt.votes - 1) };
          return opt;
        });
        return {
          ...post,
          poll: {
            ...post.poll,
            options: nextOptions,
            votedBy: { ...(post.poll.votedBy || {}), [activeVoter]: optionId },
          },
        };
      })
    );
    if (hasAuthToken() && OBJECT_ID_RE.test(String(postId))) {
      apiClient
        .patch(`/api/community/posts/${postId}`, { action: 'vote', optionId })
        .catch(() => {});
    }
  };

  const toggleSavePost = (viewerKey, postId) => {
    updateViewerSocial(viewerKey, (cur) => {
      const exists = cur.savedPosts.includes(postId);
      return {
        ...cur,
        savedPosts: exists
          ? cur.savedPosts.filter((id) => id !== postId)
          : [postId, ...cur.savedPosts],
      };
    });
  };

  const hidePost = (viewerKey, postId) => {
    updateViewerSocial(viewerKey, (cur) => ({
      ...cur,
      hiddenPostIds: cur.hiddenPostIds.includes(postId)
        ? cur.hiddenPostIds
        : [...cur.hiddenPostIds, postId],
    }));
  };

  const toggleFollow = (viewerKey, targetId) => {
    if (!targetId || targetId === viewerKey) return;
    updateViewerSocial(viewerKey, (cur) => {
      const exists = cur.following.includes(targetId);
      return {
        ...cur,
        following: exists
          ? cur.following.filter((id) => id !== targetId)
          : [...cur.following, targetId],
      };
    });
  };

  const sendConnectionRequest = (viewerKey, targetId, senderMeta) => {
    if (!targetId || targetId === viewerKey) return;
    const cur = getViewerSocial(viewerKey);
    if (cur.connections.includes(targetId) || cur.pendingSent.includes(targetId)) return;
    updateViewerSocial(
      viewerKey,
      (state) => ({
        ...state,
        pendingSent: [...state.pendingSent, targetId],
      }),
      !hasAuthToken()
    );

    if (hasAuthToken()) {
      apiClient
        .post('/api/community/social/connect', { targetId })
        .catch(() => {});
    } else if (senderMeta) {
      pushNotification({
        type: 'connection_sent',
        fromId: viewerKey,
        fromName: senderMeta.name,
        fromRole: senderMeta.role,
        text: `Connection request sent to ${social.profiles[targetId]?.name || 'member'}.`,
        read: true,
      });
    }
  };

  const cancelConnectionRequest = (viewerKey, targetId) => {
    updateViewerSocial(viewerKey, (state) => ({
      ...state,
      pendingSent: state.pendingSent.filter((id) => id !== targetId),
    }));
  };

  const respondConnection = (viewerKey, notifId, fromId, accept) => {
    updateViewerSocial(
      viewerKey,
      (state) => ({
        ...state,
        connections:
          accept && !state.connections.includes(fromId)
            ? [...state.connections, fromId]
            : state.connections,
      }),
      !hasAuthToken()
    );
    setSocial((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notifId ? { ...n, read: true, resolved: true, accepted: accept } : n
      ),
    }));
    if (hasAuthToken()) {
      apiClient
        .post('/api/community/social/respond-connection', { notifId, fromId, accept })
        .catch(() => {});
    }
  };

  const toggleJoinGroup = (viewerKey, groupId) => {
    const cur = getViewerSocial(viewerKey);
    const alreadyJoined = cur.joinedGroups.includes(groupId);
    updateViewerSocial(
      viewerKey,
      (state) => ({
        ...state,
        joinedGroups: alreadyJoined
          ? state.joinedGroups.filter((id) => id !== groupId)
          : [...state.joinedGroups, groupId],
      }),
      !hasAuthToken()
    );
    setSocial((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              memberCount: alreadyJoined
                ? Math.max(0, g.memberCount - 1)
                : g.memberCount + 1,
            }
          : g
      ),
    }));
    if (hasAuthToken()) {
      apiClient
        .post(`/api/community/groups/${encodeURIComponent(groupId)}/toggle-join`)
        .catch(() => {});
    }
  };

  const createGroup = (viewerKey, { name, category, description }) => {
    const id = `${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const newGroup = {
      id,
      name: name.trim(),
      category: category.trim() || 'Regional & Crop',
      description: description.trim(),
      memberCount: 1,
    };
    setSocial((prev) => ({
      ...prev,
      groups: [newGroup, ...prev.groups],
    }));
    updateViewerSocial(
      viewerKey,
      (state) => ({
        ...state,
        joinedGroups: [...state.joinedGroups, id],
      }),
      !hasAuthToken()
    );

    if (hasAuthToken()) {
      apiClient
        .post('/api/community/groups', { name, category, description })
        .then((res) => {
          const saved = res?.data?.group;
          if (!saved) return;
          setSocial((prev) => ({
            ...prev,
            groups: prev.groups.map((g) => (g.id === id ? saved : g)),
          }));
        })
        .catch(() => {});
    }
    return newGroup;
  };

  const sendDirectMessage = (recipientId, senderProfile, text, attachment = null) => {
    const trimmed = text.trim();
    if ((!trimmed && !attachment) || !recipientId) return;
    const tempId = `dm-temp-${Date.now()}`;
    const isGroup = String(recipientId).startsWith('group:');
    const groupMeta = isGroup
      ? social.groups.find((g) => `group:${g.id}` === recipientId)
      : null;
    const recipientMeta = social.profiles[recipientId];

    const optimisticMsg = {
      id: tempId,
      senderId: currentUser?.id || senderProfile.id,
      senderName: senderProfile.name,
      text: trimmed,
      attachment,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now(),
      status: hasAuthToken() ? 'Sending...' : 'Saved locally',
    };

    setSocial((prev) => ({
      ...prev,
      messages: {
        ...prev.messages,
        [recipientId]: [...(prev.messages[recipientId] || []), optimisticMsg],
      },
      ...(!hasAuthToken()
        ? {
            notifications: [
              {
                id: `notif-${Date.now()}`,
                type: 'message',
                fromId: senderProfile.id,
                fromName: senderProfile.name,
                fromRole: senderProfile.role,
                text: `${senderProfile.name} sent a message to ${recipientMeta?.name || 'member'}.`,
                time: 'Just now',
                read: false,
              },
              ...prev.notifications,
            ],
          }
        : {}),
    }));

    if (hasAuthToken()) {
      apiClient
        .post(`/api/community/messages/${encodeURIComponent(recipientId)}`, {
          recipientName: isGroup
            ? groupMeta?.name || 'Discussion Group'
            : recipientMeta?.name || 'AgriConnect User',
          recipientRole: isGroup ? 'group' : recipientMeta?.role || 'farmer',
          text: trimmed,
          attachment,
        })
        .then((res) => {
          const saved = res?.data?.message;
          if (!saved) return;
          setSocial((prev) => {
            const existing = prev.messages[recipientId] || [];
            if (existing.some((m) => m.id === saved.id)) {
              return {
                ...prev,
                messages: {
                  ...prev.messages,
                  [recipientId]: existing.filter((m) => m.id !== tempId),
                },
              };
            }
            return {
              ...prev,
              messages: {
                ...prev.messages,
                [recipientId]: existing.map((m) => (m.id === tempId ? saved : m)),
              },
            };
          });
        })
        .catch(() => {
          setSocial((prev) => ({
            ...prev,
            messages: {
              ...prev.messages,
              [recipientId]: (prev.messages[recipientId] || []).map((m) =>
                m.id === tempId ? { ...m, status: 'Saved locally' } : m
              ),
            },
          }));
        });
    }
  };

  const reportContent = (viewerKey, target, reason, details) => {
    updateViewerSocial(viewerKey, (state) => ({
      ...state,
      reports: [
        {
          id: `rep-${Date.now()}`,
          targetType: target.type,
          targetId: target.id,
          targetLabel: target.label,
          reason,
          details,
          createdAt: new Date().toLocaleString(),
        },
        ...state.reports,
      ],
    }));
  };

  const toggleBlockUser = (viewerKey, targetId) => {
    if (!targetId || targetId === viewerKey) return;
    updateViewerSocial(viewerKey, (state) => {
      const blocked = state.blockedIds.includes(targetId);
      return {
        ...state,
        blockedIds: blocked
          ? state.blockedIds.filter((id) => id !== targetId)
          : [...state.blockedIds, targetId],
      };
    });
  };

  const updateNotifPrefs = (viewerKey, prefs) => {
    updateViewerSocial(viewerKey, (state) => ({
      ...state,
      notifPrefs: { ...(state.notifPrefs || {}), ...prefs },
    }));
  };

  const markNotificationRead = (id) => {
    setSocial((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    if (hasAuthToken() && OBJECT_ID_RE.test(String(id))) {
      apiClient.patch(`/api/community/notifications/${id}/read`).catch(() => {});
    }
  };

  const markAllNotificationsRead = () => {
    setSocial((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (hasAuthToken()) {
      apiClient.patch('/api/community/notifications/read-all').catch(() => {});
    }
  };

  const markThreadRead = (threadKey) => {
    if (!threadKey) return;
    setSocial((prev) => {
      const cur = prev.unreadMessageThreads || {};
      if (!cur[threadKey]) return prev;
      const next = { ...cur };
      delete next[threadKey];
      return { ...prev, unreadMessageThreads: next };
    });
    if (hasAuthToken()) {
      apiClient
        .post('/api/community/messages/mark-read', { threadKey })
        .catch(() => {});
    }
  };

  const activeViewerKey = buildViewerKeyFromUser(currentUser);
  const isOwnerMatch =
    !isBackendConfigured ||
    Boolean(activeViewerKey && social.ownerKey === activeViewerKey);
  const visibleMessages = isOwnerMatch ? social.messages : {};
  const visibleNotifications = isOwnerMatch ? social.notifications : [];
  const unreadMessageThreads = isOwnerMatch ? social.unreadMessageThreads || {} : {};
  const unreadMessageCount = Object.values(unreadMessageThreads).reduce(
    (sum, n) => sum + Number(n || 0),
    0
  );

  return (
    <CommunityContext.Provider
      value={{
        posts,
        profiles: social.profiles,
        groups: social.groups,
        messages: visibleMessages,
        notifications: visibleNotifications,
        unreadMessageThreads,
        unreadMessageCount,
        markThreadRead,
        setActiveChatThread,
        getViewerSocial,
        ensureUserProfile,
        updateMyProfile,
        addPost,
        editPost,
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
        sendConnectionRequest,
        cancelConnectionRequest,
        respondConnection,
        toggleJoinGroup,
        createGroup,
        sendDirectMessage,
        reportContent,
        toggleBlockUser,
        updateNotifPrefs,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </CommunityContext.Provider>
  );
}

export function useCommunity() {
  return useContext(CommunityContext);
}
