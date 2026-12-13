export const MANDI_DEMO_RECORDS = [
  {
    id: 'mp-1',
    crop: 'Wheat',
    state: 'Maharashtra',
    district: 'Nashik',
    market: 'Lasalgaon APMC',
    minPrice: 2040,
    maxPrice: 2290,
    modalPrice: 2150,
    changePct: 3.4,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 1980 },
      { label: 'Jul', modal: 2020 },
      { label: 'Aug', modal: 2080 },
      { label: 'Sep', modal: 2150 },
    ],
  },
  {
    id: 'mp-2',
    crop: 'Onion',
    state: 'Maharashtra',
    district: 'Nashik',
    market: 'Pimpalgaon Mandi',
    minPrice: 880,
    maxPrice: 1240,
    modalPrice: 1040,
    changePct: -2.1,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 960 },
      { label: 'Jul', modal: 1120 },
      { label: 'Aug', modal: 1065 },
      { label: 'Sep', modal: 1040 },
    ],
  },
  {
    id: 'mp-3',
    crop: 'Tomato',
    state: 'Maharashtra',
    district: 'Pune',
    market: 'Gultekdi Market Yard',
    minPrice: 1050,
    maxPrice: 1450,
    modalPrice: 1240,
    changePct: 8.6,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 920 },
      { label: 'Jul', modal: 1080 },
      { label: 'Aug', modal: 1140 },
      { label: 'Sep', modal: 1240 },
    ],
  },
  {
    id: 'mp-4',
    crop: 'Wheat',
    state: 'Punjab',
    district: 'Ludhiana',
    market: 'Khanna Grain Market',
    minPrice: 2190,
    maxPrice: 2360,
    modalPrice: 2275,
    changePct: 4.1,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 2125 },
      { label: 'Jul', modal: 2160 },
      { label: 'Aug', modal: 2185 },
      { label: 'Sep', modal: 2275 },
    ],
  },
  {
    id: 'mp-5',
    crop: 'Rice',
    state: 'Punjab',
    district: 'Amritsar',
    market: 'Bhagtanwala Mandi',
    minPrice: 2050,
    maxPrice: 2310,
    modalPrice: 2180,
    changePct: 2.3,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 2040 },
      { label: 'Jul', modal: 2095 },
      { label: 'Aug', modal: 2130 },
      { label: 'Sep', modal: 2180 },
    ],
  },
  {
    id: 'mp-6',
    crop: 'Cotton',
    state: 'Gujarat',
    district: 'Rajkot',
    market: 'Gondal APMC',
    minPrice: 6150,
    maxPrice: 6680,
    modalPrice: 6450,
    changePct: 5.8,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 5890 },
      { label: 'Jul', modal: 6010 },
      { label: 'Aug', modal: 6095 },
      { label: 'Sep', modal: 6450 },
    ],
  },
  {
    id: 'mp-7',
    crop: 'Sugarcane',
    state: 'Uttar Pradesh',
    district: 'Meerut',
    market: 'Mawana Cane Center',
    minPrice: 345,
    maxPrice: 375,
    modalPrice: 360,
    changePct: 1.4,
    date: '2025-09-18',
    history: [
      { label: 'Jun', modal: 340 },
      { label: 'Jul', modal: 350 },
      { label: 'Aug', modal: 355 },
      { label: 'Sep', modal: 360 },
    ],
  },
];

