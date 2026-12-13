import { isBackendConfigured } from './apiClient';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const AGMARKNET_BASE = isBackendConfigured
  ? `${API_BASE}/api/external/agmarknet/v1`
  : '/agmarknet-api/v1';
const FILTERS_CACHE_KEY = 'agriconnect_agmarknet_filters_v2';

const DEFAULT_STATE_NAMES = ['Maharashtra', 'Punjab', 'Gujarat', 'Uttar Pradesh', 'Karnataka'];

function formatDateYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCandidateDates() {
  const dates = [];
  for (let offset = 0; offset <= 3; offset += 1) {
    const dt = new Date();
    dt.setDate(dt.getDate() - offset);
    dates.push(formatDateYmd(dt));
  }
  return dates;
}

function toNumberOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function normalizeRecord(rec, idx) {
  const modalPrice = toNumberOrNull(rec.as_on) ?? 0;
  const oneWeekAgo = toNumberOrNull(rec.one_week_ago);
  const lastFiveDay = toNumberOrNull(rec.last_five_day);
  const oneMonthAgo = toNumberOrNull(rec.one_month_ago);
  const oneYrAgo = toNumberOrNull(rec.one_yr_ago);
  const mspPrice = toNumberOrNull(rec.msp_price);
  const deviationPct = toNumberOrNull(rec.deviation_percent);
  const arrivalQty = toNumberOrNull(rec.cumm_arr);

  let changePct = 0;
  if (oneWeekAgo && oneWeekAgo > 0 && modalPrice > 0) {
    changePct = Number((((modalPrice - oneWeekAgo) / oneWeekAgo) * 100).toFixed(1));
  } else if (lastFiveDay && lastFiveDay > 0 && modalPrice > 0) {
    changePct = Number((((modalPrice - lastFiveDay) / lastFiveDay) * 100).toFixed(1));
  } else if (deviationPct !== null) {
    changePct = deviationPct;
  }

  const history = [];
  if (oneYrAgo !== null) history.push({ label: '1 Yr Ago', modal: Math.round(oneYrAgo) });
  if (oneMonthAgo !== null) history.push({ label: '1 Mo Ago', modal: Math.round(oneMonthAgo) });
  if (oneWeekAgo !== null) history.push({ label: '1 Wk Ago', modal: Math.round(oneWeekAgo) });
  if (lastFiveDay !== null) history.push({ label: '5d Avg', modal: Math.round(lastFiveDay) });
  if (modalPrice > 0) history.push({ label: 'Latest', modal: Math.round(modalPrice) });

  const stateName = (rec.state_name || 'All-India Avg').trim();
  const districtName = (rec.district_name || 'National').trim();
  const marketName = (rec.market_name || 'Agmarknet Weighted Avg').trim();

  return {
    id: `agm-${idx}-${rec.cmdt_name}-${marketName}-${rec.reported_date || ''}`
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-'),
    crop: String(rec.cmdt_name || 'Commodity').trim(),
    commodityGroup: String(rec.cmdt_grp_name || '').trim(),
    state: stateName,
    district: districtName,
    market: marketName,
    modalPrice: Math.round(modalPrice),
    mspPrice: mspPrice !== null ? Math.round(mspPrice) : null,
    arrivalQty,
    oneWeekAgo: oneWeekAgo !== null ? Math.round(oneWeekAgo) : null,
    oneMonthAgo: oneMonthAgo !== null ? Math.round(oneMonthAgo) : null,
    reportedDate: rec.reported_date || '',
    changePct,
    trend: rec.trend || (changePct >= 0 ? 'up' : 'down'),
    history,
    isNationalAggregate: !rec.market_name,
  };
}

