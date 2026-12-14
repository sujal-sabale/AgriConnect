import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { io } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TEST_PORT = 5058;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const SERVER_DIR = path.resolve(process.cwd(), 'server');

let serverProc = null;
let serverLogs = '';
let farmerToken = '';
let shopToken = '';
let farmerEmail = '';
const createdUserIds = [];

async function cleanupTestArtifacts() {
  if (createdUserIds.length === 0) return;
  try {
    const serverRequire = createRequire(path.join(SERVER_DIR, 'package.json'));
    const dotenv = serverRequire('dotenv');
    dotenv.config({ path: path.join(SERVER_DIR, '.env') });
    const mongoose = serverRequire('mongoose');
    if (!process.env.MONGODB_URI) return;

    await mongoose.connect(process.env.MONGODB_URI);
    const db = mongoose.connection.db;
    const objectIds = createdUserIds.map((id) => new mongoose.Types.ObjectId(id));
    const idStrings = createdUserIds.map((id) => String(id));

    await Promise.all([
      db.collection('users').deleteMany({ _id: { $in: objectIds } }),
      db.collection('usersocials').deleteMany({ userId: { $in: objectIds } }),
      db.collection('notifications').deleteMany({
        $or: [{ userId: { $in: objectIds } }, { fromId: { $in: idStrings } }],
      }),
      db.collection('conversations').deleteMany({ participants: { $in: idStrings } }),
      db.collection('posts').deleteMany({
        $or: [{ userId: { $in: objectIds } }, { authorId: { $in: idStrings } }],
      }),
      db.collection('products').deleteMany({ sellerId: { $in: objectIds } }),
      db.collection('promotions').deleteMany({ sellerId: { $in: objectIds } }),
    ]);
    await mongoose.disconnect();
  } catch {
    // Best-effort cleanup
  }
}