export const GOVERNMENT_SCHEMES = [
  {
    id: 'pm-kisan',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    level: 'Central',
    category: 'Income Support',
    shortDesc: 'Direct income support of ₹6,000 per year to eligible landholding farmer families in three equal installments.',
    benefits: '₹2,000 transferred directly every 4 months via DBT to Aadhaar-seeded bank accounts.',
    eligibility: 'Small and marginal landholding farmer families as verified in state land records.',
    documents: ['Aadhaar Card', 'Land Record (7/12 or Khatauni)', 'Bank Passbook for DBT'],
    deadline: 'Open year-round (verify e-KYC before installment cycle)',
    officialUrl: 'https://pmkisan.gov.in/',
  },
  {
    id: 'pmfby',
    name: 'PM Fasal Bima Yojana (PMFBY)',
    level: 'Central',
    category: 'Crop Insurance',
    shortDesc: 'Comprehensive crop insurance protecting farmers against natural calamities, pests, and post-harvest losses.',
    benefits: 'Subsidized farmer premium (2% Kharif, 1.5% Rabi, 5% commercial/horticulture crops).',
    eligibility: 'All farmers including sharecroppers and tenant farmers growing notified crops in notified areas.',
    documents: ['Aadhaar Card', 'Sowing Certificate', 'Bank Account Details', 'Land / Tenancy Proof'],
    deadline: 'Seasonal cut-off (July for Kharif, December for Rabi)',
    officialUrl: 'https://pmfby.gov.in/',
  },
  {
    id: 'kcc',
    name: 'Kisan Credit Card (KCC)',
    level: 'Central',
    category: 'Credit & Loans',
    shortDesc: 'Affordable short-term crop credit and working capital for seeds, fertilizers, and allied activities.',
    benefits: 'Subsidized interest rates with prompt-repayment interest subvention through rural/cooperative banks.',
    eligibility: 'Individual owner-cultivators, tenant farmers, oral lessees, and SHGs/JLGs.',
    documents: ['Identity Proof', 'Address Proof', 'Land Holding Certificate'],
    deadline: 'Apply anytime via nearest bank branch or CSC',
    officialUrl: 'https://www.myscheme.gov.in/schemes/kcc',
  },
  {
    id: 'mahadbt',
    name: 'MahaDBT Agricultural Portal Schemes',
    level: 'State',
    category: 'Equipment & Irrigation',
    shortDesc: 'Single Maharashtra portal for farm mechanization, micro-irrigation, horticulture, and seed subsidies.',
    benefits: 'Direct subsidy reimbursement ranging from 40% to 55% depending on category and equipment.',
    eligibility: 'Registered farmers residing in Maharashtra with valid 7/12 extract and Aadhaar link.',
    documents: ['Aadhaar Card', '7/12 & 8A Land Extract', 'Bank Account', 'Caste Certificate (if applicable)'],
    deadline: 'Rolling lottery cycles announced per district',
    officialUrl: 'https://mahadbt.maharashtra.gov.in/',
  },
  {
    id: 'pmksy-pdmc',
    name: 'PMKSY – Per Drop More Crop (Micro-Irrigation)',
    level: 'Central',
    category: 'Equipment & Irrigation',
    shortDesc: 'Financial assistance for installing drip and sprinkler irrigation systems to conserve farm water.',
    benefits: 'Subsidy assistance on approved drip/sprinkler kits for small, marginal, and other farmers.',
    eligibility: 'Cultivators with valid water source and agricultural land records.',
    documents: ['Aadhaar Card', 'Land Record', 'Bank Passbook', 'Water Source Declaration'],
    deadline: 'Subject to state agriculture department allocation',
    officialUrl: 'https://pmksy.gov.in/',
  },
];

export const AGRICULTURAL_ALERTS = [
  {
    id: 'alert-1',
    severity: 'warning',
    category: 'Weather Advisory',
    title: 'Humid afternoon conditions increase leaf spot risk in tomatoes',
    source: 'AgriConnect Reference Advisory',
    updatedAt: 'Updated today • Demo notice',
    summary: 'Inspect lower leaves early morning and avoid late-evening overhead irrigation during high humidity.',
  },
  {
    id: 'alert-2',
    severity: 'info',
    category: 'Mandi Update',
    title: 'Onion and tomato modal spreads widened across Lasalgaon & Pune yards',
    source: 'Demonstration Market Digest',
    updatedAt: 'Sample dataset • Verify with local APMC',
    summary: 'Compare grade-wise quotes across at least two nearby yards before scheduling transport.',
  },
  {
    id: 'alert-3',
    severity: 'success',
    category: 'Scheme Reminder',
    title: 'Ensure Aadhaar bank seeding & e-KYC stay active for DBT subsidies',
    source: 'Public Portal Guidance',
    updatedAt: 'Reference reminder',
    summary: 'Verify beneficiary status only on official `.gov.in` portals before sharing documents.',
  },
];

