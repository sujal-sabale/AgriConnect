import crypto from 'node:crypto';
import { Router } from 'express';
import { requireAuth, requireRole, verifyJwtToken } from '../middleware/auth.js';
import User from '../models/User.js';
import { createAndEmitNotification } from '../utils/realtime.js';
import {
  CropListing,
  EquipmentRental,
  Order,
  Product,
  Promotion,
  RentalInquiry,
} from '../models/MarketplaceModels.js';

const router = Router();

function computeStockStatus(qty) {
  if (qty <= 0) return 'out-of-stock';
  if (qty <= 10) return 'low-stock';
  return 'in-stock';
}

function serializeProduct(doc) {
  const o = doc.toObject();
  return { ...o, id: String(o._id), shopProductId: String(o._id) };
}

function serializeDoc(doc) {
  const o = doc.toObject();
  return { ...o, id: String(o._id) };
}

async function resolveOptionalUser(req) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return null;
    const payload = verifyJwtToken(token);
    if (!payload?.sub) return null;
    return await User.findById(payload.sub).select('-passwordHash');
  } catch {
    return null;
  }
}

function getStoreDisplayName(user) {
  return (user?.shopName || '').trim() || user?.name || 'AgriConnect Store';
}

function isOwnedBySeller(doc, user) {
  if (!doc || !user) return false;
  if (doc.sellerId) {
    return String(doc.sellerId) === String(user._id);
  }
  const sellerLabel = String(doc.seller || doc.sellerName || '').trim().toLowerCase();
  const matchesName =
    sellerLabel &&
    (sellerLabel === String(user.name || '').trim().toLowerCase() ||
      sellerLabel === String(user.shopName || '').trim().toLowerCase());
  return Boolean(matchesName || user.email === 'shopkeeper@agriconnect.in');
}

function isOrderOwnedBySeller(orderDoc, user, sellerProductIds = new Set()) {
  if (!orderDoc || !user) return false;
  if (orderDoc.sellerId) {
    return String(orderDoc.sellerId) === String(user._id);
  }
  if (orderDoc.productId && sellerProductIds.has(String(orderDoc.productId))) {
    return true;
  }
  return user.email === 'shopkeeper@agriconnect.in';
}

function isRentalInquiryForOwner(inq, user) {
  if (!inq || !user) return false;
  if (inq.ownerId) {
    return String(inq.ownerId) === String(user._id);
  }
  const ownerStr = String(inq.owner || '').trim().toLowerCase();
  return (
    ownerStr === String(user.name || '').trim().toLowerCase() ||
    (user.shopName && ownerStr === String(user.shopName).trim().toLowerCase())
  );
}