export async function fetchAgmarknetFilters() {
  try {
    const cached = sessionStorage.getItem(FILTERS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed?.states) && Array.isArray(parsed?.commodities)) {
        return parsed;
      }
    }
  } catch {
    // Ignore sessionStorage read failure.
  }

  const res = await fetch(`${AGMARKNET_BASE}/daily-price-arrival/filters`);
  if (!res.ok) {
    throw new Error(`Agmarknet filters unavailable (${res.status})`);
  }
  const json = await res.json();
  const states = (json?.data?.state_data || [])
    .filter((s) => s.state_id && s.state_id < 100000 && s.state_name)
    .sort((a, b) => a.state_name.localeCompare(b.state_name));
  const districts = (json?.data?.district_data || [])
    .filter((d) => d.id && d.id < 100000 && d.district_name)
    .sort((a, b) => a.district_name.localeCompare(b.district_name));
  const commodities = (json?.data?.cmdt_data || [])
    .filter((c) => c.cmdt_id && c.cmdt_id < 100000 && c.cmdt_name)
    .sort((a, b) => a.cmdt_name.localeCompare(b.cmdt_name));

  const bundle = { states, districts, commodities };
  try {
    sessionStorage.setItem(FILTERS_CACHE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore quota limits.
  }
  return bundle;
}

async function queryDashboardData({
  date,
  stateIds,
  districtIds,
  commodityIds,
  limit = 25,
}) {
  const payload = {
    dashboard: 'cumm_data_sp',
    date,
    group: [100000],
    commodity: commodityIds?.length ? commodityIds : [100001],
    state: stateIds?.length ? stateIds : [100006],
    district: districtIds?.length ? districtIds : [100007],
    market: [100009],
    grades: [100011],
    limit,
    page: 1,
    format: 'json',
  };

  const res = await fetch(`${AGMARKNET_BASE}/dashboard-data/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  return json?.data?.records || [];
}

async function queryNationalDefaultData(date) {
  const res = await fetch(
    `${AGMARKNET_BASE}/dashboard-default-data/?dashboard=cumm_data_sp&date=${encodeURIComponent(date)}`
  );
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  return json?.data?.records || [];
}

export async function fetchLiveMarketPrices({
  stateId = null,
  districtId = null,
  commodityId = null,
  date = '',
} = {}) {
  const datesToTry = date ? [date] : getCandidateDates();
  const filters = await fetchAgmarknetFilters();

  let rawMarketRecords = [];
  let effectiveDate = datesToTry[0];

  if (stateId || districtId || commodityId) {
    const matchedDistrict = districtId
      ? filters.districts.find((d) => d.id === Number(districtId))
      : null;

    const targetStates = stateId
      ? [Number(stateId)]
      : matchedDistrict?.state_id
        ? [matchedDistrict.state_id]
        : filters.states
            .filter((s) => DEFAULT_STATE_NAMES.includes(s.state_name))
            .slice(0, 3)
            .map((s) => s.state_id);

    for (const candidateDate of datesToTry) {
      const batches = await Promise.all(
        (targetStates.length ? targetStates : [20]).map((sid) =>
          queryDashboardData({
            date: candidateDate,
            stateIds: [sid],
            districtIds: districtId ? [Number(districtId)] : null,
            commodityIds: commodityId ? [Number(commodityId)] : [100001],
            limit: 40,
          })
        )
      );
      const merged = batches.flat();
      if (merged.length > 0) {
        rawMarketRecords = merged;
        effectiveDate = candidateDate;
        break;
      }
    }
  } else {
    // Default fast multi-state APMC pull (Maharashtra, Punjab, Gujarat + National Weighted Avg)
    const keyStates = filters.states
      .filter((s) => DEFAULT_STATE_NAMES.slice(0, 3).includes(s.state_name))
      .map((s) => s.state_id);

    for (const candidateDate of datesToTry) {
      const batches = await Promise.all([
        ...keyStates.map((sid) =>
          queryDashboardData({
            date: candidateDate,
            stateIds: [sid],
            commodityIds: [100001],
            limit: 20,
          })
        ),
        queryNationalDefaultData(candidateDate),
      ]);
      const stateRows = batches.slice(0, keyStates.length).flat();
      const natRows = batches[batches.length - 1] || [];
      if (stateRows.length > 0 || natRows.length > 0) {
        rawMarketRecords = [...stateRows, ...natRows];
        effectiveDate = candidateDate;
        break;
      }
    }
  }

  const normalized = rawMarketRecords
    .map((rec, idx) => normalizeRecord(rec, idx))
    .filter((row) => row.modalPrice > 0);

  return {
    records: normalized,
    filters,
    effectiveDate,
    fetchedAt: new Date().toISOString(),
  };
}