export const INITIAL_CROP_LISTINGS = [
  {
    id: 'crop-sell-1',
    cropName: 'Lokwan Wheat',
    variety: 'Sharbati / Lokwan Grade A',
    quantity: '45 Quintals',
    price: '₹2,220 / quintal',
    harvestDate: '2025-04-12',
    location: 'Nashik, Maharashtra',
    sellerName: 'Raj Kumar',
    image: 'Assets/Trending Crops/Wheat.webp',
    description: 'Sun-dried, machine-cleaned grain packed in 50 kg jute bags. Moisture under 11%.',
    inquiries: [],
  },
  {
    id: 'crop-sell-2',
    cropName: 'Red Nashik Onion',
    variety: 'Bhima Super (Medium-Large)',
    quantity: '30 Quintals',
    price: '₹1,050 / quintal',
    harvestDate: '2025-05-03',
    location: 'Niphad, Maharashtra',
    sellerName: 'Sunita Mehta',
    image: 'Assets/Trending Crops/onion.jpg',
    description: 'Properly cured red onions sorted by size and ready for direct mandi or wholesale pickup.',
    inquiries: [],
  },
  {
    id: 'crop-sell-3',
    cropName: 'Desi Raw Cotton',
    variety: 'Long-Staple Bt Cotton',
    quantity: '22 Quintals',
    price: '₹6,400 / quintal',
    harvestDate: '2025-02-20',
    location: 'Rajkot, Gujarat',
    sellerName: 'Amit Singh',
    image: 'Assets/Trending Crops/Cotton.jpg',
    description: 'Clean first-picking cotton bales stored in dry covered warehouse.',
    inquiries: [],
  },
  {
    id: 'crop-sell-4',
    cropName: 'Aged Basmati Paddy Rice',
    variety: '1121 Steam Grade',
    quantity: '38 Quintals',
    price: '₹3,150 / quintal',
    harvestDate: '2025-03-18',
    location: 'Amritsar, Punjab',
    sellerName: 'Harpreet Gill',
    image: 'Assets/Trending Crops/Rice.jpeg',
    description: 'Aromatic long-grain paddy stored in moisture-controlled dry bags ready for millers.',
    inquiries: [],
  },
  {
    id: 'crop-sell-5',
    cropName: 'Fresh Hybrid Tomatoes',
    variety: 'Abhinav Firm Crate Lot',
    quantity: '18 Quintals',
    price: '₹1,320 / quintal',
    harvestDate: '2025-05-14',
    location: 'Junnar, Pune',
    sellerName: 'Sunita Mehta',
    image: 'Assets/Trending Crops/tomato.jpg',
    description: 'Morning-harvested uniform ripe tomatoes packed in 20 kg plastic crates.',
    inquiries: [],
  },
  {
    id: 'crop-sell-6',
    cropName: 'High-Recovery Sugarcane',
    variety: 'Co 86032 Fresh Harvest',
    quantity: '120 Quintals',
    price: '₹365 / quintal',
    harvestDate: '2025-04-02',
    location: 'Kolhapur, Maharashtra',
    sellerName: 'Mahesh Kulkarni',
    image: 'Assets/Trending Crops/sugarcane.webp',
    description: 'Cleanly detrashing harvested cane stalks ready for sugar mill or jaggery units.',
    inquiries: [],
  },
];