router.get('/bootstrap', async (req, res) => {
  try {
    const authUser = await resolveOptionalUser(req);
    const [products, orders, cropListings, rentals, rentalInquiries, promotions] =
      await Promise.all([
        Product.find().sort({ createdAt: -1 }),
        authUser ? Order.find().sort({ createdAt: -1 }) : Promise.resolve([]),
        CropListing.find().sort({ createdAt: -1 }),
        EquipmentRental.find().sort({ createdAt: -1 }),
        authUser ? RentalInquiry.find().sort({ createdAt: -1 }) : Promise.resolve([]),
        Promotion.find().sort({ createdAt: -1 }),
      ]);

    const sellerProductIds = new Set(
      authUser?.type === 'shopkeeper'
        ? products
          .filter((p) => isOwnedBySeller(p, authUser))
          .map((p) => String(p._id))
        : []
    );

    const visibleOrders = !authUser
      ? []
      : authUser.type === 'shopkeeper'
        ? orders.filter((o) => isOrderOwnedBySeller(o, authUser, sellerProductIds))
        : orders.filter(
          (o) =>
            (o.buyerId && String(o.buyerId) === String(authUser._id)) ||
            (!o.buyerId && authUser.email === 'farmer@agriconnect.in')
        );

    const visibleInquiries = !authUser
      ? []
      : authUser.type === 'shopkeeper'
        ? rentalInquiries.filter((inq) => isRentalInquiryForOwner(inq, authUser))
        : rentalInquiries.filter(
          (inq) =>
            (inq.requesterId && String(inq.requesterId) === String(authUser._id)) ||
            (inq.ownerId && String(inq.ownerId) === String(authUser._id)) ||
            (!inq.ownerId && isRentalInquiryForOwner(inq, authUser))
        );

    const visiblePromotions =
      authUser?.type === 'shopkeeper'
        ? promotions.filter((pr) => isOwnedBySeller(pr, authUser))
        : promotions;

    const mappedOrders = visibleOrders.map((o) => {
      const obj = o.toObject();
      return { ...obj, _mongoId: String(obj._id), id: obj.orderCode || String(obj._id) };
    });

    const mappedCrops = cropListings.map((c) => {
      const obj = c.toObject();
      return {
        ...obj,
        id: String(obj._id),
        inquiries: (obj.inquiries || []).map((inq) => ({
          ...inq,
          id: String(inq._id),
        })),
      };
    });

    return res.json({
      products: products.map(serializeProduct),
      orders: mappedOrders,
      cropListings: mappedCrops,
      rentals: rentals.map(serializeDoc),
      rentalInquiries: visibleInquiries.map(serializeDoc),
      promotions: visiblePromotions.map(serializeDoc),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load marketplace data.' });
  }
});

function sanitizeMediaUrl(url, fallback = '') {
  const clean = String(url || '').trim();
  if (!clean || clean.startsWith('blob:')) return fallback;
  return clean;
}

// Products (Shopkeeper creates/edits/deletes; Buyers purchase)
router.post('/products', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const { name, category, price, unit, stockQty, image, description, location } =
      req.body || {};
    const numPrice = Number(price);
    const numQty = Number(stockQty ?? 0);
    if (!name?.trim() || !category || !numPrice || numPrice <= 0) {
      return res.status(400).json({ error: 'Valid product name, category, and price required.' });
    }
    const cleanName = name.trim();
    const cleanCat = String(category).toLowerCase();
    const recentDup = await Product.findOne({
      sellerId: req.user._id,
      name: cleanName,
      category: cleanCat,
      price: numPrice,
      stockQty: Math.max(0, numQty),
      createdAt: { $gte: new Date(Date.now() - 4000) },
    });
    if (recentDup) {
      return res.status(200).json({ product: serializeProduct(recentDup) });
    }

    const created = await Product.create({
      name: cleanName,
      category: cleanCat,
      price: numPrice,
      unit: unit || 'unit',
      priceLabel: `₹${numPrice.toLocaleString('en-IN')}/${unit || 'unit'}`,
      stockQty: Math.max(0, numQty),
      stockStatus: computeStockStatus(Math.max(0, numQty)),
      seller: getStoreDisplayName(req.user),
      sellerId: req.user._id,
      location: (location || req.user.location || 'maharashtra').toLowerCase(),
      image: sanitizeMediaUrl(image),
      description: description?.trim() || '',
    });
    return res.status(201).json({ product: serializeProduct(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not create product.' });
  }
});

router.patch('/products/:id', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const doc = await Product.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Product not found.' });
    if (!isOwnedBySeller(doc, req.user)) {
      return res.status(403).json({ error: 'Only the product seller can update this item.' });
    }

    const { name, category, price, unit, stockQty, image, description, expiryDate } =
      req.body || {};
    if (name !== undefined) doc.name = name.trim();
    if (category !== undefined) doc.category = String(category).toLowerCase();
    if (price !== undefined) doc.price = Number(price);
    if (unit !== undefined) doc.unit = unit;
    if (stockQty !== undefined) {
      doc.stockQty = Math.max(0, Number(stockQty));
      doc.stockStatus = computeStockStatus(doc.stockQty);
    }
    if (image !== undefined) {
      const safeImage = sanitizeMediaUrl(image);
      if (safeImage) doc.image = safeImage;
    }
    if (description !== undefined) doc.description = description;
    if (expiryDate !== undefined) doc.expiryDate = expiryDate;
    doc.priceLabel = `₹${Number(doc.price).toLocaleString('en-IN')}/${doc.unit || 'unit'}`;

    await doc.save();
    return res.json({ product: serializeProduct(doc) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update product.' });
  }
});

router.delete('/products/:id', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const doc = await Product.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Product not found.' });
    if (!isOwnedBySeller(doc, req.user)) {
      return res.status(403).json({ error: 'Only the product seller can delete this item.' });
    }
    await doc.deleteOne();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not delete product.' });
  }
});

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePromoDiscount(promoDoc, subtotal) {
  if (!promoDoc || subtotal <= 0) return 0;
  const raw = String(promoDoc.discount || '').trim();
  const numMatch = raw.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return 0;
  const val = Number(numMatch[1]);
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (raw.includes('%')) {
    return Math.min(subtotal, Math.round((subtotal * val) / 100));
  }
  return Math.min(subtotal, Math.round(val));
}

function isPromoActive(promoDoc) {
  if (!promoDoc || promoDoc.status !== 'Active') return false;
  const validTill = String(promoDoc.validTill || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(validTill)) {
    const today = new Date().toISOString().slice(0, 10);
    if (validTill < today) return false;
  }
  return true;
}

async function findMatchingProduct(item) {
  const candidateId = item.shopProductId || item.id;
  if (candidateId && /^[a-f\d]{24}$/i.test(String(candidateId))) {
    const byId = await Product.findById(candidateId);
    if (byId) return byId;
  }
  if (item.name) {
    return Product.findOne({
      name: new RegExp(`^${escapeRegex(item.name)}$`, 'i'),
    });
  }
  return null;
}

async function prepareCheckoutPricing(items = [], promoCode = '') {
  if (!Array.isArray(items) || items.length === 0) {
    return { status: 400, error: 'Order items are required.' };
  }

  const resolvedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Number(item.qty || 1));
    const productDoc = await findMatchingProduct(item);
    if (productDoc && Number(productDoc.stockQty || 0) < qty) {
      return {
        status: 409,
        error: `Insufficient stock for ${productDoc.name} (only ${productDoc.stockQty} left).`,
      };
    }
    const unitPrice = productDoc ? Number(productDoc.price) : Number(item.price || 0);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return { status: 400, error: `Invalid price for ${item.name || 'item'}.` };
    }
    const lineSubtotal = unitPrice * qty;
    subtotal += lineSubtotal;
    resolvedItems.push({
      name: productDoc?.name || item.name,
      qty,
      unitPrice,
      lineSubtotal,
      productDoc,
    });
  }

  let promoDoc = null;
  let eligibleSubtotal = subtotal;
  const cleanCode = String(promoCode || '').trim().toUpperCase();
  if (cleanCode) {
    promoDoc = await Promotion.findOne({ code: cleanCode });
    if (!isPromoActive(promoDoc)) {
      return { status: 400, error: `Promo code "${cleanCode}" is invalid or expired.` };
    }
    if (promoDoc.sellerId) {
      const sellerItems = resolvedItems.filter(
        (entry) =>
          entry.productDoc?.sellerId &&
          String(entry.productDoc.sellerId) === String(promoDoc.sellerId)
      );
      if (sellerItems.length === 0) {
        return {
          status: 400,
          error: `Promo code "${cleanCode}" applies only to items from ${promoDoc.sellerName || 'its issuing store'}.`,
        };
      }
      eligibleSubtotal = sellerItems.reduce((sum, entry) => sum + entry.lineSubtotal, 0);
    }
  }

  const discountAmount = parsePromoDiscount(promoDoc, eligibleSubtotal);
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const gstAmount = Math.round(taxableSubtotal * 0.05);
  const grandTotal = taxableSubtotal + gstAmount;

  return {
    resolvedItems,
    promoDoc,
    promoCode: promoDoc ? promoDoc.code : '',
    subtotal,
    discountAmount,
    gstAmount,
    grandTotal,
  };
}

