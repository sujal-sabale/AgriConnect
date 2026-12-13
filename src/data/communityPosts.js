import { apiClient, isBackendConfigured, TOKEN_STORAGE_KEY } from '../services/apiClient.js';

export const COMMUNITY_STORAGE_KEY = 'agriconnect_community_posts_v2';
export const COMMUNITY_SOCIAL_KEY = 'agriconnect_community_social_v2';

export function extractHashtags(text = '') {
  const matches = text.match(/#[A-Za-z0-9_]+/g) || [];
  return [...new Set(matches.map((tag) => tag.toLowerCase()))];
}

async function compressImageFile(file, maxDimension = 1280, quality = 0.82) {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !file?.type?.startsWith('image/') ||
    file.type === 'image/svg+xml'
  ) {
    return file;
  }

  // Skip small files unless we need fallback compression later.
  if (file.size <= 450_000) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
            resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export async function readMediaForPost(file) {
  if (!file) return null;

  const preparedFile = await compressImageFile(file);

  const hasToken =
    typeof window !== 'undefined' && Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
  if (isBackendConfigured && hasToken) {
    try {
      const formData = new FormData();
      formData.append('file', preparedFile);
      const { data } = await apiClient.post('/api/upload', formData, {
        timeout: 30000,
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data?.url && !String(data.url).startsWith('blob:')) {
        return data.url;
      }
    } catch {
      // Fallback to compressed base64 data URL if upload endpoint is unreachable.
    }
  }

  // Never persist temporary blob: URLs for images (they expire after reload/navigation).
  if (preparedFile.type?.startsWith('image/')) {
    const compacted =
      preparedFile.size > 900_000
        ? await compressImageFile(preparedFile, 960, 0.72)
        : preparedFile;
    if (compacted.size <= 1_800_000) {
      return readFileAsDataUrl(compacted);
    }
    return null;
  }

  if (preparedFile.size > 1_500_000) {
    return null;
  }
  return readFileAsDataUrl(preparedFile);
}

export const INITIAL_PROFILES = {
  'raj-kumar': {
    id: 'raj-kumar',
    name: 'Raj Kumar',
    initials: 'RK',
    role: 'farmer',
    verified: false,
    location: 'Nashik, Maharashtra',
    title: 'Irrigated Wheat & Onion Grower',
    experience: '11 years cultivating wheat, onion, and drip-irrigated horticulture across 14 acres.',
    expertise: ['Wheat', 'Onion', 'Drip Irrigation'],
    bio: 'Testing water-saving micro-irrigation schedules and sharing field trial yields with nearby growers.',
  },
  'sunita-mehta': {
    id: 'sunita-mehta',
    name: 'Sunita Mehta',
    initials: 'SM',
    role: 'farmer',
    verified: false,
    location: 'Ludhiana, Punjab',
    title: 'Vegetable & Protected Cultivation Grower',
    experience: '7 years managing tomato, capsicum, and paddy rotations using low-residue pest control.',
    expertise: ['Tomato', 'Vegetables', 'Organic IPM'],
    bio: 'Focused on raised-bed vegetable cultivation and moisture conservation during humid weather.',
  },
  'amit-singh': {
    id: 'amit-singh',
    name: 'Amit Singh',
    initials: 'AS',
    role: 'farmer',
    verified: false,
    location: 'Meerut, Uttar Pradesh',
    title: 'Sugarcane & Grain Producer',
    experience: '15 years in sugarcane ratoon management, composting, and wheat intercropping.',
    expertise: ['Sugarcane', 'Wheat', 'Composting'],
    bio: 'Tracking regional mandi prices and practical compost schedules for higher cane recovery.',
  },
  'dr-anil-sharma': {
    id: 'dr-anil-sharma',
    name: 'Dr. Anil Sharma',
    initials: 'AS',
    role: 'expert',
    verified: true,
    location: 'Pune, Maharashtra',
    title: 'Senior Agronomist & Plant Pathologist',
    experience: '18 years advising KVK and smallholder farmers on fungal disease diagnostics and soil health.',
    expertise: ['Plant Pathology', 'Soil Nutrition', 'Organic Sprays'],
    bio: 'Publishes practical pest diagnostic guides and irrigation spacing notes for seasonal crops.',
  },
  'green-agriculture-store': {
    id: 'green-agriculture-store',
    name: 'Green Agriculture Store',
    initials: 'GS',
    role: 'shopkeeper',
    verified: true,
    location: 'Pune, Maharashtra',
    title: 'Certified Organic Inputs & Bio-Fertilizer Dealer',
    experience: '12 years supplying FCO-certified organic NPK, micronutrients, and soil amendments.',
    expertise: ['Organic NPK', 'Micronutrients', 'Soil Health'],
    bio: 'Authorized agro-dealer serving 800+ growers with soil-test-backed input recommendations.',
  },
  'premium-seeds-co': {
    id: 'premium-seeds-co',
    name: 'Premium Seeds Co.',
    initials: 'PS',
    role: 'shopkeeper',
    verified: true,
    location: 'Amritsar, Punjab',
    title: 'Foundation & Hybrid Seed Supplier',
    experience: '16 years producing germination-tested wheat and vegetable seed varieties.',
    expertise: ['Wheat Seeds', 'Hybrid Varieties', 'Seed Treatment'],
    bio: 'Supplies certified rust-resistant seed lots along with sowing depth and row-spacing guidance.',
  },
  'bioprotect-solutions': {
    id: 'bioprotect-solutions',
    name: 'BioProtect Solutions',
    initials: 'BP',
    role: 'shopkeeper',
    verified: true,
    location: 'Anand, Gujarat',
    title: 'Botanical & Bio-Pesticide Formulator',
    experience: '9 years manufacturing cold-pressed neem extracts and pheromone pest traps.',
    expertise: ['Neem Extract', 'Bio-Pesticides', 'Pheromone Traps'],
    bio: 'Providing botanical crop protection tools gentle on pollinators and beneficial soil biology.',
  },
};

export const INITIAL_GROUPS = [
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

export const INITIAL_COMMUNITY_POSTS = [
  {
    id: 1,
    authorId: 'raj-kumar',
    authorRole: 'farmer',
    isSeller: false,
    verified: false,
    initials: 'RK',
    author: 'Raj Kumar',
    meta: '2 hours ago • Nashik, Maharashtra',
    groupId: 'drip-irrigation',
    description:
      'Just implemented drip irrigation in my wheat field. Water efficiency has improved by roughly 40% compared to flood irrigation. Would love to hear how other growers here are managing lateral spacing. #DripIrrigation #Wheat #Maharashtra',
    hashtags: ['#dripirrigation', '#wheat', '#maharashtra'],
    likes: 24,
    likedBy: [],
    reposts: 4,
    comments: 8,
    commentList: [],
  },
  {
    id: 104,
    authorId: 'dr-anil-sharma',
    authorRole: 'expert',
    isSeller: false,
    verified: true,
    initials: 'AS',
    author: 'Dr. Anil Sharma',
    meta: '2 hours ago • Verified Agronomist',
    groupId: 'drip-irrigation',
    prefix: 'Field Advisory Poll',
    description:
      'Preparing our winter irrigation field manual for smallholders. Which irrigation setup gave your farm the most reliable yield improvement this season? #Irrigation #AgriTech #RabiSeason',
    hashtags: ['#irrigation', '#agritech', '#rabiseason'],
    document: {
      name: 'Rabi-Micro-Irrigation-Spacing-Guide.pdf',
      sizeLabel: '420 KB PDF',
      url: null,
    },
    poll: {
      question: 'Which irrigation method improved your crop yield most this season?',
      options: [
        { id: 'opt-drip', text: 'Inline Drip Irrigation', votes: 38 },
        { id: 'opt-sprinkler', text: 'Portable Sprinkler', votes: 19 },
        { id: 'opt-furrow', text: 'Raised-Bed Furrow', votes: 11 },
      ],
      votedBy: {},
    },
    likes: 61,
    likedBy: [],
    reposts: 14,
    comments: 9,
    commentList: [],
  },
  {
    id: 101,
    authorId: 'green-agriculture-store',
    authorRole: 'shopkeeper',
    isSeller: true,
    verified: true,
    initials: 'GS',
    author: 'Green Agriculture Store',
    meta: '3 hours ago • Verified Seller',
    groupId: 'organic-bio',
    prefix: 'Special Offer',
    description:
      'Get 15% off on all organic fertilizers this week ahead of winter crop preparation. Available while current stock lasts. #OrganicFarming #Fertilizers #SoilHealth',
    hashtags: ['#organicfarming', '#fertilizers', '#soilhealth'],
    offer: { code: 'ORGANIC15', validTill: '25 September 2025' },
    likes: 89,
    likedBy: [],
    reposts: 11,
    comments: 23,
    commentList: [],
  },
  {
    id: 2,
    authorId: 'sunita-mehta',
    authorRole: 'farmer',
    isSeller: false,
    verified: false,
    initials: 'SM',
    author: 'Sunita Mehta',
    meta: '4 hours ago • Ludhiana, Punjab',
    groupId: 'pest-clinic',
    prefix: 'Question for experts',
    description:
      'My tomato plants are showing yellow lower leaves despite regular watering and fertilization. The weather has been humid lately. Could this be a fungal infection, and which organic treatment works best? #Tomato #PestControl #OrganicIPM',
    hashtags: ['#tomato', '#pestcontrol', '#organicipm'],
    expertReply: {
      author: 'Expert Response from Dr. Anil Sharma',
      text: 'This looks like early blight. Apply neem oil spray in the evening, improve spacing for air circulation, and remove affected leaves right away.',
    },
    likes: 45,
    likedBy: [],
    reposts: 6,
    comments: 12,
    commentList: [],
  },
  {
    id: 102,
    authorId: 'premium-seeds-co',
    authorRole: 'shopkeeper',
    isSeller: true,
    verified: true,
    initials: 'PS',
    author: 'Premium Seeds Co.',
    meta: '5 hours ago • Verified Seller',
    groupId: 'maharashtra-wheat',
    prefix: 'Farming Tip',
    description:
      'For optimal wheat yield, maintain 22-25cm row spacing and a seed depth of 3-5cm. Our hybrid wheat variety responds well to early moisture conservation. #Wheat #HybridSeeds #SowingTips',
    hashtags: ['#wheat', '#hybridseeds', '#sowingtips'],
    likes: 156,
    likedBy: [],
    reposts: 27,
    comments: 45,
    commentList: [],
  },
  {
    id: 3,
    authorId: 'amit-singh',
    authorRole: 'farmer',
    isSeller: false,
    verified: false,
    initials: 'AS',
    author: 'Amit Singh',
    meta: '6 hours ago • Meerut, Uttar Pradesh',
    groupId: 'maharashtra-wheat',
    description:
      'Harvested 50 quintals of sugarcane per acre this season. Keeping proper row spacing, applying composted organic manure early, and timely pest monitoring made the biggest difference. Current mandi rate is ₹350/quintal. #Sugarcane #MandiPrices #Composting',
    hashtags: ['#sugarcane', '#mandiprices', '#composting'],
    likes: 67,
    likedBy: [],
    reposts: 9,
    comments: 15,
    commentList: [],
  },
  {
    id: 103,
    authorId: 'bioprotect-solutions',
    authorRole: 'shopkeeper',
    isSeller: true,
    verified: true,
    initials: 'BP',
    author: 'BioProtect Solutions',
    meta: '8 hours ago • Verified Seller',
    groupId: 'organic-bio',
    prefix: 'New Product Launch',
    description:
      'Introducing our concentrated neem bio-pesticide formulation, effective against common sucking pests while remaining gentle on crops and soil biology. #BioPesticide #NeemOil #OrganicFarming',
    hashtags: ['#biopesticide', '#neemoil', '#organicfarming'],
    likes: 72,
    likedBy: [],
    reposts: 8,
    comments: 18,
    commentList: [],
  },
];

export const INITIAL_MESSAGES = {};

export const INITIAL_NOTIFICATIONS = [];