export const INITIAL_EQUIPMENT_RENTALS = [
  {
    id: 'rent-1',
    name: '45 HP 4WD Farm Tractor',
    category: 'Tractors',
    price: '₹850 / hour',
    duration: 'Hourly or Daily (with operator option)',
    availability: 'Available',
    owner: 'Patil Agro Custom Hiring Center',
    ownerRole: 'shopkeeper',
    location: 'Pune, Maharashtra',
    image: 'Assets/Rentals/tractor-mahindra.jpg',
    specs: 'Heavy-duty tractor suitable for ploughing, trolley haulage, and field prep.',
  },
  {
    id: 'rent-2',
    name: 'Tractor-Mounted Seed Drill (9-Tyne)',
    category: 'Seed Drills',
    price: '₹1,400 / day',
    duration: 'Per Day (min. 1 day)',
    availability: 'Available',
    owner: 'Khalsa Farm Machinery Coop',
    ownerRole: 'shopkeeper',
    location: 'Ludhiana, Punjab',
    image: 'Assets/Rentals/seed-drill.jpg',
    specs: 'Calibrated for wheat, soybean, and gram sowing with dual fertilizer hopper.',
  },
  {
    id: 'rent-3',
    name: 'Boom Field Crop Sprayer',
    category: 'Sprayers',
    price: '₹450 / day',
    duration: 'Per Day',
    availability: 'Available',
    owner: 'Green Agriculture Store',
    ownerRole: 'shopkeeper',
    location: 'Nashik, Maharashtra',
    image: 'Assets/Rentals/sprayer.jpg',
    specs: 'Wide-boom sprayer covering up to 5 acres per day with uniform low-drift nozzles.',
  },
  {
    id: 'rent-4',
    name: 'Multi-Crop Combine Harvester',
    category: 'Harvesters',
    price: '₹2,100 / hour',
    duration: 'Hourly',
    availability: 'Available',
    owner: 'Raj Kumar',
    ownerRole: 'farmer',
    location: 'Nashik, Maharashtra',
    image: 'Assets/Rentals/harvester.jpg',
    specs: 'Clean threshing and grain separation for wheat and paddy harvesting.',
  },
  {
    id: 'rent-5',
    name: '6-Feet Heavy Rotavator',
    category: 'Rotavators',
    price: '₹950 / day',
    duration: 'Per Day',
    availability: 'Available',
    owner: 'Patil Agro Custom Hiring Center',
    ownerRole: 'shopkeeper',
    location: 'Pune, Maharashtra',
    image: 'Assets/Rentals/rotavator.jpg',
    specs: 'High-boron L-blades for fine seedbed preparation and stubble incorporation.',
  },
  {
    id: 'rent-6',
    name: '9-Tyne Tractor Cultivator',
    category: 'Cultivators',
    price: '₹700 / day',
    duration: 'Per Day',
    availability: 'Available',
    owner: 'Amit Singh',
    ownerRole: 'farmer',
    location: 'Meerut, Uttar Pradesh',
    image: 'Assets/Rentals/cultivator.jpg',
    specs: 'Spring-loaded rigid frame cultivator for primary soil loosening and weed uprooting.',
  },
  {
    id: 'rent-7',
    name: 'Agricultural Spray Drone (10L Tank)',
    category: 'Sprayers',
    price: '₹600 / acre',
    duration: 'Per Acre (with pilot & battery)',
    availability: 'Available',
    owner: 'AeroKisan Agri Services',
    ownerRole: 'shopkeeper',
    location: 'Pune, Maharashtra',
    image: 'Assets/Rentals/spray-drone.jpg',
    specs: 'Automated GPS field spraying drone covering 20+ acres/day with uniform mist nozzles.',
  },
  {
    id: 'rent-8',
    name: 'Diesel Power Tiller (12 HP)',
    category: 'Rotavators',
    price: '₹450 / hour',
    duration: 'Hourly or Daily',
    availability: 'Available',
    owner: 'Mahesh Kulkarni',
    ownerRole: 'farmer',
    location: 'Kolhapur, Maharashtra',
    image: 'Assets/Rentals/power-tiller.jpg',
    specs: 'Walk-behind two-wheel power tiller ideal for paddy puddling, inter-row weeding, and orchards.',
  },
  {
    id: 'rent-9',
    name: 'Hydraulic Tractor Tipping Trolley',
    category: 'Other Machinery',
    price: '₹1,100 / day',
    duration: 'Per Day',
    availability: 'Available',
    owner: 'Patil Agro Custom Hiring Center',
    ownerRole: 'shopkeeper',
    location: 'Satara, Maharashtra',
    image: 'Assets/Rentals/tractor-trolley.jpg',
    specs: '4-ton capacity heavy-steel hydraulic dump trailer for crop harvest and manure haulage.',
  },
  {
    id: 'rent-10',
    name: '5 HP Diesel Irrigation Water Pump',
    category: 'Other Machinery',
    price: '₹500 / day',
    duration: 'Per Day (min. 1 day)',
    availability: 'Available',
    owner: 'Sunita Mehta',
    ownerRole: 'farmer',
    location: 'Ludhiana, Punjab',
    image: 'Assets/Rentals/water-pump.jpg',
    specs: 'High-discharge portable diesel centrifugal pump for canal, borewell, and sprinkler lines.',
  },
  {
    id: 'rent-11',
    name: 'Tractor-Mounted Straw Round Baler',
    category: 'Harvesters',
    price: '₹1,600 / hour',
    duration: 'Hourly (operator included)',
    availability: 'Available',
    owner: 'Khalsa Farm Machinery Coop',
    ownerRole: 'shopkeeper',
    location: 'Amritsar, Punjab',
    image: 'Assets/Rentals/baler.jpg',
    specs: 'Compresses paddy and wheat crop residue into compact bales for fodder or biomass supply.',
  },
];