async function finalizeCheckoutOrders({
  user,
  pricing,
  address,
  paymentMethod = 'cod',
  paymentStatus = 'pending',
  razorpayOrderId = '',
  razorpayPaymentId = '',
}) {
  const { resolvedItems, promoDoc, promoCode, subtotal, discountAmount, gstAmount, grandTotal } =
    pricing;

  // Atomically reserve stock first so concurrent orders cannot oversell.
  const deductedProducts = [];
  try {
    for (const entry of resolvedItems) {
      if (!entry.productDoc) continue;
      const updated = await Product.findOneAndUpdate(
        { _id: entry.productDoc._id, stockQty: { $gte: entry.qty } },
        { $inc: { stockQty: -entry.qty } },
        { new: true }
      );
      if (!updated) {
        throw new Error(
          `Insufficient stock for ${entry.productDoc.name}. Please refresh your cart.`
        );
      }
      updated.stockStatus = computeStockStatus(updated.stockQty);
      await updated.save();
      deductedProducts.push({ id: updated._id, qty: entry.qty });
    }
  } catch (stockErr) {
    for (const rollback of deductedProducts) {
      const doc = await Product.findByIdAndUpdate(
        rollback.id,
        { $inc: { stockQty: rollback.qty } },
        { new: true }
      );
      if (doc) {
        doc.stockStatus = computeStockStatus(doc.stockQty);
        await doc.save();
      }
    }
    const err = new Error(stockErr.message);
    err.statusCode = 409;
    throw err;
  }

  const now = new Date();
  const dateCompact = now.toISOString().slice(0, 10).replace(/-/g, '');
  const timeLabel = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const sharedInvoice = `INV-${dateCompact}-${Date.now().toString().slice(-4)}`;

  let allocatedDiscount = 0;
  let allocatedGst = 0;
  const createdOrders = [];

  for (let idx = 0; idx < resolvedItems.length; idx += 1) {
    const entry = resolvedItems[idx];
    const isLast = idx === resolvedItems.length - 1;
    const ratio = subtotal > 0 ? entry.lineSubtotal / subtotal : 1 / resolvedItems.length;

    const itemDiscount = isLast
      ? Math.max(0, discountAmount - allocatedDiscount)
      : Math.round(discountAmount * ratio);
    allocatedDiscount += itemDiscount;

    const itemGst = isLast
      ? Math.max(0, gstAmount - allocatedGst)
      : Math.round(gstAmount * ratio);
    allocatedGst += itemGst;

    const itemGrandTotal = Math.max(0, entry.lineSubtotal - itemDiscount) + itemGst;

    const orderDoc = await Order.create({
      orderCode: `ORD-${Date.now().toString().slice(-4)}${idx}`,
      buyerId: user._id,
      sellerId: entry.productDoc?.sellerId || null,
      sellerName: entry.productDoc?.seller || '',
      customer: user.name,
      product: entry.name,
      productId: entry.productDoc ? String(entry.productDoc._id) : '',
      quantity: `${entry.qty} Unit(s)`,
      qtyCount: entry.qty,
      amount: entry.lineSubtotal,
      subtotal: entry.lineSubtotal,
      discountAmount: itemDiscount,
      gstAmount: itemGst,
      grandTotal: itemGrandTotal,
      promoCode,
      paymentMethod,
      paymentStatus,
      razorpayOrderId,
      razorpayPaymentId,
      invoiceNumber: `${sharedInvoice}${resolvedItems.length > 1 ? `-${idx + 1}` : ''}`,
      status: 'pending',
      date: now.toISOString().slice(0, 10),
      dateLabel: `Today, ${timeLabel}`,
      address: address || user.location || 'India',
      trackingStep: 1,
    });

    const obj = orderDoc.toObject();
    createdOrders.push({
      ...obj,
      _mongoId: String(obj._id),
      id: obj.orderCode,
    });
  }

  if (promoDoc) {
    await Promotion.findByIdAndUpdate(promoDoc._id, { $inc: { redemptions: 1 } });
  }

  const freshProducts = await Product.find().sort({ createdAt: -1 });
  return {
    orders: createdOrders,
    products: freshProducts.map(serializeProduct),
    summary: { subtotal, discountAmount, gstAmount, grandTotal, invoiceNumber: sharedInvoice },
  };
}

