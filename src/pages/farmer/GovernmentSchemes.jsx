import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  ExternalLink,
  Loader2,
  Newspaper,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import EmptyState from '../../components/common/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import {
  VERIFIED_BASE_SCHEMES,
  fetchLiveSchemeBulletins,
  searchSchemesWithAI,
} from '../../services/liveSchemesService';

export default function GovernmentSchemes() {
  const { currentLang } = useLanguage();
  const { savedSchemes, toggleSavedScheme } = useMarketplace();
  const { showToast } = useToast();

  const [schemes, setSchemes] = useState(VERIFIED_BASE_SCHEMES);
  const [bulletins, setBulletins] = useState([]);
  const [bulletinsLoading, setBulletinsLoading] = useState(true);
  const [aiSearching, setAiSearching] = useState(false);

  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [onlySaved, setOnlySaved] = useState(false);

  const loadBulletins = useCallback(async () => {
    setBulletinsLoading(true);
    try {
      const items = await fetchLiveSchemeBulletins();
      setBulletins(items);
    } catch {
      setBulletins([]);
    } finally {
      setBulletinsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadBulletins();
    });
    return () => {
      active = false;
    };
  }, [loadBulletins]);

  const handleAiSchemeSearch = async () => {
    setAiSearching(true);
    try {
      const { schemes: aiSchemes, model } = await searchSchemesWithAI({
        query: search.trim(),
        level: levelFilter,
        category: categoryFilter,
        lang: currentLang,
      });

      if (aiSchemes.length > 0) {
        setSchemes((prev) => {
          const existingNames = new Set(prev.map((p) => p.name.toLowerCase()));
          const fresh = aiSchemes.filter(
            (s) => !existingNames.has((s.name || '').toLowerCase())
          );
          return [...fresh, ...prev];
        });
        showToast(`Loaded ${aiSchemes.length} schemes via live Gemini (${model}).`);
      } else {
        showToast('No additional matching government schemes found.', true);
      }
    } catch (err) {
      showToast(err?.message || 'Unable to fetch schemes via Gemini right now.', true);
    } finally {
      setAiSearching(false);
    }
  };

  const categories = [...new Set(schemes.map((s) => s.category))];
  const q = search.trim().toLowerCase();

  const filtered = schemes.filter((s) => {
    if (levelFilter !== 'all' && s.level !== levelFilter) return false;
    if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
    if (onlySaved && !savedSchemes.includes(s.id)) return false;
    if (q) {
      const text = `${s.name} ${s.shortDesc} ${s.benefits} ${s.category} ${s.eligibility}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        {/* Live Scheme Bulletins */}
        <DashboardCard
          title="Recent Government Scheme Bulletins (Live)"
          subtitle="Real-time circulars and news updates for PM-KISAN, PMFBY, KCC, PM-KUSUM, and state subsidies"
          action={
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={bulletinsLoading}
              onClick={loadBulletins}
            >
              {bulletinsLoading ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
              Refresh Bulletins
            </button>
          }
        >
          {bulletinsLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '13px' }}>
              <Loader2 size={15} className="spin" /> Fetching latest agricultural scheme announcements...
            </div>
          ) : bulletins.length === 0 ? (
            <p className="post-meta">Live scheme bulletins are temporarily unreachable; verified portals below remain active.</p>
          ) : (
            <div className="compact-list">
              {bulletins.slice(0, 5).map((item) => (
                <div className="compact-list-row" key={item.id}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <Newspaper size={15} style={{ marginTop: '2px', color: 'var(--primary-green)', flexShrink: 0 }} />
                    <div>
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none' }}
                      >
                        {item.title}
                      </a>
                      <div className="post-meta">
                        {item.source} • {item.dateLabel}
                      </div>
                    </div>
                  </div>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-subtle btn-sm"
                    aria-label="Open scheme bulletin"
                  >
                    Read <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title="Government Agricultural Schemes"
          subtitle="Central and state programs for income support, crop insurance, credit, solar pumps, and irrigation"
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={aiSearching}
                onClick={handleAiSchemeSearch}
              >
                {aiSearching ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                {aiSearching ? 'Finding Schemes...' : 'Discover More via AI'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${onlySaved ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setOnlySaved((p) => !p)}
              >
                <Bookmark size={14} /> Saved ({savedSchemes.length})
              </button>
            </div>
          }
        >
          <div className="filter-row" style={{ marginBottom: '18px' }}>
            <div className="form-group">
              <label>Search Schemes</label>
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search PM-KISAN, solar pump, state subsidy..."
              />
            </div>
            <div className="form-group">
              <label htmlFor="schLevel">Government Level</label>
              <select
                id="schLevel"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
              >
                <option value="all">Central &amp; State</option>
                <option value="Central">Central Government</option>
                <option value="State">State Government</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="schCat">Category</label>
              <select
                id="schCat"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No matching local schemes"
              description="Click below to ask Gemini AI for matching Central or State government schemes."
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={aiSearching}
                  onClick={handleAiSchemeSearch}
                >
                  <Sparkles size={14} /> Search Government Schemes with Gemini AI
                </button>
              }
            />
          ) : (
            <div className="directory-grid">
              {filtered.map((scheme) => {
                const isSaved = savedSchemes.includes(scheme.id);
                return (
                  <div className="directory-card" key={scheme.id}>
                    <div className="directory-card-top">
                      <span className="role-tag farmer">{scheme.level}</span>
                      <span className="expertise-chip">{scheme.category}</span>
                    </div>
                    <h4 style={{ margin: '10px 0 6px 0' }}>{scheme.name}</h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                      {scheme.shortDesc}
                    </p>
                    <div className="detail-list" style={{ marginBottom: '12px' }}>
                      <div className="detail-row">
                        <strong>Benefits</strong>
                        <span style={{ textAlign: 'right', maxWidth: '68%' }}>{scheme.benefits}</span>
                      </div>
                      <div className="detail-row">
                        <strong>Eligibility</strong>
                        <span style={{ textAlign: 'right', maxWidth: '68%' }}>{scheme.eligibility}</span>
                      </div>
                      <div className="detail-row">
                        <strong>Documents</strong>
                        <span style={{ textAlign: 'right', maxWidth: '68%' }}>
                          {(scheme.documents || []).join(', ')}
                        </span>
                      </div>
                      <div className="detail-row">
                        <strong>Deadline</strong>
                        <span style={{ textAlign: 'right', maxWidth: '68%' }}>{scheme.deadline}</span>
                      </div>
                    </div>

                    <div className="directory-card-actions" style={{ flexWrap: 'wrap' }}>
                      <a
                        href={scheme.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                      >
                        Official Portal <ExternalLink size={13} />
                      </a>
                      <button
                        type="button"
                        className={`btn btn-sm ${isSaved ? 'btn-subtle' : 'btn-outline'}`}
                        onClick={() => {
                          toggleSavedScheme(scheme.id);
                          showToast(isSaved ? 'Removed from saved schemes' : 'Scheme saved!');
                        }}
                      >
                        <Bookmark size={13} /> {isSaved ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => showToast(`Reminder noted for ${scheme.name}`)}
                      >
                        <Bell size={13} /> Remind Me
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
