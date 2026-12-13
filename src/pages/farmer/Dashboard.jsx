import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CloudSun,
  Droplets,
  Landmark,
  MapPin,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Users,
  Wind,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useCommunity } from '../../context/CommunityContext';
import { useLanguage } from '../../context/LanguageContext';
import { GOVERNMENT_SCHEMES } from '../../data/agriToolsData';
import { weatherService } from '../../services';
import { fetchLiveMarketPrices } from '../../services/liveMarketService';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getTodayLabel() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export default function FarmerHome() {
  const { currentUser } = useAuth();
  const { posts } = useCommunity();
  const { t } = useLanguage();

  const [weatherSummary, setWeatherSummary] = useState(null);
  const [livePrices, setLivePrices] = useState([]);
  const [pricesLoading, setPricesLoading] = useState(true);
  const [greeting] = useState(getTimeGreeting);
  const [todayFormatted] = useState(getTodayLabel);
  const city = currentUser?.location?.split(',')[0]?.trim() || 'Pune';

  useEffect(() => {
    if (!weatherService.isAvailable) return;
    let cancelled = false;
    weatherService
      .fetchCurrent({ q: city })
      .then((data) => {
        if (!cancelled && data?.main) {
          setWeatherSummary({
            temp: Math.round(data.main.temp),
            condition: data.weather?.[0]?.description || 'Clear',
            humidity: data.main.humidity,
            wind: Math.round((data.wind?.speed || 0) * 3.6),
            city: data.name || city,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [city]);

  useEffect(() => {
    let cancelled = false;
    fetchLiveMarketPrices()
      .then((res) => {
        if (!cancelled) {
          setLivePrices((res.records || []).slice(0, 3));
        }
      })
      .catch(() => {
        if (!cancelled) setLivePrices([]);
      })
      .finally(() => {
        if (!cancelled) setPricesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const displayName = currentUser?.name
    ? currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1)
    : 'Farmer';

  const quickTools = [
    {
      to: '/community',
      icon: Users,
      title: t('community'),
      desc: 'Read farmer & shopkeeper updates or ask questions',
    },
    {
      to: '/farmer/market-prices',
      icon: TrendingUp,
      title: t('marketPrices'),
      desc: 'Compare daily crop rates by mandi',
    },
    {
      to: '/marketplace',
      icon: ShoppingCart,
      title: t('marketplace'),
      desc: 'Buy seeds & inputs, sell crops, or rent equipment',
    },
    {
      to: '/farmer/farming-assistant',
      icon: Sparkles,
      title: t('farmingAssistant'),
      desc: 'Ask farming questions in English, Hindi, or Marathi',
    },
  ];

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        {/* Welcome + Weather Strip */}
        <div className="home-hero-grid">
          <section className="welcome-banner-card">
            <div className="welcome-meta-row">
              <span>{todayFormatted}</span>
              <span className="welcome-loc">
                <MapPin size={14} aria-hidden="true" />
                {currentUser?.location || 'Pune, Maharashtra'}
              </span>
            </div>
            <h1>
              {greeting}, {displayName}
            </h1>
            <p>Everything you need for today — weather, mandi rates, community help, and marketplace.</p>
            <div className="welcome-actions">
              <Link to="/community" className="btn btn-primary btn-sm">
                <Users size={15} /> Open Community
              </Link>
              <Link to="/marketplace" className="btn btn-outline btn-sm">
                <ShoppingCart size={15} /> Go to Marketplace
              </Link>
            </div>
          </section>

          <section className="weather-summary-card">
            <div className="weather-summary-head">
              <div>
                <span className="summary-eyebrow">Today&apos;s Weather</span>
                <h3>{weatherSummary?.city || city}</h3>
              </div>
              <CloudSun size={28} className="weather-icon-accent" aria-hidden="true" />
            </div>

            {weatherSummary ? (
              <>
                <div className="weather-summary-temp">{weatherSummary.temp}°C</div>
                <div className="weather-summary-cond">{weatherSummary.condition}</div>
                <div className="weather-summary-metrics">
                  <span>
                    <Droplets size={14} /> {weatherSummary.humidity}% Humidity
                  </span>
                  <span>
                    <Wind size={14} /> {weatherSummary.wind} km/h
                  </span>
                </div>
              </>
            ) : (
              <p className="post-meta" style={{ margin: '10px 0' }}>
                Tap below to check field temperature, rainfall chance, and 5-day forecast.
              </p>
            )}

            <Link to="/farmer/weather" className="btn btn-outline btn-sm" style={{ width: '100%', marginTop: '12px' }}>
              Full Weather Forecast <ArrowRight size={14} />
            </Link>
          </section>
        </div>

        {/* 4 Simple Primary Cards */}
        <div className="quick-tools-grid">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link to={tool.to} key={tool.to} className="quick-tool-card">
                <div className="quick-tool-icon">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <div>
                  <h4>{tool.title}</h4>
                  <p>{tool.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* 2 Clean Summary Panels */}
        <div className="two-col-home-grid">
          <DashboardCard
            title="Latest from Community"
            action={
              <Link to="/community" className="btn btn-outline btn-sm">
                See All <ArrowRight size={14} />
              </Link>
            }
          >
            <div className="compact-list">
              {posts.slice(0, 2).map((post) => (
                <Link to="/community" className="community-preview-row" key={post.id}>
                  <div className="post-avatar" style={{ width: '36px', height: '36px', fontSize: '13px' }}>
                    {post.initials}
                  </div>
                  <div className="community-preview-body">
                    <div className="post-author-row">
                      <strong>{post.author}</strong>
                      <span className={`role-tag ${post.authorRole || 'farmer'}`}>
                        {post.authorRole === 'shopkeeper'
                          ? 'Shopkeeper'
                          : post.authorRole === 'expert'
                            ? 'Expert'
                            : 'Farmer'}
                      </span>
                    </div>
                    <p>{post.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard
            title="Live Crop Prices (Agmarknet)"
            action={
              <Link to="/farmer/market-prices" className="btn btn-outline btn-sm">
                All Prices <ArrowRight size={14} />
              </Link>
            }
          >
            <div className="compact-list">
              {pricesLoading ? (
                <div className="post-meta" style={{ padding: '10px 0' }}>
                  Fetching live Agmarknet rates...
                </div>
              ) : livePrices.length === 0 ? (
                <div className="post-meta" style={{ padding: '10px 0' }}>
                  Open Market Prices to view latest APMC feeds.
                </div>
              ) : (
                livePrices.map((row) => (
                  <div className="compact-list-row" key={row.id}>
                    <div>
                      <strong>{row.crop}</strong>
                      <div className="post-meta">
                        {row.market} {row.reportedDate ? `• ${row.reportedDate}` : ''}
                      </div>
                    </div>
                    <div className="price-cell-right">
                      <strong>₹{row.modalPrice.toLocaleString('en-IN')}/qtl</strong>
                      <span className={row.changePct >= 0 ? 'trend-up' : 'trend-down'}>
                        {row.changePct >= 0 ? `+${row.changePct}%` : `${row.changePct}%`}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </DashboardCard>
        </div>

        {/* Compact Government Schemes Link Bar */}
        <DashboardCard
          title="Government Schemes"
          subtitle={`${GOVERNMENT_SCHEMES[0].name}, ${GOVERNMENT_SCHEMES[1].name}, and more`}
          action={
            <Link to="/farmer/government-schemes" className="btn btn-outline btn-sm">
              <Landmark size={14} /> View Schemes
            </Link>
          }
        />
      </div>
    </DashboardLayout>
  );
}