async function notifyOrderSellers(reqApp, buyerUser, result, label = 'New COD order') {
  const sellerIds = [
    ...new Set(
      (result.orders || [])
        .map((o) => o.sellerId && String(o.sellerId))
        .filter(Boolean)
    ),
  ];
  const payload = {
    type: 'alert',
    fromId: String(buyerUser._id),
    fromName: buyerUser.name,
    fromRole: buyerUser.type,
    text: `${label} (${result.orders?.[0]?.id || 'Order'}) received from ${buyerUser.name} (₹${result.summary?.grandTotal || 0}).`,
  };
  if (sellerIds.length > 0) {
    await Promise.all(
      sellerIds.map((sellerUserId) =>
        createAndEmitNotification(reqApp, { ...payload, userId: sellerUserId })
      )
    );
  } else {
    await createAndEmitNotification(reqApp, {
      ...payload,
      targetRole: 'shopkeeper',
    });
  }
}

// Orders & Atomic Stock Deduction (Cash on Delivery)
router.post('/orders', requireAuth, async (req, res) => {
  try {
    const { items = [], address, promoCode = '' } = req.body || {};
    const pricing = await prepareCheckoutPricing(items, promoCode);
    if (pricing.error) {
      return res.status(pricing.status || 400).json({ error: pricing.error });
    }
    const result = await finalizeCheckoutOrders({
      user: req.user,
      pricing,
      address,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
    });
    await notifyOrderSellers(req.app, req.user, result, 'New COD order');
    return res.status(201).json(result);
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || 'Could not place order.' });
  }
});

