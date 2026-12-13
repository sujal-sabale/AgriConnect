import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import {
  CropListing,
  EquipmentRental,
  Order,
  Product,
  Promotion,
} from '../models/MarketplaceModels.js';
import { Group, Post } from '../models/CommunityModels.js';
import { MARKETPLACE_PRODUCTS } from '../../../src/data/marketplace.js';

const SEED_GROUPS = [
  {
    id: 'drip-irrigation',
    name: 'Drip Irrigation & Water Tech',
    category: 'Equipment & Water',
    description: 'Lateral spacing, emitter flow rates, fertigation schedules, and water-saving setups.',
    memberCount: 96,
  },
  {
    id: 'maharashtra-wheat',
    name: 'Maharashtra & North Crop Hub',
    category: 'Regional Discussion',
    description: 'Regional mandi rates, sowing windows, and weather updates for wheat, onion, and cane.',
    memberCount: 142,
  },
  {
    id: 'organic-bio',
    name: 'Organic & Bio Farming',
    category: 'Crop Practice',
    description: 'Composting, neem formulations, bio-fertilizers, and soil organic carbon building.',
    memberCount: 218,
  },
  {
    id: 'pest-clinic',
    name: 'Crop Protection & Expert Clinic',
    category: 'Plant Health',
    description: 'Ask verified agronomists about leaf symptoms, soil deficiency, and safe spray timing.',
    memberCount: 184,
  },
];
import {
  INITIAL_CROP_LISTINGS,
  INITIAL_EQUIPMENT_RENTALS,
  INITIAL_SHOPKEEPER_PROMOTIONS,
} from '../../../src/data/agriToolsData.js';

