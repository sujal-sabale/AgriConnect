import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchLiveMarketPrices } from '../../services/liveMarketService';

const MARKET_PREFS_KEY = 'agriconnect_market_prefs_v1';

function loadLocalMarketPrefs() {
  try {
    const raw = localStorage.getItem(MARKET_PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalMarketPrefs(patch) {
  try {
    const cur = loadLocalMarketPrefs();
    localStorage.setItem(MARKET_PREFS_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch {
    // Ignore storage quota issues.
  }
}

export default function MarketPrices() {
  const { currentUser, updateSessionUser } = useAuth();
  const { showToast } = useToast();
  const [records, setRecords] = useState([]);
  const [stateOptions, setStateOptions] = useState([]);
  const [districtOptions, setDistrictOptions] = useState([]);
  const [commodityOptions, setCommodityOptions] = useState([]);
  const [effectiveDate, setEffectiveDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedStateId, setSelectedStateId] = useState('all');
  const [selectedDistrictId, setSelectedDistrictId] = useState('all');
  const [selectedCommodityId, setSelectedCommodityId] = useState('all');
  const [marketFilter, setMarketFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState(() => {
    if (Array.isArray(currentUser?.marketFavorites)) {
      return currentUser.marketFavorites;
    }
    const local = loadLocalMarketPrefs();
    return Array.isArray(local.favorites) ? local.favorites : [];
  });
  const [selectedId, setSelectedId] = useState('');
  const [trendModalOpen, setTrendModalOpen] = useState(false);
  const [alertPrice, setAlertPrice] = useState('');
  const [priceAlerts, setPriceAlerts] = useState(() => {
    if (Array.isArray(currentUser?.marketPriceAlerts)) {
      return currentUser.marketPriceAlerts;
    }
    const local = loadLocalMarketPrefs();
    return Array.isArray(local.priceAlerts) ? local.priceAlerts : [];
  });

  useEffect(() => {
    if (!currentUser?.id) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (Array.isArray(currentUser.marketFavorites)) {
        setFavorites(currentUser.marketFavorites);
      }
      if (Array.isArray(currentUser.marketPriceAlerts)) {
        setPriceAlerts(currentUser.marketPriceAlerts);
      }
    });
    return () => {
      active = false;
    };
  }, [currentUser?.id, currentUser?.marketFavorites, currentUser?.marketPriceAlerts]);

  const handleViewTrend = (id) => {
    setSelectedId(id);
    setTrendModalOpen(true);
  };

  const renderTrendChart = (record) => {
    if (!record) return null;
    if (!record.history || record.history.length < 2) {
      return (
        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <p style={{ marginBottom: '6px' }}>
            Only latest reported trade price is available for <strong>{record.market}</strong>:
          </p>
          <strong style={{ fontSize: '20px', color: 'var(--primary-green)' }}>
            ₹{record.modalPrice.toLocaleString('en-IN')} / qtl
          </strong>
        </div>
      );
    }
    return (
      <div style={{ width: '100%', height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={record.history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#DDE4DA" />
            <XAxis dataKey="label" stroke="#64748B" />
            <YAxis stroke="#64748B" domain={['auto', 'auto']} />
            <Tooltip formatter={(v) => [`₹${Number(v).toLocaleString('en-IN')}`, 'Modal Price']} />
            <Line
              type="monotone"
              dataKey="modal"
              stroke="#1F5132"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#1F5132' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const loadMarketData = useCallback(
    async ({ stateId, districtId, commodityId, date } = {}) => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await fetchLiveMarketPrices({
          stateId: stateId && stateId !== 'all' ? Number(stateId) : null,
          districtId:
            districtId && districtId !== 'all' ? Number(districtId) : null,
          commodityId:
            commodityId && commodityId !== 'all' ? Number(commodityId) : null,
          date: date || '',
        });

        setRecords(res.records);
        setStateOptions(res.filters?.states || []);
        setDistrictOptions(res.filters?.districts || []);
        setCommodityOptions(res.filters?.commodities || []);
        setEffectiveDate(res.effectiveDate);
        if (res.records.length > 0) {
          setSelectedId((prev) =>
            res.records.some((r) => r.id === prev) ? prev : res.records[0].id
          );
        }
      } catch (err) {
        setErrorMsg(
          err?.message || 'Unable to connect to live Agmarknet market API.'
        );
        showToast('Could not fetch live mandi prices.', true);
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadMarketData({
          stateId: selectedStateId,
          districtId: selectedDistrictId,
          commodityId: selectedCommodityId,
          date: dateFilter,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [loadMarketData, selectedStateId, selectedDistrictId, selectedCommodityId, dateFilter]);

  const availableDistricts = useMemo(() => {
    if (selectedStateId === 'all') return districtOptions;
    const sid = Number(selectedStateId);
    return districtOptions.filter((d) => d.state_id === sid);
  }, [districtOptions, selectedStateId]);

  const markets = useMemo(
    () => [...new Set(records.map((r) => r.market).filter(Boolean))],
    [records]
  );

  const filtered = useMemo(() => {
    return records.filter((row) => {
      if (marketFilter !== 'all' && row.market !== marketFilter) return false;
      if (onlyFavorites && !favorites.includes(row.id)) return false;
      return true;
    });
  }, [records, marketFilter, onlyFavorites, favorites]);

  const activeRecord =
    filtered.find((r) => r.id === selectedId) || filtered[0] || null;

  const toggleFavorite = (id) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      saveLocalMarketPrefs({ favorites: next });
      if (currentUser?.id) updateSessionUser({ marketFavorites: next });
      return next;
    });
  };

  const handleAddAlert = (e) => {
    e.preventDefault();
    if (!activeRecord) return;
    const numeric = Number(alertPrice);
    if (!numeric || numeric <= 0) {
      showToast('Enter a valid target price per quintal.', true);
      return;
    }
    setPriceAlerts((prev) => {
      const next = [
        {
          id: Date.now(),
          crop: activeRecord.crop,
          market: activeRecord.market,
          target: numeric,
        },
        ...prev,
      ];
      saveLocalMarketPrefs({ priceAlerts: next });
      if (currentUser?.id) updateSessionUser({ marketPriceAlerts: next });
      return next;
    });
    setAlertPrice('');
    showToast(`Price alert set for ${activeRecord.crop} at ₹${numeric}/qtl.`);
  };

  const handleRemoveAlert = (alertId) => {
    setPriceAlerts((prev) => {
      const next = prev.filter((item) => item.id !== alertId);
      saveLocalMarketPrefs({ priceAlerts: next });
      if (currentUser?.id) updateSessionUser({ marketPriceAlerts: next });
      return next;
    });
    showToast('Price alert removed.');
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Live Agricultural Market Prices (₹ / Quintal)"
          subtitle="Compare modal prices, weekly trends, MSP gaps, and arrivals across Indian APMC yards"
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={loading}
                onClick={() =>
                  loadMarketData({
                    stateId: selectedStateId,
                    districtId: selectedDistrictId,
                    commodityId: selectedCommodityId,
                    date: dateFilter,
                  })
                }
              >
                {loading ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
                Refresh Live Rates
              </button>
              <button
                type="button"
                className={`btn btn-sm ${onlyFavorites ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setOnlyFavorites((prev) => !prev)}
              >
                <Star size={14} /> Favorites ({favorites.length})
              </button>
            </div>
          }
        >
          <div className="filter-row" style={{ marginBottom: '18px' }}>
            <div className="form-group">
              <label htmlFor="mpState">State</label>
              <select
                id="mpState"
                value={selectedStateId}
                onChange={(e) => {
                  setSelectedDistrictId('all');
                  setMarketFilter('all');
                  setSelectedStateId(e.target.value);
                }}
              >
                <option value="all">Key Agri States + National Avg</option>
                {stateOptions.map((s) => (
                  <option key={s.state_id} value={String(s.state_id)}>
                    {s.state_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="mpDistrict">District</label>
              <select
                id="mpDistrict"
                value={selectedDistrictId}
                onChange={(e) => {
                  setMarketFilter('all');
                  setSelectedDistrictId(e.target.value);
                }}
              >
                <option value="all">All Districts ({availableDistricts.length})</option>
                {availableDistricts.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.district_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="mpCrop">Variety</label>
              <select
                id="mpCrop"
                value={selectedCommodityId}
                onChange={(e) => {
                  setMarketFilter('all');
                  setSelectedCommodityId(e.target.value);
                }}
              >
                <option value="all">All Varieties</option>
                {commodityOptions.map((c) => (
                  <option key={c.cmdt_id} value={String(c.cmdt_id)}>
                    {c.cmdt_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="mpMarket">Market Yard</label>
              <select
                id="mpMarket"
                value={marketFilter}
                onChange={(e) => setMarketFilter(e.target.value)}
              >
                <option value="all">All Markets ({markets.length})</option>
                {markets.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="mpDate">Date</label>
              <input
                id="mpDate"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>
          </div>

          {loading && records.length === 0 ? (
            <div style={{ padding: '28px 0', display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)' }}>
              <Loader2 size={18} className="spin" /> Fetching live mandi prices from Agmarknet...
            </div>
          ) : errorMsg && records.length === 0 ? (
            <EmptyState
              title="Live market feed unavailable"
              description={errorMsg}
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    loadMarketData({
                      stateId: selectedStateId,
                      districtId: selectedDistrictId,
                      commodityId: selectedCommodityId,
                      date: dateFilter,
                    })
                  }
                >
                  Retry Agmarknet Sync
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching live mandi entries"
              description="No APMC trades matched this State, District, Variety, or Date. Try another combination or reset filters."
              action={
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setSelectedCommodityId('all');
                    setSelectedStateId('all');
                    setSelectedDistrictId('all');
                    setMarketFilter('all');
                    setDateFilter('');
                    setOnlyFavorites(false);
                  }}
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div style={{ opacity: loading ? 0.6 : 1 }}>
              {/* Desktop Table */}
              <div className="table-container desktop-only-table">
                <table>
                  <thead>
                    <tr>
                      <th>Fav</th>
                      <th>Crop</th>
                      <th>Market &amp; District</th>
                      <th>Modal (₹/qtl)</th>
                      <th>1 Wk Ago</th>
                      <th>MSP (₹/qtl)</th>
                      <th>Weekly Trend</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => {
                      const isFav = favorites.includes(row.id);
                      return (
                        <tr
                          key={row.id}
                          className={activeRecord?.id === row.id ? 'selected-table-row' : ''}
                        >
                          <td>
                            <button
                              type="button"
                              className="icon-star-btn"
                              onClick={() => toggleFavorite(row.id)}
                              aria-label={`Favorite ${row.crop}`}
                            >
                              <Star
                                size={16}
                                fill={isFav ? '#D99A38' : 'none'}
                                color={isFav ? '#D99A38' : '#64748B'}
                              />
                            </button>
                          </td>
                          <td>
                            <strong>{row.crop}</strong>
                            {row.commodityGroup && (
                              <div className="post-meta">{row.commodityGroup}</div>
                            )}
                          </td>
                          <td>
                            <div>{row.market}</div>
                            <small className="post-meta">
                              {row.district}, {row.state} {row.reportedDate ? `• ${row.reportedDate}` : ''}
                            </small>
                          </td>
                          <td><strong>₹{row.modalPrice.toLocaleString('en-IN')}</strong></td>
                          <td>
                            {row.oneWeekAgo ? `₹${row.oneWeekAgo.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td>
                            {row.mspPrice ? `₹${row.mspPrice.toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td>
                            <span className={row.changePct >= 0 ? 'trend-up' : 'trend-down'}>
                              {row.changePct >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{' '}
                              {row.changePct >= 0 ? `+${row.changePct}%` : `${row.changePct}%`}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-subtle btn-sm"
                              onClick={() => handleViewTrend(row.id)}
                            >
                              View Trend
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="mobile-price-cards">
                {filtered.map((row) => {
                  const isFav = favorites.includes(row.id);
                  return (
                    <div className="mobile-price-card" key={row.id}>
                      <div className="mobile-price-top">
                        <div>
                          <strong>{row.crop}</strong>
                          <div className="post-meta">
                            {row.market} ({row.state})
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-star-btn"
                          onClick={() => toggleFavorite(row.id)}
                          aria-label={`Favorite ${row.crop}`}
                        >
                          <Star
                            size={18}
                            fill={isFav ? '#D99A38' : 'none'}
                            color={isFav ? '#D99A38' : '#64748B'}
                          />
                        </button>
                      </div>
                      <div className="mobile-price-nums">
                        <span>Modal: <strong>₹{row.modalPrice.toLocaleString('en-IN')}</strong></span>
                        <span>1 Wk Ago: {row.oneWeekAgo ? `₹${row.oneWeekAgo}` : '—'}</span>
                        <span>MSP: {row.mspPrice ? `₹${row.mspPrice}` : '—'}</span>
                      </div>
                      <div className="mobile-price-bottom">
                        <span className={row.changePct >= 0 ? 'trend-up' : 'trend-down'}>
                          {row.changePct >= 0 ? `+${row.changePct}%` : `${row.changePct}%`}
                        </span>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleViewTrend(row.id)}
                        >
                          Price Trend
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </DashboardCard>

        {activeRecord && (
          <div className="two-col-home-grid">
            <DashboardCard
              title={`Price Trend: ${activeRecord.crop} (${activeRecord.market})`}
              subtitle={`Agmarknet historical progression • Reported ${activeRecord.reportedDate || effectiveDate}${activeRecord.arrivalQty !== null ? ` • Arrivals: ${activeRecord.arrivalQty} MT` : ''}`}
            >
              {renderTrendChart(activeRecord)}
            </DashboardCard>

            <DashboardCard
              title="Price Alert Watchlist"
              subtitle={`Get notified when ${activeRecord.crop} at ${activeRecord.market} hits your target`}
            >
              <form onSubmit={handleAddAlert} className="alert-price-form">
                <div className="form-group">
                  <label htmlFor="targetPriceInput">Target Modal Price (₹ / Quintal)</label>
                  <input
                    id="targetPriceInput"
                    type="number"
                    min="1"
                    placeholder={`Current: ₹${activeRecord.modalPrice}`}
                    value={alertPrice}
                    onChange={(e) => setAlertPrice(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Bell size={14} /> Set Price Alert
                </button>
              </form>

              {priceAlerts.length > 0 && (
                <div className="compact-list" style={{ marginTop: '14px' }}>
                  {priceAlerts.map((item) => (
                    <div className="compact-list-row" key={item.id}>
                      <span>
                        <strong>{item.crop}</strong> • {item.market}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="role-tag farmer">₹{item.target}/qtl</span>
                        <button
                          type="button"
                          className="btn btn-subtle btn-sm"
                          onClick={() => handleRemoveAlert(item.id)}
                          aria-label={`Remove alert for ${item.crop}`}
                          title="Remove price alert"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </DashboardCard>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(trendModalOpen && activeRecord)}
        title={
          activeRecord
            ? `Price Trend: ${activeRecord.crop} (${activeRecord.market})`
            : 'Price Trend'
        }
        onClose={() => setTrendModalOpen(false)}
      >
        {activeRecord && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="post-meta">
              {activeRecord.district}, {activeRecord.state} • Reported{' '}
              {activeRecord.reportedDate || effectiveDate}
              {activeRecord.arrivalQty !== null
                ? ` • Arrivals: ${activeRecord.arrivalQty} MT`
                : ''}
            </div>
            <div className="detail-list">
              <div className="detail-row">
                <strong>Latest Modal Price</strong>
                <strong style={{ color: 'var(--primary-green)' }}>
                  ₹{activeRecord.modalPrice.toLocaleString('en-IN')} / qtl
                </strong>
              </div>
              <div className="detail-row">
                <strong>Weekly Change</strong>
                <span className={activeRecord.changePct >= 0 ? 'trend-up' : 'trend-down'}>
                  {activeRecord.changePct >= 0
                    ? `+${activeRecord.changePct}%`
                    : `${activeRecord.changePct}%`}
                </span>
              </div>
              {activeRecord.mspPrice !== null && (
                <div className="detail-row">
                  <strong>Government MSP</strong>
                  <span>₹{activeRecord.mspPrice.toLocaleString('en-IN')} / qtl</span>
                </div>
              )}
            </div>
            {renderTrendChart(activeRecord)}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
