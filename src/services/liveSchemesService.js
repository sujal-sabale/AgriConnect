import { isBackendConfigured } from './apiClient';
import { fetchGeminiGovernmentSchemes, isGeminiConfigured } from './geminiService';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const NEWS_RSS_BASE = isBackendConfigured
  ? `${API_BASE}/api/external/news`
  : '/news-rss/rss/search';

export const VERIFIED_BASE_SCHEMES = [
  {
    id: 'pm-kisan',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    level: 'Central',
    category: 'Income Support',
    shortDesc:
      'Direct income support of ₹6,000 per year to eligible landholding farmer families in three equal installments.',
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
    shortDesc:
      'Comprehensive crop insurance protecting farmers against natural calamities, pests, and post-harvest losses.',
    benefits: 'Subsidized farmer premium (2% Kharif, 1.5% Rabi, 5% commercial/horticulture crops).',
    eligibility:
      'All farmers including sharecroppers and tenant farmers growing notified crops in notified areas.',
    documents: ['Aadhaar Card', 'Sowing Certificate', 'Bank Account Details', 'Land / Tenancy Proof'],
    deadline: 'Seasonal cut-off (July for Kharif, December for Rabi)',
    officialUrl: 'https://pmfby.gov.in/',
  },
  {
    id: 'kcc',
    name: 'Kisan Credit Card (KCC)',
    level: 'Central',
    category: 'Credit & Loans',
    shortDesc:
      'Affordable short-term crop credit and working capital for seeds, fertilizers, and allied activities.',
    benefits:
      'Subsidized interest rates with prompt-repayment interest subvention through rural/cooperative banks.',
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
    shortDesc:
      'Single Maharashtra portal for farm mechanization, micro-irrigation, horticulture, and seed subsidies.',
    benefits:
      'Direct subsidy reimbursement ranging from 40% to 55% depending on category and equipment.',
    eligibility:
      'Registered farmers residing in Maharashtra with valid 7/12 extract and Aadhaar link.',
    documents: ['Aadhaar Card', '7/12 & 8A Land Extract', 'Bank Account', 'Caste Certificate (if applicable)'],
    deadline: 'Rolling lottery cycles announced per district',
    officialUrl: 'https://mahadbt.maharashtra.gov.in/',
  },
  {
    id: 'pmksy-pdmc',
    name: 'PMKSY – Per Drop More Crop (Micro-Irrigation)',
    level: 'Central',
    category: 'Equipment & Irrigation',
    shortDesc:
      'Financial assistance for installing drip and sprinkler irrigation systems to conserve farm water.',
    benefits: 'Subsidy assistance on approved drip/sprinkler kits for small, marginal, and other farmers.',
    eligibility: 'Cultivators with valid water source and agricultural land records.',
    documents: ['Aadhaar Card', 'Land Record', 'Bank Passbook', 'Water Source Declaration'],
    deadline: 'Subject to state agriculture department allocation',
    officialUrl: 'https://pmksy.gov.in/',
  },
  {
    id: 'pm-kusum',
    name: 'PM-KUSUM (Solar Agriculture Pumps & Feeders)',
    level: 'Central',
    category: 'Solar & Energy',
    shortDesc:
      'Financial support for standalone off-grid solar water pumps and solarization of existing grid-connected pumps.',
    benefits: 'Central + State capital subsidy up to 60% of pump cost with 30% institutional loan support.',
    eligibility: 'Individual farmers, FPOs, water user associations, and panchayats with agricultural land.',
    documents: ['Aadhaar Card', 'Land Record', 'Water Source Proof', 'Bank Account'],
    deadline: 'State nodal agency application rounds',
    officialUrl: 'https://pmkusum.mnre.gov.in/',
  },
  {
    id: 'soil-health-card',
    name: 'Soil Health Card Scheme (SHC)',
    level: 'Central',
    category: 'Market & Organic',
    shortDesc:
      'Provides farmers with field-specific nutrient status (N, P, K, pH, micronutrients) and fertilizer dosage advice.',
    benefits: 'Free soil sampling & lab report every 2 years to reduce excess chemical fertilizer costs.',
    eligibility: 'All operational farm holdings across India.',
    documents: ['Aadhaar Card', 'Plot / Khasra Number'],
    deadline: 'Continuous via local KVK / Agriculture Department',
    officialUrl: 'https://soilhealth.dac.gov.in/',
  },
  {
    id: 'smam-machinery',
    name: 'SMAM – Sub-Mission on Agricultural Mechanization',
    level: 'Central',
    category: 'Equipment & Irrigation',
    shortDesc:
      'Subsidizes tractors, power tillers, seed drills, rotavators, and Custom Hiring Centers (CHCs).',
    benefits: '40% to 50% subsidy for individual farmers (up to 80% for CHC clusters in selected states).',
    eligibility: 'Individual growers, SHGs, FPOs, and cooperative societies.',
    documents: ['Aadhaar Card', 'Land Holding Document', 'Driving License (for tractor)', 'Bank Passbook'],
    deadline: 'Open per state portal allotment',
    officialUrl: 'https://agrimachinery.nic.in/',
  },
];

export async function fetchLiveSchemeBulletins() {
  const q =
    '(PM-KISAN OR PMFBY OR PMKSY OR "Kisan Credit Card" OR MahaDBT OR PM-KUSUM OR agriculture scheme) India when:30d';
  const url = `${NEWS_RSS_BASE}?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Unable to fetch live scheme updates (${res.status})`);
  }

  const xmlText = await res.text();
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const items = Array.from(doc.querySelectorAll('item')).slice(0, 8);

  return items.map((item, idx) => {
    const rawTitle = item.querySelector('title')?.textContent?.trim() || 'Agricultural Scheme Update';
    const link = item.querySelector('link')?.textContent?.trim() || 'https://www.myscheme.gov.in/';
    const pubDateRaw = item.querySelector('pubDate')?.textContent?.trim() || '';
    const source = item.querySelector('source')?.textContent?.trim() || 'Public Portal';
    const cleanTitle = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim();
    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : null;
    const dateLabel =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'Recent';

    return {
      id: `bulletin-${idx}`,
      title: cleanTitle,
      link,
      source,
      dateLabel,
    };
  });
}

export async function searchSchemesWithAI({ query, level, category, lang }) {
  if (!isGeminiConfigured()) {
    throw new Error('Gemini API key is not configured.');
  }
  return fetchGeminiGovernmentSchemes({ query, level, category, lang });
}