export const INITIAL_SHOPKEEPER_CUSTOMERS = [
  { id: 'cust-1', name: 'Raj Kumar', location: 'Nashik, Maharashtra', orders: 14, totalSpent: 18450, lastOrder: 'Organic NPK Fertilizer', phone: '+91 98XXX 41210' },
  { id: 'cust-2', name: 'Sunita Mehta', location: 'Ludhiana, Punjab', orders: 9, totalSpent: 11200, lastOrder: 'Hybrid Wheat Seeds', phone: '+91 97XXX 88321' },
  { id: 'cust-3', name: 'Amit Singh', location: 'Meerut, Uttar Pradesh', orders: 6, totalSpent: 9840, lastOrder: 'Neem-based Pesticide', phone: '+91 99XXX 23094' },
  { id: 'cust-4', name: 'Mahesh Kulkarni', location: 'Pune, Maharashtra', orders: 11, totalSpent: 24900, lastOrder: 'Drip Irrigation Kit', phone: '+91 94XXX 55108' },
];

export const INITIAL_SHOPKEEPER_PROMOTIONS = [
  { id: 'promo-1', title: 'Rabi Organic Fertilizer Week', code: 'ORGANIC15', discount: '15% OFF', validTill: '2025-10-15', status: 'Active', redemptions: 42 },
  { id: 'promo-2', title: 'Bulk Seed Pack Savings', code: 'WHEAT10', discount: '₹100 OFF on ₹1,000+', validTill: '2025-11-01', status: 'Active', redemptions: 27 },
];

export const INITIAL_SHOPKEEPER_REVIEWS = [
  { id: 'rev-1', customer: 'Raj Kumar', product: 'Organic NPK Fertilizer', rating: 5, date: '2 days ago', comment: 'Good granulation and fast delivery before top-dressing.' },
  { id: 'rev-2', customer: 'Sunita Mehta', product: 'Hybrid Wheat Seeds', rating: 5, date: '5 days ago', comment: 'Even germination across all plots; helpful sowing advice.' },
  { id: 'rev-3', customer: 'Mahesh Kulkarni', product: 'Drip Irrigation Kit', rating: 4, date: '1 week ago', comment: 'Fittings are sturdy; extra lateral couplers were useful.' },
];