export async function seedInitialData() {
  const groupCount = await Group.countDocuments();
  if (groupCount === 0) {
    await Group.insertMany(
      SEED_GROUPS.map((g) => ({
        slug: g.id,
        name: g.name,
        category: g.category,
        description: g.description,
        memberCount: g.memberCount || 1,
      }))
    );
  }

  // Only seed demo accounts, sample orders, and sample posts when explicitly enabled.
  if (process.env.ENABLE_DEMO_SEED !== 'true') {
    return;
  }

  const userCount = await User.countDocuments();
  let defaultFarmer = null;
  let defaultShopkeeper = null;

  if (userCount === 0) {
    const [farmerHash, shopHash] = await Promise.all([
      bcrypt.hash('farmer123', 10),
      bcrypt.hash('shop123', 10),
    ]);

    [defaultFarmer, defaultShopkeeper] = await User.insertMany([
      {
        name: 'Raj Kumar',
        email: 'farmer@agriconnect.in',
        passwordHash: farmerHash,
        type: 'farmer',
        location: 'Nashik, Maharashtra',
        phone: '+91 98230 41210',
        bio: 'Irrigated onion, wheat, and tomato grower sharing field notes across Nashik district.',
        expertise: ['Wheat', 'Onions', 'Drip Irrigation'],
      },
      {
        name: 'Patil Agro Store',
        email: 'shopkeeper@agriconnect.in',
        passwordHash: shopHash,
        type: 'shopkeeper',
        location: 'Pune, Maharashtra',
        phone: '+91 98500 55108',
        shopName: 'Patil Agro Store',
        shopAddress: 'Market Yard, Pune, Maharashtra',
        shopCategory: 'Seeds, Fertilizers & Machinery Rental',
        bio: 'Authorized agro-input dealer and custom hiring center supplying seeds, organic fertilizers, and tractors.',
        expertise: ['Organic NPK', 'Hybrid Seeds', 'Machinery Rental'],
      },
    ]);
  }

  const productCount = await Product.countDocuments();
  if (productCount === 0) {
    const stockSeedMap = {
      'organic npk fertilizer': { stockQty: 85, unit: 'bag' },
      'hybrid wheat seeds': { stockQty: 120, unit: 'pack' },
      'neem-based pesticide': { stockQty: 15, unit: 'liter' },
      'drip irrigation kit (1 acre)': { stockQty: 18, unit: 'kit' },
    };

    const seededProducts = MARKETPLACE_PRODUCTS.map((p) => {
      const match = stockSeedMap[p.name.toLowerCase()];
      const stockQty = match ? match.stockQty : 45;
      const stockStatus =
        stockQty <= 0 ? 'out-of-stock' : stockQty <= 10 ? 'low-stock' : 'in-stock';
      return {
        name: p.name,
        category: p.category,
        price: p.price,
        unit: match?.unit || 'unit',
        priceLabel: p.priceLabel,
        stockQty,
        stockStatus,
        seller: p.seller,
        sellerId: defaultShopkeeper?._id || null,
        location: p.location,
        image: p.image,
        description: p.description,
        isShopInventory: true,
      };
    });
    await Product.insertMany(seededProducts);
  }

  const orderCount = await Order.countDocuments();
  if (orderCount === 0) {
    await Order.insertMany([
      {
        orderCode: 'ORD-001',
        buyerId: defaultFarmer?._id || null,
        sellerId: defaultShopkeeper?._id || null,
        sellerName: 'Patil Agro Store',
        customer: 'Raj Kumar',
        product: 'Organic NPK Fertilizer',
        quantity: '2 Unit(s)',
        qtyCount: 2,
        amount: 900,
        status: 'pending',
        date: '2026-12-08',
        dateLabel: '08 Dec, 10:30 AM',
        address: 'Nashik, Maharashtra',
        trackingStep: 1,
      },
      {
        orderCode: 'ORD-002',
        buyerId: defaultFarmer?._id || null,
        sellerId: defaultShopkeeper?._id || null,
        sellerName: 'Patil Agro Store',
        customer: 'Sunita Mehta',
        product: 'Hybrid Wheat Seeds',
        quantity: '5 Unit(s)',
        qtyCount: 5,
        amount: 1400,
        status: 'shipped',
        date: '2026-12-07',
        dateLabel: '07 Dec, 02:15 PM',
        address: 'Ludhiana, Punjab',
        trackingStep: 2,
      },
      {
        orderCode: 'ORD-003',
        buyerId: defaultFarmer?._id || null,
        sellerId: defaultShopkeeper?._id || null,
        sellerName: 'Patil Agro Store',
        customer: 'Amit Singh',
        product: 'Neem-based Pesticide',
        quantity: '3 Unit(s)',
        qtyCount: 3,
        amount: 960,
        status: 'delivered',
        date: '2026-12-05',
        dateLabel: '05 Dec, 05:00 PM',
        address: 'Meerut, Uttar Pradesh',
        trackingStep: 3,
      },
    ]);
  }

  const cropCount = await CropListing.countDocuments();
  if (cropCount === 0) {
    await CropListing.insertMany(
      INITIAL_CROP_LISTINGS.map((c) => ({
        cropName: c.cropName,
        variety: c.variety,
        quantity: c.quantity,
        price: c.price,
        harvestDate: c.harvestDate,
        location: c.location,
        sellerName: c.sellerName,
        sellerId:
          c.sellerName === 'Raj Kumar' ? defaultFarmer?._id || null : null,
        image: c.image,
        description: c.description,
        inquiries: c.inquiries || [],
      }))
    );
  }

  const rentalCount = await EquipmentRental.countDocuments();
  if (rentalCount === 0) {
    await EquipmentRental.insertMany(
      INITIAL_EQUIPMENT_RENTALS.map((r) => ({
        name: r.name,
        category: r.category,
        price: r.price,
        duration: r.duration,
        availability: r.availability || 'Available',
        owner: r.owner,
        ownerRole: r.ownerRole || 'farmer',
        ownerId:
          r.owner === 'Raj Kumar' ? defaultFarmer?._id || null : null,
        location: r.location,
        image: r.image,
        specs: r.specs,
      }))
    );
  }

  const promoCount = await Promotion.countDocuments();
  if (promoCount === 0) {
    await Promotion.insertMany(
      INITIAL_SHOPKEEPER_PROMOTIONS.map((pr) => ({
        title: pr.title,
        code: pr.code,
        discount: pr.discount,
        validTill: pr.validTill,
        status: pr.status,
        redemptions: pr.redemptions || 0,
        sellerId: defaultShopkeeper?._id || null,
        sellerName: 'Patil Agro Store',
      }))
    );
  }

  const postCount = await Post.countDocuments();
  if (postCount === 0) {
    await Post.insertMany([
      {
        author: 'Raj Kumar',
        authorId: String(defaultFarmer?._id || 'raj-kumar'),
        userId: defaultFarmer?._id || null,
        authorRole: 'farmer',
        isSeller: false,
        initials: 'RK',
        location: 'Nashik, Maharashtra',
        meta: 'Recently • Nashik, Maharashtra',
        groupId: 'drip-irrigation',
        category: 'Tips & Advice',
        prefix: 'Drip Irrigation Field Note',
        title: 'Drip schedule that cut winter wheat water use by 30%',
        description:
          'Switched our 4-acre Lokwan wheat plot to 45-minute drip pulses at crown root initiation and tillering. Moisture stayed uniform with zero lodging. #DripIrrigation #Wheat #Maharashtra',
        hashtags: ['#dripirrigation', '#wheat', '#maharashtra'],
        likes: 12,
        likedBy: [],
        createdAtLabel: 'Recently',
      },
      {
        author: 'Patil Agro Store',
        authorId: String(defaultShopkeeper?._id || 'green-agriculture-store'),
        userId: defaultShopkeeper?._id || null,
        authorRole: 'shopkeeper',
        isSeller: true,
        verified: true,
        initials: 'PA',
        location: 'Pune, Maharashtra',
        meta: 'Recently • Pune, Maharashtra',
        groupId: 'organic-bio',
        category: 'Product Updates',
        prefix: 'Store Update',
        title: 'Fresh Rabi hybrid wheat seeds & organic NPK stock arrived',
        description:
          'Tested 92% germination Rust-resistant wheat seed bags and vermicompost are ready in store. Message directly for bulk village delivery. #WheatSeeds #OrganicNPK #Pune',
        hashtags: ['#wheatseeds', '#organicnpk', '#pune'],
        likes: 18,
        likedBy: [],
        createdAtLabel: 'Recently',
      },
    ]);
  }
}
