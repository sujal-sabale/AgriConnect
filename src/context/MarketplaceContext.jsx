import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { MARKETPLACE_PRODUCTS } from '../data/marketplace';
import {
  INITIAL_CROP_LISTINGS,
  INITIAL_EQUIPMENT_RENTALS,
  INITIAL_SHOPKEEPER_CUSTOMERS,
  INITIAL_SHOPKEEPER_PROMOTIONS,
  INITIAL_SHOPKEEPER_REVIEWS,
} from '../data/agriToolsData';
import {
  TOKEN_STORAGE_KEY,
  apiClient,
  isBackendConfigured,
} from '../services/apiClient';
import { useAuth } from './AuthContext';

function hasAuthToken() {
  try {
    return Boolean(isBackendConfigured && localStorage.getItem(TOKEN_STORAGE_KEY));
  } catch {
    return false;
  }
}

const STORAGE_KEY = 'agriconnect_marketplace_v2';
const MarketplaceContext = createContext(null);

const INITIAL_SHOPKEEPER_PRODUCTS = [
  {
    id: 'product1',
    name: 'Organic NPK Fertilizer',
    category: 'fertilizers',
    price: 450,
    unit: 'bag',
    stockQty: 85,
    stockStatus: 'in-stock',
    expiryDate: '2026-08-15',
    image: 'Assets/Marketplace/organik npk.jpg',
    description: 'High-quality organic fertilizer suitable for all crops. Improves soil health and crop yield.',
  },
  {
    id: 'product2',
    name: 'Hybrid Wheat Seeds',
    category: 'seeds',
    price: 280,
    unit: 'pack',
    stockQty: 120,
    stockStatus: 'in-stock',
    expiryDate: '2026-02-28',
    image: 'Assets/Marketplace/wheat-6.png',
    description: 'High-yielding wheat variety with rust resistance. Ideal for timely rabi sowing.',
  },
  {
    id: 'product3',
    name: 'Neem-based Pesticide',
    category: 'pesticides',
    price: 320,
    unit: 'liter',
    stockQty: 15,
    stockStatus: 'low-stock',
    expiryDate: '2025-11-10',
    image: 'Assets/Marketplace/Astha-Neem-pesticide.webp',
    description: 'Botanical crop protection formulation from cold-pressed neem extract.',
  },
  {
    id: 'product4',
    name: 'Drip Irrigation Kit',
    category: 'irrigation',
    price: 2500,
    unit: 'kit',
    stockQty: 18,
    stockStatus: 'low-stock',
    expiryDate: '',
    image: 'Assets/Marketplace/Drip Irigation Kit.webp',
    description: 'Complete inline drip system for 1 acre to reduce irrigation water loss.',
  },
];

const INITIAL_ORDERS = [
  {
    id: 'ORD-001',
    customer: 'Raj Kumar',
    product: 'Organic NPK Fertilizer',
    quantity: '2 Bags',
    amount: 900,
    status: 'pending',
    date: '2025-09-18',
    dateLabel: 'Today, 10:30 AM',
    trackingStep: 1,
  },
  {
    id: 'ORD-002',
    customer: 'Sunita Mehta',
    product: 'Hybrid Wheat Seeds',
    quantity: '5 Packs',
    amount: 1400,
    status: 'shipped',
    date: '2025-09-17',
    dateLabel: 'Yesterday',
    trackingStep: 2,
  },
  {
    id: 'ORD-003',
    customer: 'Amit Singh',
    product: 'Neem-based Pesticide',
    quantity: '3 Liters',
    amount: 960,
    status: 'delivered',
    date: '2025-09-14',
    dateLabel: '3 days ago',
    trackingStep: 3,
  },
];

function getStockStatusFromQty(qty) {
  if (qty <= 0) return 'out-of-stock';
  if (qty <= 10) return 'low-stock';
  return 'in-stock';
}

function parsePromoDiscountLocal(promo, subtotal) {
  if (!promo || subtotal <= 0) return 0;
  const raw = String(promo.discount || '').trim();
  const numMatch = raw.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return 0;
  const val = Number(numMatch[1]);
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (raw.includes('%')) {
    return Math.min(subtotal, Math.round((subtotal * val) / 100));
  }
  return Math.min(subtotal, Math.round(val));
}