// Razorpay Order Creation + Signature Verification
router.post('/payments/razorpay-order', requireAuth, async (req, res) => {
  try {
    const { items = [], promoCode = '' } = req.body || {};
    const pricing = await prepareCheckoutPricing(items, promoCode);
    if (pricing.error) {
      return res.status(pricing.status || 400).json({ error: pricing.error });
    }

    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keyId || !keySecret) {
      return res.json({
        configured: false,
        message:
          'Online payment keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server yet. Please use Cash on Delivery.',
        summary: {
          subtotal: pricing.subtotal,
          discountAmount: pricing.discountAmount,
          gstAmount: pricing.gstAmount,
          grandTotal: pricing.grandTotal,
        },
      });
    }

    const amountPaise = Math.max(100, Math.round(pricing.grandTotal * 100));
    const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `agri_${Date.now()}`,
        notes: {
          buyerId: String(req.user._id),
          promoCode: pricing.promoCode || '',
        },
      }),
    });

    const rzpData = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpData.id) {
      return res.status(502).json({
        error: rzpData?.error?.description || 'Could not initialize Razorpay order.',
      });
    }

    return res.json({
      configured: true,
      keyId,
      razorpayOrderId: rzpData.id,
      amountPaise,
      currency: rzpData.currency || 'INR',
      summary: {
        subtotal: pricing.subtotal,
        discountAmount: pricing.discountAmount,
        gstAmount: pricing.gstAmount,
        grandTotal: pricing.grandTotal,
      },
    });
  } catch (err) {
    return res
      .status(500)
      .json({ error: err.message || 'Could not initialize online payment.' });
  }
});

router.post('/payments/verify', requireAuth, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      items = [],
      address,
      promoCode = '',
    } = req.body || {};

    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      return res.status(500).json({ error: 'Razorpay is not configured on the server.' });
    }
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay payment verification fields.' });
    }

    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSig !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const pricing = await prepareCheckoutPricing(items, promoCode);
    if (pricing.error) {
      return res.status(pricing.status || 400).json({ error: pricing.error });
    }

    const result = await finalizeCheckoutOrders({
      user: req.user,
      pricing,
      address,
      paymentMethod: 'razorpay',
      paymentStatus: 'paid',
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
    });

    await notifyOrderSellers(req.app, req.user, result, 'Paid Razorpay order');

    return res.status(201).json({ verified: true, ...result });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ error: err.message || 'Payment verification failed.' });
  }
});

router.patch('/orders/:orderCode', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const { status } = req.body || {};
    const doc = await Order.findOne({ orderCode: req.params.orderCode });
    if (!doc) return res.status(404).json({ error: 'Order not found.' });

    const myProducts = await Product.find({ sellerId: req.user._id }).select('_id');
    const sellerProductIds = new Set(myProducts.map((p) => String(p._id)));
    if (!isOrderOwnedBySeller(doc, req.user, sellerProductIds)) {
      return res.status(403).json({
        error: 'Only the store that received this order can update its status.',
      });
    }

    doc.status = status;
    doc.trackingStep = status === 'delivered' ? 3 : status === 'shipped' ? 2 : 1;
    if (status === 'delivered' && doc.paymentMethod === 'cod') {
      doc.paymentStatus = 'paid';
    }
    await doc.save();

    if (doc.buyerId) {
      await createAndEmitNotification(req.app, {
        userId: doc.buyerId,
        type: 'alert',
        fromId: String(req.user._id),
        fromName: req.user.name,
        fromRole: req.user.type,
        text: `Order #${doc.orderCode} (${doc.product}) is now ${status}.`,
      });
    }

    return res.json({ order: { ...doc.toObject(), id: doc.orderCode } });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update order.' });
  }
});