export const AI_SUGGESTED_QUESTIONS = {
  en: [
    'Which crops are suitable for the current season?',
    'How can I improve soil fertility naturally?',
    'How can I reduce irrigation water consumption?',
    'Which government schemes are available for farmers?',
    'How can I sell my harvested crops effectively?',
  ],
  hi: [
    'वर्तमान मौसम के लिए कौन सी फसलें उपयुक्त हैं?',
    'मैं मिट्टी की उर्वरता प्राकृतिक रूप से कैसे बढ़ाऊं?',
    'सिंचाई के पानी की खपत कैसे कम करें?',
    'किसानों के लिए कौन सी सरकारी योजनाएं उपलब्ध हैं?',
  ],
  mr: [
    'सध्याच्या हंगामासाठी कोणती पिके योग्य आहेत?',
    'मातीची सुपीकता नैसर्गिकरीत्या कशी वाढवावी?',
    'सिंचनाच्या पाण्याची बचत कशी करावी?',
    'शेतकऱ्यांसाठी कोणत्या सरकारी योजना उपलब्ध आहेत?',
  ],
};

export function generateDemoAssistantReply(question, lang = 'en') {
  const q = question.toLowerCase();
  if (q.includes('soil') || q.includes('मिट्टी') || q.includes('माती')) {
    if (lang === 'hi') {
      return '[डेमो सलाह] मिट्टी की उर्वरता बढ़ाने के लिए: (1) बुवाई से पहले अच्छी तरह सड़ी गोबर की खाद या वर्मीकम्पोस्ट मिलाएं, (2) दलहनी फसलों के साथ फसल चक्र अपनाएं, (3) खेत की मिट्टी की जांच (Soil Health Card) करवाकर ही संतुलित NPK का उपयोग करें।';
    }
    if (lang === 'mr') {
      return '[डेमो सल्ला] मातीची सुपीकता सुधारण्यासाठी: (१) चांगले कुजलेले शेणखत किंवा गांडूळ खत वापरा, (२) कडधान्य पिकांसह पीक फेरपालट करा, (३) अनावश्यक रासायनिक खत टाळण्यासाठी माती परीक्षण (Soil Health Card) करून संतुलित खतमात्रा द्या.';
    }
    return '[Demo Advisory] To build soil fertility sustainably: (1) Add well-decomposed farmyard manure or vermicompost before land preparation, (2) Rotate cereal crops with legumes like gram or soybean to fix nitrogen, (3) Retain crop mulch and follow a local Soil Health Card test before applying NPK.';
  }

  if (q.includes('water') || q.includes('irrigation') || q.includes('सिंचाई') || q.includes('पाणी')) {
    if (lang === 'mr') {
      return '[डेमो सल्ला] ठिबक किंवा तुषार सिंचनामुळे ३०-४५% पाण्याची बचत होऊ शकते. संध्याकाळी किंवा पहाटे पाणी द्या आणि पिकाच्या मुळाजवळ सेंद्रिय आच्छादन (Mulching) वापरून बाष्पीभवन कमी करा.';
    }
    return '[Demo Advisory] You can cut irrigation water loss by 30-45% using inline drip irrigation or sprinklers, irrigating early morning/evening to minimize evaporation, mulching crop rows, and scheduling cycles by checking root-zone soil moisture 4 inches deep.';
  }

  if (q.includes('scheme') || q.includes('योजना')) {
    return '[Demo Advisory] Key programs include PM-KISAN (direct income support), PM Fasal Bima Yojana (subsidized crop insurance), Kisan Credit Card (low-interest crop credit), PMKSY micro-irrigation subsidy, and state portals like MahaDBT. Open the Government Schemes page for eligibility and official `.gov.in` links.';
  }

  if (q.includes('sell') || q.includes('market') || q.includes('बेच') || q.includes('विक्री')) {
    return '[Demo Advisory] Before selling harvested produce: grade and dry grain to standard moisture levels, compare modal prices across 2-3 nearby mandis in the Market Prices section, and list your lot directly under Marketplace -> Sell Crops for buyer inquiries.';
  }

  return '[Demo Advisory] General seasonal guidance depends on your district rainfall, soil texture, and irrigation access. In Rabi, wheat, chickpea, mustard, onion, and tomato perform well with timely sowing; in Kharif, paddy, soybean, cotton, maize, and pulses suit monsoon regions. Use Crop Recommendations for condition-matched suggestions and consult your local Krishi Vigyan Kendra (KVK) before final sowing.';
}