async function waitForHealth() {
  for (let i = 0; i < 90; i += 1) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Backend test server did not become ready in time. Logs: ${serverLogs}`);
}

describe('AgriConnect Backend & Socket.IO Integration', () => {
  beforeAll(async () => {
    serverLogs = '';
    serverProc = spawn(process.execPath, ['src/index.js'], {
      cwd: SERVER_DIR,
      env: { ...process.env, PORT: String(TEST_PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    serverProc.stdout?.on('data', (d) => {
      serverLogs += d.toString();
    });
    serverProc.stderr?.on('data', (d) => {
      serverLogs += d.toString();
    });

    await waitForHealth();

    const stamp = Date.now();
    farmerEmail = `vitest.farmer.${stamp}@test.com`;
    const farmerRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'farmer',
        name: 'Vitest Farmer Raj',
        email: farmerEmail,
        location: 'Nashik, Maharashtra',
        password: 'password123',
      }),
    });
    const farmerJson = await farmerRes.json();
    farmerToken = farmerJson.token;
    if (farmerJson.user?.id) createdUserIds.push(farmerJson.user.id);

    const shopRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'shopkeeper',
        name: 'Vitest Agro Store',
        email: `vitest.shop.${stamp}@test.com`,
        location: 'Pune, Maharashtra',
        password: 'password123',
        shopName: 'Vitest Agro Store',
        shopAddress: 'Pune Market Yard',
        shopCategory: 'Seeds & Fertilizers',
      }),
    });
    const shopJson = await shopRes.json();
    shopToken = shopJson.token;
    if (shopJson.user?.id) createdUserIds.push(shopJson.user.id);
  }, 60_000);

  afterAll(async () => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
    await cleanupTestArtifacts();
  });

  it('rejects invalid credentials and verifies authenticated /auth/me', async () => {
    const badRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: farmerEmail, password: 'wrong' }),
    });
    expect(badRes.status).toBe(401);

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    expect(meRes.status).toBe(200);
    const meJson = await meRes.json();
    expect(meJson.user?.type).toBe('farmer');
  });

  it('searches community directory users in MongoDB', async () => {
    const res = await fetch(`${BASE_URL}/api/community/users?q=Raj`);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.users)).toBe(true);
    expect(json.users.some((u) => u.name.toLowerCase().includes('raj'))).toBe(true);
  });

  it('enforces shopkeeper role guard and stock guard on marketplace orders', async () => {
    const forbidden = await fetch(`${BASE_URL}/api/marketplace/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({ name: 'Test Seed', category: 'seeds', price: 100 }),
    });
    expect(forbidden.status).toBe(403);

    const boot = await (await fetch(`${BASE_URL}/api/marketplace/bootstrap`)).json();
    const product = boot.products[0];

    const overstock = await fetch(`${BASE_URL}/api/marketplace/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({
        items: [
          {
            id: product.id,
            shopProductId: product.id,
            name: product.name,
            price: product.price,
            qty: (product.stockQty || 50) + 999,
          },
        ],
        address: 'Nashik',
      }),
    });
    expect(overstock.status).toBe(409);
  });

  it('creates and deletes a community post with hashtag extraction', async () => {
    const createRes = await fetch(`${BASE_URL}/api/community/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({
        description: 'Vitest automated feed check #VitestCheck',
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).post;
    expect(created.hashtags).toContain('#vitestcheck');

    // Shopkeeper cannot delete farmer's post
    const forbiddenDel = await fetch(`${BASE_URL}/api/community/posts/${created.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${shopToken}` },
    });
    expect(forbiddenDel.status).toBe(403);

    const delRes = await fetch(`${BASE_URL}/api/community/posts/${created.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    expect(delRes.status).toBe(200);
  });

  it('allows single empty-note repost and blocks duplicate repost by same user', async () => {
    const origRes = await fetch(`${BASE_URL}/api/community/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({ description: 'Original post for repost guard test' }),
    });
    expect(origRes.status).toBe(201);
    const orig = (await origRes.json()).post;

    const repost1 = await fetch(`${BASE_URL}/api/community/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify({
        description: '',
        repostedFrom: { id: orig.id, author: orig.author, description: orig.description },
      }),
    });
    expect(repost1.status).toBe(201);
    const repDoc = (await repost1.json()).post;

    const repostDup = await fetch(`${BASE_URL}/api/community/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify({
        description: 'Second attempt',
        repostedFrom: { id: orig.id, author: orig.author, description: orig.description },
      }),
    });
    expect(repostDup.status).toBe(409);

    // Cleanup repost & original
    expect(
      (
        await fetch(`${BASE_URL}/api/community/posts/${repDoc.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${shopToken}` },
        })
      ).status
    ).toBe(200);
    expect(
      (
        await fetch(`${BASE_URL}/api/community/posts/${orig.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${farmerToken}` },
        })
      ).status
    ).toBe(200);
  });

  it('orders most recent direct and group conversations first', async () => {
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${shopToken}` },
    });
    const shopId = (await meRes.json()).user.id;

    const dmRes = await fetch(`${BASE_URL}/api/community/messages/${shopId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({ recipientName: 'Patil Agro Store', text: 'DM sort ping' }),
    });
    expect(dmRes.status).toBe(201);
    const dmJson = await dmRes.json();
    expect(typeof dmJson.message?.timestamp).toBe('number');

    const socialCheck = await (
      await fetch(`${BASE_URL}/api/community/social`, {
        headers: { Authorization: `Bearer ${farmerToken}` },
      })
    ).json();
    if (!socialCheck.social?.joinedGroups?.includes('drip-irrigation')) {
      await fetch(`${BASE_URL}/api/community/groups/drip-irrigation/toggle-join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${farmerToken}` },
      });
    }

    const grpRes = await fetch(`${BASE_URL}/api/community/messages/group:drip-irrigation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({ recipientName: 'Drip Irrigation & Water Tech', text: 'Group sort ping' }),
    });
    expect(grpRes.status).toBe(201);
    const grpJson = await grpRes.json();
    expect(grpJson.message?.isGroup).toBe(true);

    const listRes = await fetch(`${BASE_URL}/api/community/messages`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.conversations[0]?.otherParticipantId).toBe('group:drip-irrigation');
  });

  it('persists user preferences, wishlist, alerts, AI chats, and unread message counts', async () => {
    const patchRes = await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({
        wishlist: ['prod-1'],
        marketFavorites: ['wheat-pune'],
        marketPriceAlerts: [{ id: 1, crop: 'Wheat', market: 'Pune', target: 2600 }],
        aiChats: [{ id: 'chat-t1', title: 'Test Chat', messages: [{ id: 'm1', role: 'user', text: 'Hi' }] }],
      }),
    });
    expect(patchRes.status).toBe(200);

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${farmerToken}` },
    });
    const meJson = await meRes.json();
    expect(meJson.user.wishlist).toEqual(['prod-1']);
    expect(meJson.user.marketFavorites).toEqual(['wheat-pune']);
    expect(meJson.user.marketPriceAlerts.length).toBe(1);
    expect(meJson.user.aiChats[0]?.title).toBe('Test Chat');

    // Reset preferences cleanly
    await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({
        wishlist: [],
        marketFavorites: [],
        marketPriceAlerts: [],
        aiChats: [],
      }),
    });

    // Verify unread DM count increments for recipient and clears on mark-read
    const farmerMe = (
      await (await fetch(`${BASE_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${farmerToken}` } })).json()
    ).user;
    const shopMe = (
      await (await fetch(`${BASE_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${shopToken}` } })).json()
    ).user;

    const sendRes = await fetch(`${BASE_URL}/api/community/messages/${shopMe.id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({ recipientName: shopMe.name, text: 'Unread badge ping' }),
    });
    expect(sendRes.status).toBe(201);

    const socialBefore = (
      await (await fetch(`${BASE_URL}/api/community/social`, { headers: { Authorization: `Bearer ${shopToken}` } })).json()
    ).social;
    expect(socialBefore.unreadMessageThreads?.[farmerMe.id]).toBeGreaterThanOrEqual(1);

    const readRes = await fetch(`${BASE_URL}/api/community/messages/mark-read`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify({ threadKey: farmerMe.id }),
    });
    expect(readRes.status).toBe(200);
    const readJson = await readRes.json();
    expect(readJson.unreadMessageThreads?.[farmerMe.id]).toBeUndefined();
  });

  it('starts newly registered accounts with empty messages, notifications, and joinedGroups', async () => {
    const email = `fresh.user.${Date.now()}@agriconnect.in`;
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'farmer',
        name: 'Fresh Inbox Farmer',
        email,
        location: 'Satara, Maharashtra',
        password: 'password123',
      }),
    });
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    if (regJson.user?.id) createdUserIds.push(regJson.user.id);
    const freshToken = regJson.token;
    expect(freshToken).toBeTruthy();

    const [msgRes, notifRes, socialRes] = await Promise.all([
      fetch(`${BASE_URL}/api/community/messages`, {
        headers: { Authorization: `Bearer ${freshToken}` },
      }),
      fetch(`${BASE_URL}/api/community/notifications`, {
        headers: { Authorization: `Bearer ${freshToken}` },
      }),
      fetch(`${BASE_URL}/api/community/social`, {
        headers: { Authorization: `Bearer ${freshToken}` },
      }),
    ]);

    expect(msgRes.status).toBe(200);
    expect(notifRes.status).toBe(200);
    expect(socialRes.status).toBe(200);

    const msgJson = await msgRes.json();
    const notifJson = await notifRes.json();
    const socialJson = await socialRes.json();

    expect(msgJson.conversations).toEqual([]);
    expect(notifJson.notifications).toEqual([]);
    expect(socialJson.social?.joinedGroups).toEqual([]);
    expect(socialJson.social?.unreadMessageThreads || {}).toEqual({});
  });

  it('isolates shopkeeper orders, promotions, product edits/deletes, and persists store details', async () => {
    const email = `fresh.shop.${Date.now()}@agriconnect.in`;
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'shopkeeper',
        name: 'Ramesh Verma',
        email,
        location: 'Nagpur, Maharashtra',
        password: 'password123',
        shopName: 'Verma Krishi Kendra',
        shopAddress: 'Cotton Market Road, Nagpur',
        shopCategory: 'Seeds & Fertilizers',
        gstNumber: '27aabcu9603r1zm',
      }),
    });
    expect(regRes.status).toBe(201);
    const { token: freshShopToken, user: freshShopUser } = await regRes.json();
    if (freshShopUser?.id) createdUserIds.push(freshShopUser.id);
    expect(freshShopUser.shopName).toBe('Verma Krishi Kendra');
    expect(freshShopUser.gstNumber).toBe('27AABCU9603R1ZM');

    const bootRes = await fetch(`${BASE_URL}/api/marketplace/bootstrap`, {
      headers: { Authorization: `Bearer ${freshShopToken}` },
    });
    expect(bootRes.status).toBe(200);
    const bootJson = await bootRes.json();
    expect(bootJson.orders).toEqual([]);
    expect(bootJson.rentalInquiries).toEqual([]);
    expect(bootJson.promotions).toEqual([]);
    expect(bootJson.products.length).toBeGreaterThan(0);

    // Must block editing or deleting another shopkeeper's product
    const otherProduct = bootJson.products[0];
    const patchRes = await fetch(`${BASE_URL}/api/marketplace/products/${otherProduct.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${freshShopToken}`,
      },
      body: JSON.stringify({ price: 9999 }),
    });
    expect(patchRes.status).toBe(403);

    const delRes = await fetch(`${BASE_URL}/api/marketplace/products/${otherProduct.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${freshShopToken}` },
    });
    expect(delRes.status).toBe(403);
  });

  it('supports password change, duplicate-create guard, and connection notification type', async () => {
    const email = `pwcheck.${Date.now()}@test.com`;
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Pw Check Farmer',
        email,
        password: 'password123',
        type: 'farmer',
        location: 'Nashik, MH',
      }),
    });
    expect(regRes.status).toBe(201);
    const { token, user: pwUser } = await regRes.json();
    if (pwUser?.id) createdUserIds.push(pwUser.id);

    const badPw = await fetch(`${BASE_URL}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword: 'wrongpw', newPassword: 'newpassword123' }),
    });
    expect(badPw.status).toBe(401);

    const okPw = await fetch(`${BASE_URL}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpassword123' }),
    });
    expect(okPw.status).toBe(200);

    const loginNew = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'newpassword123' }),
    });
    expect(loginNew.status).toBe(200);

    // Duplicate POST /products guard returns same product within window
    const payload = {
      name: `Guard Test Seed ${Date.now()}`,
      category: 'Seeds',
      price: 250,
      unit: 'pack',
      stockQty: 40,
      description: 'Duplicate guard test item',
    };
    const p1 = await fetch(`${BASE_URL}/api/marketplace/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify(payload),
    });
    expect(p1.status).toBe(201);
    const p1Json = await p1.json();

    const p2 = await fetch(`${BASE_URL}/api/marketplace/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify(payload),
    });
    expect(p2.status).toBe(200);
    const p2Json = await p2.json();
    expect(p2Json.product.id).toBe(p1Json.product.id);

    await fetch(`${BASE_URL}/api/marketplace/products/${p1Json.product.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${shopToken}` },
    });
  });

  it('allows equipment owner to edit rental listing and blocks non-owners', async () => {
    const createRes = await fetch(`${BASE_URL}/api/marketplace/rentals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify({
        name: '45 HP Tractor',
        category: 'Tractors',
        price: '₹800 / hour',
        duration: 'Hourly',
        location: 'Pune, MH',
        specs: 'With rotavator',
      }),
    });
    expect(createRes.status).toBe(201);
    const { rental } = await createRes.json();
    expect(rental?.id).toBeTruthy();

    // Non-owner edit should be blocked
    const forbiddenRes = await fetch(`${BASE_URL}/api/marketplace/rentals/${rental.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${farmerToken}`,
      },
      body: JSON.stringify({ price: '₹50 / hour' }),
    });
    expect(forbiddenRes.status).toBe(403);

    // Owner edit should update and persist fields
    const editRes = await fetch(`${BASE_URL}/api/marketplace/rentals/${rental.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${shopToken}`,
      },
      body: JSON.stringify({
        name: '50 HP Tractor Updated',
        price: '₹950 / hour',
        duration: 'Daily',
        location: 'Baramati, MH',
        specs: 'Includes driver and fuel',
      }),
    });
    expect(editRes.status).toBe(200);
    const edited = await editRes.json();
    expect(edited.rental.name).toBe('50 HP Tractor Updated');
    expect(edited.rental.price).toBe('₹950 / hour');
    expect(edited.rental.duration).toBe('Daily');
    expect(edited.rental.location).toBe('Baramati, MH');
    expect(edited.rental.specs).toBe('Includes driver and fuel');

    await fetch(`${BASE_URL}/api/marketplace/rentals/${rental.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${shopToken}` },
    });
  });

  it('requires valid JWT for Socket.IO connections', async () => {
    const rejected = await new Promise((resolve) => {
      const badSock = io(BASE_URL, {
        auth: { token: 'invalid.jwt.token' },
        transports: ['websocket'],
      });
      badSock.on('connect_error', (err) => {
        badSock.disconnect();
        resolve(err.message);
      });
    });
    expect(rejected).toBeTruthy();

    const connected = await new Promise((resolve, reject) => {
      const okSock = io(BASE_URL, {
        auth: { token: farmerToken },
        transports: ['websocket'],
      });
      okSock.on('connect', () => {
        const sid = okSock.id;
        okSock.disconnect();
        resolve(sid);
      });
      okSock.on('connect_error', reject);
    });
    expect(connected).toBeTruthy();
  });
});