// Harvested Crops (Owner-only delete & inquiry response)
router.post('/crops', requireAuth, async (req, res) => {
  try {
    const { cropName, variety, quantity, price, harvestDate, location, image, description } =
      req.body || {};
    if (!cropName?.trim() || !quantity?.trim() || !price?.trim()) {
      return res.status(400).json({ error: 'Crop name, quantity, and price required.' });
    }
    const created = await CropListing.create({
      cropName: cropName.trim(),
      variety: variety?.trim() || 'Standard Grade',
      quantity: quantity.trim(),
      price: price.trim(),
      harvestDate: harvestDate || new Date().toISOString().slice(0, 10),
      location: location?.trim() || req.user.location || 'India',
      sellerName: req.user.name,
      sellerId: req.user._id,
      image: sanitizeMediaUrl(image, 'Assets/Trending Crops/Wheat.webp'),
      description: description?.trim() || '',
      inquiries: [],
    });
    return res.status(201).json({ crop: serializeDoc(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not create crop listing.' });
  }
});

router.delete('/crops/:id', requireAuth, async (req, res) => {
  try {
    const doc = await CropListing.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Crop listing not found.' });
    const isOwner =
      (doc.sellerId && String(doc.sellerId) === String(req.user._id)) ||
      doc.sellerName.trim().toLowerCase() === req.user.name.trim().toLowerCase();
    if (!isOwner) {
      return res.status(403).json({ error: 'Only the seller can delete this crop listing.' });
    }
    await doc.deleteOne();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not delete crop listing.' });
  }
});

router.post('/crops/:id/inquiries', requireAuth, async (req, res) => {
  try {
    const doc = await CropListing.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Crop listing not found.' });
    const { buyerName, buyerPhone, message } = req.body || {};
    if (!message?.trim()) {
      return res.status(400).json({ error: 'Inquiry message is required.' });
    }
    doc.inquiries.unshift({
      buyerName: buyerName?.trim() || req.user.name,
      buyerPhone: buyerPhone?.trim() || req.user.phone || '',
      message: message.trim(),
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      status: 'pending',
    });
    await doc.save();
    if (doc.sellerId) {
      await createAndEmitNotification(req.app, {
        userId: doc.sellerId,
        type: 'alert',
        fromId: String(req.user._id),
        fromName: req.user.name,
        fromRole: req.user.type,
        text: `New buyer inquiry on your ${doc.cropName} listing from ${buyerName?.trim() || req.user.name}.`,
      });
    }
    return res.status(201).json({
      inquiries: doc.inquiries.map((inq) => ({ ...inq.toObject(), id: String(inq._id) })),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not submit inquiry.' });
  }
});

router.patch('/crops/:id/inquiries/:inquiryId', requireAuth, async (req, res) => {
  try {
    const doc = await CropListing.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Crop listing not found.' });
    const isOwner =
      (doc.sellerId && String(doc.sellerId) === String(req.user._id)) ||
      doc.sellerName.trim().toLowerCase() === req.user.name.trim().toLowerCase();
    if (!isOwner) {
      return res.status(403).json({ error: 'Only the crop seller can respond to inquiries.' });
    }
    const target = doc.inquiries.id(req.params.inquiryId);
    if (!target) return res.status(404).json({ error: 'Inquiry not found.' });
    target.status = req.body?.status === 'accepted' ? 'accepted' : 'declined';
    await doc.save();
    return res.json({
      inquiries: doc.inquiries.map((inq) => ({ ...inq.toObject(), id: String(inq._id) })),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update inquiry status.' });
  }
});

function isRentalOwner(doc, user) {
  if (!doc || !user) return false;
  if (doc.ownerId && String(doc.ownerId) === String(user._id)) return true;
  if (doc.ownerId) return false;
  const ownerLower = String(doc.owner || '').trim().toLowerCase();
  return (
    ownerLower === String(user.name || '').trim().toLowerCase() ||
    Boolean(user.shopName && ownerLower === String(user.shopName).trim().toLowerCase())
  );
}

// Equipment Rentals (Owner-only edit, availability toggle, delete, & booking confirmation)
router.post('/rentals', requireAuth, async (req, res) => {
  try {
    const { name, category, price, duration, location, image, specs } = req.body || {};
    if (!name?.trim() || !price?.trim()) {
      return res.status(400).json({ error: 'Equipment name and rental rate required.' });
    }
    const created = await EquipmentRental.create({
      name: name.trim(),
      category: category || 'Other Machinery',
      price: price.trim(),
      duration: duration || 'Hourly or Daily',
      availability: 'Available',
      owner: req.user.type === 'shopkeeper' ? getStoreDisplayName(req.user) : req.user.name,
      ownerRole: req.user.type,
      ownerId: req.user._id,
      location: location?.trim() || req.user.location || 'India',
      image: sanitizeMediaUrl(image, 'Assets/Rentals/tractor-mahindra.jpg'),
      specs: specs?.trim() || '',
    });
    return res.status(201).json({ rental: serializeDoc(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not list equipment.' });
  }
});

router.patch('/rentals/:id', requireAuth, async (req, res) => {
  try {
    const doc = await EquipmentRental.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Equipment not found.' });
    if (!isRentalOwner(doc, req.user)) {
      return res.status(403).json({ error: 'Only the equipment owner can edit this listing.' });
    }
    const { name, category, price, duration, location, specs, image, availability } =
      req.body || {};
    if (name !== undefined && !String(name).trim()) {
      return res.status(400).json({ error: 'Equipment name cannot be empty.' });
    }
    if (price !== undefined && !String(price).trim()) {
      return res.status(400).json({ error: 'Rental rate cannot be empty.' });
    }
    const prevName = doc.name;
    if (name !== undefined) doc.name = String(name).trim();
    if (category !== undefined) doc.category = String(category).trim() || 'Other Machinery';
    if (price !== undefined) doc.price = String(price).trim();
    if (duration !== undefined) doc.duration = String(duration).trim() || 'Hourly or Daily';
    if (location !== undefined) doc.location = String(location).trim() || req.user.location || 'India';
    if (specs !== undefined) doc.specs = String(specs).trim();
    if (image !== undefined) {
      doc.image = sanitizeMediaUrl(image, doc.image || 'Assets/Rentals/tractor-mahindra.jpg');
    }
    if (availability === 'Available' || availability === 'Booked / Unavailable') {
      doc.availability = availability;
    }
    await doc.save();
    if (doc.name !== prevName) {
      await RentalInquiry.updateMany(
        { rentalId: String(doc._id) },
        { equipmentName: doc.name }
      );
    }
    return res.json({ rental: serializeDoc(doc) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update equipment listing.' });
  }
});

router.patch('/rentals/:id/availability', requireAuth, async (req, res) => {
  try {
    const doc = await EquipmentRental.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Equipment not found.' });
    if (!isRentalOwner(doc, req.user)) {
      return res.status(403).json({ error: 'Only the equipment owner can toggle availability.' });
    }
    doc.availability =
      doc.availability === 'Available' ? 'Booked / Unavailable' : 'Available';
    await doc.save();
    return res.json({ rental: serializeDoc(doc) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update availability.' });
  }
});

router.delete('/rentals/:id', requireAuth, async (req, res) => {
  try {
    const doc = await EquipmentRental.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Equipment not found.' });
    if (!isRentalOwner(doc, req.user)) {
      return res.status(403).json({ error: 'Only the equipment owner can delete this listing.' });
    }
    await doc.deleteOne();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not delete equipment.' });
  }
});

router.post('/rentals/:id/inquiries', requireAuth, async (req, res) => {
  try {
    const rental = await EquipmentRental.findById(req.params.id);
    if (!rental) return res.status(404).json({ error: 'Equipment not found.' });
    const created = await RentalInquiry.create({
      rentalId: String(rental._id),
      equipmentName: rental.name,
      owner: rental.owner,
      ownerId: rental.ownerId || null,
      requester: req.user.name,
      requesterId: req.user._id,
      startDate: req.body?.startDate || 'Flexible',
      durationNote: req.body?.durationNote || '1 Day',
      status: 'pending',
      createdAtLabel: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
    });
    if (rental.ownerId) {
      await createAndEmitNotification(req.app, {
        userId: rental.ownerId,
        type: 'alert',
        fromId: String(req.user._id),
        fromName: req.user.name,
        fromRole: req.user.type,
        text: `New booking request for ${rental.name} from ${req.user.name}.`,
      });
    }
    return res.status(201).json({ inquiry: serializeDoc(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not submit rental booking.' });
  }
});

router.patch('/rentals/inquiries/:inquiryId', requireAuth, async (req, res) => {
  try {
    const inquiry = await RentalInquiry.findById(req.params.inquiryId);
    if (!inquiry) return res.status(404).json({ error: 'Rental inquiry not found.' });
    if (!isRentalInquiryForOwner(inquiry, req.user)) {
      return res.status(403).json({ error: 'Only the equipment owner can confirm or decline.' });
    }
    const status = req.body?.status === 'confirmed' ? 'confirmed' : 'declined';
    inquiry.status = status;
    await inquiry.save();

    if (status === 'confirmed' && inquiry.rentalId) {
      await EquipmentRental.findByIdAndUpdate(inquiry.rentalId, {
        availability: 'Booked / Unavailable',
      });
    }
    if (inquiry.requesterId) {
      await createAndEmitNotification(req.app, {
        userId: inquiry.requesterId,
        type: 'alert',
        fromId: String(req.user._id),
        fromName: req.user.name,
        fromRole: req.user.type,
        text: `Your rental booking for ${inquiry.equipmentName} was ${status}.`,
      });
    }
    return res.json({ inquiry: serializeDoc(inquiry) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update rental inquiry.' });
  }
});

router.post('/promotions', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const { title, code, discount, validTill } = req.body || {};
    if (!title?.trim() || !code?.trim() || !discount?.trim()) {
      return res.status(400).json({ error: 'Offer title, code, and discount required.' });
    }
    const cleanCode = code.trim().toUpperCase();
    const existing = await Promotion.findOne({ code: cleanCode });
    if (existing) {
      return res.status(409).json({ error: `Promo code "${cleanCode}" already exists.` });
    }
    const created = await Promotion.create({
      title: title.trim(),
      code: cleanCode,
      discount: discount.trim(),
      validTill: validTill || '2026-12-31',
      sellerId: req.user._id,
      sellerName: getStoreDisplayName(req.user),
    });
    return res.status(201).json({ promotion: serializeDoc(created) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not create promotion.' });
  }
});

router.post('/promotions/validate', requireAuth, async (req, res) => {
  try {
    const { code = '', items = [], subtotal: rawSubtotal = 0 } = req.body || {};
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      return res.status(400).json({ error: 'Enter a promo code.' });
    }

    if (Array.isArray(items) && items.length > 0) {
      const pricing = await prepareCheckoutPricing(items, cleanCode);
      if (pricing.error) {
        return res.status(pricing.status || 400).json({ error: pricing.error });
      }
      return res.json({
        valid: true,
        promotion: serializeDoc(pricing.promoDoc),
        subtotal: pricing.subtotal,
        discountAmount: pricing.discountAmount,
        gstAmount: pricing.gstAmount,
        grandTotal: pricing.grandTotal,
      });
    }

    const promoDoc = await Promotion.findOne({ code: cleanCode });
    if (!isPromoActive(promoDoc)) {
      return res.status(400).json({ error: `Promo code "${cleanCode}" is invalid or expired.` });
    }
    const subtotal = Math.max(0, Number(rawSubtotal || 0));
    const discountAmount = parsePromoDiscount(promoDoc, subtotal);
    const taxable = Math.max(0, subtotal - discountAmount);
    const gstAmount = Math.round(taxable * 0.05);
    return res.json({
      valid: true,
      promotion: serializeDoc(promoDoc),
      subtotal,
      discountAmount,
      gstAmount,
      grandTotal: taxable + gstAmount,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not validate promo code.' });
  }
});

router.patch('/promotions/:id', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const doc = await Promotion.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Promotion not found.' });
    if (!isOwnedBySeller(doc, req.user)) {
      return res.status(403).json({ error: 'Only the store that created this offer can update it.' });
    }
    if (req.body?.status) {
      doc.status = req.body.status === 'Paused' ? 'Paused' : 'Active';
    } else {
      doc.status = doc.status === 'Active' ? 'Paused' : 'Active';
    }
    await doc.save();
    return res.json({ promotion: serializeDoc(doc) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not update promotion.' });
  }
});

router.delete('/promotions/:id', requireAuth, requireRole('shopkeeper'), async (req, res) => {
  try {
    const doc = await Promotion.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Promotion not found.' });
    if (!isOwnedBySeller(doc, req.user)) {
      return res.status(403).json({ error: 'Only the store that created this offer can delete it.' });
    }
    await doc.deleteOne();
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not delete promotion.' });
  }
});

export default router;