export function recommendCropsDemo({ state, season, soilType, waterAvailability, irrigation }) {
  const catalog = [
    {
      crop: 'Wheat',
      seasons: ['rabi'],
      soils: ['loamy', 'clay', 'alluvial', 'black'],
      water: ['medium', 'high'],
      duration: '115-130 days',
      reason: 'Thrives in cool winter temperatures with well-drained loamy or black soils.',
      considerations: 'Maintain timely crown-root initiation irrigation (21 days after sowing) and rust-resistant varieties.',
    },
    {
      crop: 'Chickpea (Gram)',
      seasons: ['rabi'],
      soils: ['black', 'loamy', 'sandy-loam'],
      water: ['low', 'medium'],
      duration: '95-110 days',
      reason: 'Low water demand and strong performance on residual soil moisture; enriches soil nitrogen.',
      considerations: 'Avoid waterlogging; raised beds help in heavy black soils.',
    },
    {
      crop: 'Soybean',
      seasons: ['kharif'],
      soils: ['black', 'loamy'],
      water: ['medium', 'high'],
      duration: '90-105 days',
      reason: 'Well suited to warm monsoon conditions across black and medium-loam soils.',
      considerations: 'Ensure drainage channels during heavy rainfall and use Rhizobium seed inoculation.',
    },
    {
      crop: 'Onion',
      seasons: ['rabi', 'kharif', 'zaid'],
      soils: ['loamy', 'sandy-loam', 'alluvial'],
      water: ['medium', 'high'],
      duration: '100-120 days',
      reason: 'High market demand with excellent uniformity under drip or micro-sprinkler irrigation.',
      considerations: 'Use well-drained soil to prevent bulb rot; stop irrigation 10-12 days before harvest.',
    },
    {
      crop: 'Moong (Green Gram)',
      seasons: ['zaid', 'kharif'],
      soils: ['loamy', 'sandy-loam', 'alluvial', 'red'],
      water: ['low', 'medium'],
      duration: '60-70 days',
      reason: 'Short-duration summer/monsoon legume tolerant of limited irrigation.',
      considerations: 'Pick mature pods in 2-3 pickings before monsoon onset.',
    },
    {
      crop: 'Cotton',
      seasons: ['kharif'],
      soils: ['black', 'loamy', 'red'],
      water: ['medium'],
      duration: '150-175 days',
      reason: 'Deep root system performs strongly in black cotton soils across Maharashtra and Gujarat.',
      considerations: 'Monitor sucking pests early with pheromone traps and avoid excess nitrogen.',
    },
    {
      crop: 'Tomato',
      seasons: ['rabi', 'kharif', 'zaid'],
      soils: ['loamy', 'sandy-loam', 'red'],
      water: ['medium', 'high'],
      duration: '75-95 days',
      reason: 'Productive cash crop where drip irrigation and staking are available.',
      considerations: 'Requires regular pruning, staking, and preventive spray rotation during humid periods.',
    },
  ];

  const scored = catalog
    .map((item) => {
      let score = 0;
      if (item.seasons.includes(season)) score += 3;
      if (item.soils.includes(soilType)) score += 2;
      if (item.water.includes(waterAvailability)) score += 2;
      if (irrigation === 'drip' && ['Tomato', 'Onion', 'Cotton'].includes(item.crop)) score += 1;
      return { ...item, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map((item) => ({
    ...item,
    contextNote: `${state} • ${season.toUpperCase()} • ${soilType} soil`,
  }));
}