function matchesShopkeeperOwnership(item, user) {
  if (!item || !user || user.type !== 'shopkeeper') return true;
  if (item.sellerId) {
    return String(item.sellerId) === String(user.id);
  }
  const sellerStr = String(item.seller || item.sellerName || '').trim().toLowerCase();
  const userName = String(user.name || '').trim().toLowerCase();
  const shopName = String(user.shopName || '').trim().toLowerCase();
  return Boolean(
    (sellerStr && (sellerStr === userName || (shopName && sellerStr === shopName))) ||
    user.email === 'shopkeeper@agriconnect.in'
  );
}

function buildSyncedCatalog(shopProducts = [], deletedIds = []) {
  const deletedSet = new Set(deletedIds || []);
  const shopNames = new Set(
    shopProducts
      .map((sp) => String(sp.name || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const shopItems = shopProducts
    .filter((sp) => !deletedSet.has(sp.id) && !deletedSet.has(`shop-${sp.id}`))
    .map((sp) => {
      const qty = Number(sp.stockQty ?? 0);
      return {
        id: `shop-${sp.id}`,
        shopProductId: sp.id,
        name: sp.name,
        category: String(sp.category || 'others').toLowerCase(),
        price: Number(sp.price || 0),
        priceLabel: `₹${Number(sp.price || 0).toLocaleString('en-IN')}/${sp.unit || 'unit'}`,
        seller: sp.seller || 'AgriConnect Agro Store',
        sellerId: sp.sellerId || null,
        location: String(sp.location || 'maharashtra').toLowerCase(),
        image: sp.image,
        description:
          sp.description ||
          `Quality ${sp.category || 'agricultural'} supply directly from store stock.`,
        stockQty: qty,
        stockStatus: sp.stockStatus || getStockStatusFromQty(qty),
      };
    });

  const fallbackBase = MARKETPLACE_PRODUCTS.filter((base) => {
    const key = String(base.name || '').trim().toLowerCase();
    return key && !shopNames.has(key) && !deletedSet.has(base.id);
  }).map((base) => ({ stockQty: 50, stockStatus: 'in-stock', ...base }));

  return [...shopItems, ...fallbackBase];
}

function createDefaultState() {
  return {
    catalogProducts: buildSyncedCatalog(
      isBackendConfigured ? [] : INITIAL_SHOPKEEPER_PRODUCTS,
      []
    ),
    deletedCatalogIds: [],
    shopProducts: isBackendConfigured ? [] : INITIAL_SHOPKEEPER_PRODUCTS,
    orders: isBackendConfigured ? [] : INITIAL_ORDERS,
    cart: [],
    cartOwnerId: null,
    wishlist: [],
    cropListings: INITIAL_CROP_LISTINGS,
    deletedCropIds: [],
    rentals: INITIAL_EQUIPMENT_RENTALS,
    deletedRentalIds: [],
    rentalInquiries: [],
    customers: isBackendConfigured ? [] : INITIAL_SHOPKEEPER_CUSTOMERS,
    promotions: isBackendConfigured ? [] : INITIAL_SHOPKEEPER_PROMOTIONS,
    reviews: isBackendConfigured ? [] : INITIAL_SHOPKEEPER_REVIEWS,
    savedSchemes: ['pm-kisan'],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const deletedCat = parsed?.deletedCatalogIds || [];
    const deletedCrops = new Set(parsed?.deletedCropIds || []);
    const deletedRent = new Set(parsed?.deletedRentalIds || []);
    const storedShopProducts = Array.isArray(parsed?.shopProducts)
      ? parsed.shopProducts
      : INITIAL_SHOPKEEPER_PRODUCTS;

    const savedCropMap = new Map(
      (Array.isArray(parsed?.cropListings) ? parsed.cropListings : []).map((c) => [c.id, c])
    );
    const seedCropIds = new Set(INITIAL_CROP_LISTINGS.map((c) => c.id));
    const customCrops = Array.isArray(parsed?.cropListings)
      ? parsed.cropListings.filter((c) => !seedCropIds.has(c.id))
      : [];
    const mergedSeedCrops = INITIAL_CROP_LISTINGS.map((seed) => {
      const saved = savedCropMap.get(seed.id);
      return saved?.inquiries ? { ...seed, inquiries: saved.inquiries } : seed;
    });

    const savedRentMap = new Map(
      (Array.isArray(parsed?.rentals) ? parsed.rentals : []).map((r) => [r.id, r])
    );
    const seedIds = new Set(INITIAL_EQUIPMENT_RENTALS.map((r) => r.id));
    const customRentals = Array.isArray(parsed?.rentals)
      ? parsed.rentals.filter((r) => !seedIds.has(r.id))
      : [];
    const mergedSeedRentals = INITIAL_EQUIPMENT_RENTALS.map((seed) => {
      const saved = savedRentMap.get(seed.id);
      return saved?.availability ? { ...seed, availability: saved.availability } : seed;
    });

    return {
      ...createDefaultState(),
      ...parsed,
      ...(isBackendConfigured
        ? {
          orders: [],
          rentalInquiries: [],
          promotions: [],
          customers: [],
          reviews: [],
        }
        : {}),
      shopProducts: storedShopProducts,
      catalogProducts: buildSyncedCatalog(storedShopProducts, deletedCat),
      cropListings: [...customCrops, ...mergedSeedCrops].filter(
        (c) => !deletedCrops.has(c.id)
      ),
      rentals: [...customRentals, ...mergedSeedRentals].filter(
        (r) => !deletedRent.has(r.id)
      ),
    };
  } catch {
    return createDefaultState();
  }
}

export function MarketplaceProvider({ children }) {
  const { currentUser, updateSessionUser } = useAuth();
  const [state, setState] = useState(loadState);
  const stateRef = useRef(state);
  const wishlistRef = useRef(state.wishlist);
  useEffect(() => {
    stateRef.current = state;
    wishlistRef.current = state.wishlist;
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues.
    }
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const activeUserId = currentUser?.id || null;
      const dbWishlist = Array.isArray(currentUser?.wishlist) ? currentUser.wishlist : null;
      const dbSchemes = Array.isArray(currentUser?.savedSchemes)
        ? currentUser.savedSchemes
        : null;
      setState((prev) => {
        const shouldResetCart = prev.cartOwnerId !== activeUserId;
        if (!activeUserId && !shouldResetCart) return prev;
        return {
          ...prev,
          ...(shouldResetCart ? { cart: [], cartOwnerId: activeUserId } : {}),
          ...(activeUserId && dbWishlist ? { wishlist: dbWishlist } : {}),
          ...(activeUserId && dbSchemes && dbSchemes.length > 0
            ? { savedSchemes: dbSchemes }
            : {}),
          ...(!activeUserId ? { wishlist: [], savedSchemes: ['pm-kisan'] } : {}),
        };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.wishlist, currentUser?.savedSchemes]);

  useEffect(() => {
    if (!isBackendConfigured) return;
    let cancelled = false;
    apiClient
      .get('/api/marketplace/bootstrap')
      .then((res) => {
        if (cancelled || !res?.data) return;
        const {
          products,
          orders,
          cropListings,
          rentals,
          rentalInquiries,
          promotions,
        } = res.data;

        setState((prev) => {
          const nextShopProducts = Array.isArray(products) ? products : prev.shopProducts;
          return {
            ...prev,
            shopProducts: nextShopProducts,
            catalogProducts: buildSyncedCatalog(
              nextShopProducts,
              prev.deletedCatalogIds
            ),
            orders: Array.isArray(orders) ? orders : [],
            cropListings:
              Array.isArray(cropListings) && cropListings.length > 0
                ? cropListings
                : prev.cropListings,
            rentals:
              Array.isArray(rentals) && rentals.length > 0 ? rentals : prev.rentals,
            rentalInquiries: Array.isArray(rentalInquiries) ? rentalInquiries : [],
            promotions: Array.isArray(promotions) ? promotions : [],
            customers: [],
            reviews: [],
          };
        });
      })
      .catch(() => {
        // Keep localStorage cache if API server is offline.
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.type]);

  const setShopProducts = (updater) => {
    const prevShopProducts = stateRef.current.shopProducts;
    const nextShopProducts =
      typeof updater === 'function' ? updater(prevShopProducts) : updater;

    setState((prev) => ({
      ...prev,
      shopProducts: nextShopProducts,
      catalogProducts: buildSyncedCatalog(nextShopProducts, prev.deletedCatalogIds),
    }));

    if (!hasAuthToken()) return;

    const prevMap = new Map(prevShopProducts.map((p) => [p.id, p]));
    const nextMap = new Map(nextShopProducts.map((p) => [p.id, p]));

    nextShopProducts.forEach((nextItem) => {
      const oldItem = prevMap.get(nextItem.id);
      if (!oldItem) {
        apiClient
          .post('/api/marketplace/products', nextItem)
          .then((res) => {
            const saved = res?.data?.product;
            if (!saved) return;
            setState((curr) => {
              const withoutDup = curr.shopProducts.filter((p) => p.id !== saved.id);
              const mapped = withoutDup.map((p) =>
                p.id === nextItem.id ? saved : p
              );
              return {
                ...curr,
                shopProducts: mapped,
                catalogProducts: buildSyncedCatalog(mapped, curr.deletedCatalogIds),
              };
            });
          })
          .catch(() => {});
      } else if (JSON.stringify(oldItem) !== JSON.stringify(nextItem)) {
        if (/^[a-f\d]{24}$/i.test(String(nextItem.id))) {
          apiClient
            .patch(`/api/marketplace/products/${nextItem.id}`, nextItem)
            .catch(() => {});
        }
      }
    });

    prevShopProducts.forEach((oldItem) => {
      if (!nextMap.has(oldItem.id) && /^[a-f\d]{24}$/i.test(String(oldItem.id))) {
        apiClient.delete(`/api/marketplace/products/${oldItem.id}`).catch(() => {});
      }
    });
  };

  const setOrders = (updater) => {
    const prevOrders = stateRef.current.orders;
    const nextOrders = typeof updater === 'function' ? updater(prevOrders) : updater;

    setState((prev) => ({
      ...prev,
      orders: nextOrders,
    }));

    if (hasAuthToken()) {
      const prevMap = new Map(prevOrders.map((o) => [o.id, o]));
      nextOrders.forEach((o) => {
        const old = prevMap.get(o.id);
        if (old && old.status !== o.status) {
          apiClient
            .patch(`/api/marketplace/orders/${encodeURIComponent(o.id)}`, {
              status: o.status,
            })
            .then((res) => {
              const updated = res?.data?.order;
              if (!updated) return;
              setState((curr) => ({
                ...curr,
                orders: curr.orders.map((ord) =>
                  ord.id === o.id ? { ...ord, ...updated } : ord
                ),
              }));
            })
            .catch(() => {});
        }
      });
    }
  };

  const toggleWishlist = (productId) => {
    const curWishlist = Array.isArray(wishlistRef.current) ? wishlistRef.current : [];
    const altId = String(productId).startsWith('shop-')
      ? String(productId).slice(5)
      : `shop-${productId}`;
    const exists = curWishlist.includes(productId) || curWishlist.includes(altId);
    const nextWishlist = exists
      ? curWishlist.filter((id) => id !== productId && id !== altId)
      : [...curWishlist, productId];
    wishlistRef.current = nextWishlist;
    setState((prev) => ({
      ...prev,
      wishlist: nextWishlist,
    }));
    if (currentUser?.id || hasAuthToken()) {
      updateSessionUser({ wishlist: nextWishlist });
    }
  };

  const addToCart = (product) => {
    setState((prev) => {
      const existing = prev.cart.find((item) => item.id === product.id);
      const nextCart = existing
        ? prev.cart.map((item) =>
          item.id === product.id
            ? { ...item, qty: item.qty + 1, selected: item.selected !== false }
            : item
        )
        : [...prev.cart, { ...product, qty: 1, selected: true }];
      return { ...prev, cart: nextCart };
    });
  };

  const updateCartQty = (id, delta) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0),
    }));
  };

  const removeFromCart = (id) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((item) => item.id !== id),
    }));
  };

  const toggleCartItemSelected = (id) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((item) =>
        item.id === id ? { ...item, selected: !(item.selected !== false) } : item
      ),
    }));
  };

  const setAllCartSelected = (selected) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((item) => ({ ...item, selected: Boolean(selected) })),
    }));
  };

  const applyCheckoutResult = (
    createdOrders = [],
    freshProducts = null,
    appliedCode = '',
    purchasedItemIds = null
  ) => {
    setState((prev) => {
      const nextShopProducts =
        Array.isArray(freshProducts) && freshProducts.length > 0
          ? freshProducts
          : prev.shopProducts.map((sp) => {
            const matched = createdOrders.find(
              (ord) =>
                ord.productId === sp.id ||
                String(ord.product || '').trim().toLowerCase() ===
                String(sp.name || '').trim().toLowerCase()
            );
            if (!matched) return sp;
            const bought = Number(matched.qtyCount || 1);
            const nextQty = Math.max(0, Number(sp.stockQty || 0) - bought);
            return {
              ...sp,
              stockQty: nextQty,
              stockStatus: getStockStatusFromQty(nextQty),
            };
          });

      const nextPromos = appliedCode
        ? prev.promotions.map((p) =>
          p.code === appliedCode
            ? { ...p, redemptions: Number(p.redemptions || 0) + 1 }
            : p
        )
        : prev.promotions;

      const purchasedSet = Array.isArray(purchasedItemIds)
        ? new Set(purchasedItemIds.map(String))
        : null;
      const nextCart = purchasedSet
        ? prev.cart.filter((item) => !purchasedSet.has(String(item.id)))
        : [];

      return {
        ...prev,
        orders: [...createdOrders, ...prev.orders],
        shopProducts: nextShopProducts,
        catalogProducts: buildSyncedCatalog(nextShopProducts, prev.deletedCatalogIds),
        promotions: nextPromos,
        cart: nextCart,
      };
    });
  };

  const validatePromoCode = async (code, selectedItems = null) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) {
      return { valid: false, error: 'Enter a promo code.' };
    }
    const itemsToUse = Array.isArray(selectedItems) ? selectedItems : state.cart;
    if (itemsToUse.length === 0) {
      return { valid: false, error: 'Select at least one product first.' };
    }
    const subtotal = itemsToUse.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (hasAuthToken()) {
      try {
        const { data } = await apiClient.post('/api/marketplace/promotions/validate', {
          code: cleanCode,
          items: itemsToUse,
          subtotal,
        });
        return data;
      } catch (err) {
        return {
          valid: false,
          error: err?.response?.data?.error || 'Invalid or expired promo code.',
        };
      }
    }

    const promo = state.promotions.find((p) => p.code.toUpperCase() === cleanCode);
    const today = new Date().toISOString().slice(0, 10);
    if (!promo || promo.status !== 'Active' || (promo.validTill && promo.validTill < today)) {
      return { valid: false, error: `Promo code "${cleanCode}" is invalid or expired.` };
    }
    const discountAmount = parsePromoDiscountLocal(promo, subtotal);
    const taxable = Math.max(0, subtotal - discountAmount);
    const gstAmount = Math.round(taxable * 0.05);
    return {
      valid: true,
      promotion: promo,
      subtotal,
      discountAmount,
      gstAmount,
      grandTotal: taxable + gstAmount,
    };
  };

  const placeOrder = async (buyerName, deliveryAddress, options = {}) => {
    const requestedItems = Array.isArray(options.items) ? options.items : state.cart;
    if (requestedItems.length === 0) return null;
    const cartSnapshot = [...requestedItems];
    const purchasedIds = cartSnapshot.map((item) => item.id);
    const promoCode = String(options.promoCode || '').trim().toUpperCase();

    if (hasAuthToken()) {
      const { data } = await apiClient.post('/api/marketplace/orders', {
        items: cartSnapshot,
        address: deliveryAddress,
        promoCode,
      });
      const savedOrders = data?.orders || [];
      applyCheckoutResult(savedOrders, data?.products, promoCode, purchasedIds);
      return { orders: savedOrders, summary: data?.summary };
    }

    const subtotal = cartSnapshot.reduce((sum, item) => sum + item.price * item.qty, 0);
    const promoDoc = promoCode
      ? state.promotions.find((p) => p.code.toUpperCase() === promoCode && p.status === 'Active')
      : null;
    const discountAmount = parsePromoDiscountLocal(promoDoc, subtotal);
    const taxable = Math.max(0, subtotal - discountAmount);
    const gstAmount = Math.round(taxable * 0.05);
    const grandTotal = taxable + gstAmount;

    const now = new Date();
    const dateCompact = now.toISOString().slice(0, 10).replace(/-/g, '');
    const timeLabel = now.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const sharedInvoice = `INV-${dateCompact}-${Date.now().toString().slice(-4)}`;

    const newOrders = cartSnapshot.map((item, idx) => {
      const lineSub = item.price * item.qty;
      const ratio = subtotal > 0 ? lineSub / subtotal : 1 / cartSnapshot.length;
      const itemDisc = Math.round(discountAmount * ratio);
      const itemGst = Math.round(gstAmount * ratio);
      return {
        id: `ORD-${Date.now().toString().slice(-4)}${idx}`,
        customer: buyerName || 'Farmer Buyer',
        product: item.name,
        productId: item.shopProductId || item.id,
        quantity: `${item.qty} Unit(s)`,
        qtyCount: item.qty,
        amount: lineSub,
        subtotal: lineSub,
        discountAmount: itemDisc,
        gstAmount: itemGst,
        grandTotal: Math.max(0, lineSub - itemDisc) + itemGst,
        promoCode,
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        invoiceNumber: `${sharedInvoice}${cartSnapshot.length > 1 ? `-${idx + 1}` : ''}`,
        status: 'pending',
        date: now.toISOString().slice(0, 10),
        dateLabel: `Today, ${timeLabel}`,
        address: deliveryAddress || 'Registered Village Address',
        trackingStep: 1,
      };
    });

    applyCheckoutResult(newOrders, null, promoCode, purchasedIds);
    return {
      orders: newOrders,
      summary: { subtotal, discountAmount, gstAmount, grandTotal, invoiceNumber: sharedInvoice },
    };
  };

  const startRazorpayOrder = async (promoCode = '', selectedItems = null) => {
    if (!hasAuthToken()) {
      return {
        configured: false,
        message: 'Sign in with a connected account to use Razorpay online payment.',
      };
    }
    const itemsToUse = Array.isArray(selectedItems) ? selectedItems : state.cart;
    const { data } = await apiClient.post('/api/marketplace/payments/razorpay-order', {
      items: itemsToUse,
      promoCode,
    });
    return data;
  };

  const verifyRazorpayPayment = async (
    paymentResponse,
    deliveryAddress,
    promoCode = '',
    selectedItems = null
  ) => {
    const itemsToUse = Array.isArray(selectedItems) ? selectedItems : state.cart;
    const purchasedIds = itemsToUse.map((item) => item.id);
    const { data } = await apiClient.post('/api/marketplace/payments/verify', {
      ...paymentResponse,
      items: itemsToUse,
      address: deliveryAddress,
      promoCode,
    });
    const savedOrders = data?.orders || [];
    applyCheckoutResult(savedOrders, data?.products, promoCode, purchasedIds);
    return data;
  };

  const addCropListing = (listing) => {
    const tempId = `crop-sell-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      cropListings: [
        { ...listing, id: tempId, inquiries: [] },
        ...prev.cropListings,
      ],
    }));

    if (hasAuthToken()) {
      apiClient
        .post('/api/marketplace/crops', listing)
        .then((res) => {
          const saved = res?.data?.crop;
          if (!saved) return;
          setState((prev) => ({
            ...prev,
            cropListings: prev.cropListings.map((c) => (c.id === tempId ? saved : c)),
          }));
        })
        .catch(() => { });
    }
  };

  const deleteCropListing = (id) => {
    setState((prev) => ({
      ...prev,
      cropListings: prev.cropListings.filter((item) => item.id !== id),
      deletedCropIds: [...new Set([...(prev.deletedCropIds || []), id])],
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(id))) {
      apiClient.delete(`/api/marketplace/crops/${id}`).catch(() => { });
    }
  };

  const addCropInquiry = (cropId, inquiry) => {
    const tempInqId = `inq-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      cropListings: prev.cropListings.map((item) =>
        item.id === cropId
          ? {
            ...item,
            inquiries: [
              { id: tempInqId, status: 'pending', ...inquiry },
              ...(item.inquiries || []),
            ],
          }
          : item
      ),
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(cropId))) {
      apiClient
        .post(`/api/marketplace/crops/${cropId}/inquiries`, inquiry)
        .then((res) => {
          if (!Array.isArray(res?.data?.inquiries)) return;
          setState((prev) => ({
            ...prev,
            cropListings: prev.cropListings.map((item) =>
              item.id === cropId ? { ...item, inquiries: res.data.inquiries } : item
            ),
          }));
        })
        .catch(() => { });
    }
  };

  const updateCropInquiryStatus = (cropId, inquiryId, status) => {
    setState((prev) => ({
      ...prev,
      cropListings: prev.cropListings.map((item) =>
        item.id === cropId
          ? {
            ...item,
            inquiries: (item.inquiries || []).map((inq) =>
              inq.id === inquiryId ? { ...inq, status } : inq
            ),
          }
          : item
      ),
    }));
    if (
      hasAuthToken() &&
      /^[a-f\d]{24}$/i.test(String(cropId)) &&
      /^[a-f\d]{24}$/i.test(String(inquiryId))
    ) {
      apiClient
        .patch(`/api/marketplace/crops/${cropId}/inquiries/${inquiryId}`, { status })
        .catch(() => { });
    }
  };

  const addEquipmentRental = (rental) => {
    const tempId = `rent-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      rentals: [
        { ...rental, id: tempId, availability: 'Available' },
        ...prev.rentals,
      ],
    }));
    if (hasAuthToken()) {
      apiClient
        .post('/api/marketplace/rentals', rental)
        .then((res) => {
          const saved = res?.data?.rental;
          if (!saved) return;
          setState((prev) => ({
            ...prev,
            rentals: prev.rentals.map((r) => (r.id === tempId ? saved : r)),
          }));
        })
        .catch(() => { });
    }
  };

  const updateEquipmentRental = (id, updates) => {
    setState((prev) => ({
      ...prev,
      rentals: prev.rentals.map((r) => (r.id === id ? { ...r, ...updates } : r)),
      rentalInquiries: updates?.name
        ? prev.rentalInquiries.map((inq) =>
            String(inq.rentalId) === String(id)
              ? { ...inq, equipmentName: updates.name }
              : inq
          )
        : prev.rentalInquiries,
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(id))) {
      apiClient
        .patch(`/api/marketplace/rentals/${id}`, updates)
        .then((res) => {
          const saved = res?.data?.rental;
          if (!saved) return;
          setState((prev) => ({
            ...prev,
            rentals: prev.rentals.map((r) => (r.id === id ? saved : r)),
          }));
        })
        .catch(() => { });
    }
  };

  const toggleRentalAvailability = (id) => {
    setState((prev) => ({
      ...prev,
      rentals: prev.rentals.map((r) =>
        r.id === id
          ? {
            ...r,
            availability: r.availability === 'Available' ? 'Booked / Unavailable' : 'Available',
          }
          : r
      ),
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(id))) {
      apiClient.patch(`/api/marketplace/rentals/${id}/availability`).catch(() => { });
    }
  };

  const deleteCatalogProduct = (id) => {
    setState((prev) => ({
      ...prev,
      catalogProducts: prev.catalogProducts.filter((p) => p.id !== id),
      cart: prev.cart.filter((item) => item.id !== id),
      wishlist: prev.wishlist.filter((wId) => wId !== id),
      deletedCatalogIds: [...new Set([...(prev.deletedCatalogIds || []), id])],
    }));
  };

  const deleteEquipmentRental = (id) => {
    setState((prev) => ({
      ...prev,
      rentals: prev.rentals.filter((r) => r.id !== id),
      deletedRentalIds: [...new Set([...(prev.deletedRentalIds || []), id])],
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(id))) {
      apiClient.delete(`/api/marketplace/rentals/${id}`).catch(() => { });
    }
  };

  const addEquipmentInquiry = (rentalId, inquiry) => {
    const tempId = `req-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      rentalInquiries: [
        {
          id: tempId,
          rentalId,
          status: 'pending',
          createdAt: new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
          }),
          ...inquiry,
        },
        ...prev.rentalInquiries,
      ],
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(rentalId))) {
      apiClient
        .post(`/api/marketplace/rentals/${rentalId}/inquiries`, inquiry)
        .then((res) => {
          const saved = res?.data?.inquiry;
          if (!saved) return;
          setState((prev) => ({
            ...prev,
            rentalInquiries: prev.rentalInquiries.map((r) =>
              r.id === tempId ? saved : r
            ),
          }));
        })
        .catch(() => { });
    }
  };

  const updateRentalInquiryStatus = (inquiryId, status) => {
    setState((prev) => {
      const target = prev.rentalInquiries.find((r) => r.id === inquiryId);
      const nextInquiries = prev.rentalInquiries.map((r) =>
        r.id === inquiryId ? { ...r, status } : r
      );
      const nextRentals =
        status === 'confirmed' && target?.rentalId
          ? prev.rentals.map((eq) =>
            eq.id === target.rentalId
              ? { ...eq, availability: 'Booked / Unavailable' }
              : eq
          )
          : prev.rentals;
      return {
        ...prev,
        rentalInquiries: nextInquiries,
        rentals: nextRentals,
      };
    });
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(inquiryId))) {
      apiClient
        .patch(`/api/marketplace/rentals/inquiries/${inquiryId}`, { status })
        .catch(() => { });
    }
  };

  const addPromotion = async (promo) => {
    if (hasAuthToken()) {
      const res = await apiClient.post('/api/marketplace/promotions', promo);
      const saved = res?.data?.promotion;
      if (saved) {
        setState((prev) => ({
          ...prev,
          promotions: [saved, ...prev.promotions],
        }));
      }
      return saved;
    }

    const created = { id: `promo-${Date.now()}`, status: 'Active', redemptions: 0, ...promo };
    setState((prev) => ({
      ...prev,
      promotions: [created, ...prev.promotions],
    }));
    return created;
  };

  const togglePromotionStatus = (id) => {
    setState((prev) => ({
      ...prev,
      promotions: prev.promotions.map((p) =>
        p.id === id
          ? { ...p, status: p.status === 'Active' ? 'Paused' : 'Active' }
          : p
      ),
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(id))) {
      apiClient.patch(`/api/marketplace/promotions/${id}`).catch(() => { });
    }
  };

  const deletePromotion = (id) => {
    setState((prev) => ({
      ...prev,
      promotions: prev.promotions.filter((p) => p.id !== id),
    }));
    if (hasAuthToken() && /^[a-f\d]{24}$/i.test(String(id))) {
      apiClient.delete(`/api/marketplace/promotions/${id}`).catch(() => { });
    }
  };

  const toggleSavedScheme = (schemeId) => {
    setState((prev) => {
      const exists = prev.savedSchemes.includes(schemeId);
      const nextSavedSchemes = exists
        ? prev.savedSchemes.filter((id) => id !== schemeId)
        : [...prev.savedSchemes, schemeId];
      if (currentUser?.id) {
        updateSessionUser({ savedSchemes: nextSavedSchemes });
      }
      return {
        ...prev,
        savedSchemes: nextSavedSchemes,
      };
    });
  };

  const scopedShopProducts =
    currentUser?.type === 'shopkeeper'
      ? state.shopProducts.filter((p) => matchesShopkeeperOwnership(p, currentUser))
      : state.shopProducts;

  return (
    <MarketplaceContext.Provider
      value={{
        ...state,
        allShopProducts: state.shopProducts,
        shopProducts: scopedShopProducts,
        setShopProducts,
        setOrders,
        deleteCatalogProduct,
        toggleWishlist,
        addToCart,
        updateCartQty,
        removeFromCart,
        toggleCartItemSelected,
        setAllCartSelected,
        validatePromoCode,
        placeOrder,
        placeDemoOrder: placeOrder,
        startRazorpayOrder,
        verifyRazorpayPayment,
        addCropListing,
        deleteCropListing,
        addCropInquiry,
        updateCropInquiryStatus,
        addEquipmentRental,
        updateEquipmentRental,
        toggleRentalAvailability,
        deleteEquipmentRental,
        addEquipmentInquiry,
        updateRentalInquiryStatus,
        addPromotion,
        togglePromotionStatus,
        deletePromotion,
        toggleSavedScheme,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  return useContext(MarketplaceContext);
}

