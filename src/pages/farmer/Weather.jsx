import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  Gauge,
  MapPin,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { weatherService } from '../../services';

function formatSunTime(unixSeconds) {
  if (!unixSeconds) return '--:--';
  return new Date(unixSeconds * 1000).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildForecastSlices(list = []) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const hourly = list.slice(0, 8).map((item) => ({
    time: new Date(item.dt * 1000).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    }),
    temp: Math.round(item.main.temp),
    rainChance: Math.round((item.pop || 0) * 100),
    desc: item.weather?.[0]?.main || 'Clear',
  }));

  const byDay = {};
  list.forEach((item) => {
    const date = new Date(item.dt * 1000);
    const key = date.toDateString();
    const diff = Math.abs(date.getHours() - 12);
    if (!byDay[key] || diff < byDay[key].diff) {
      byDay[key] = { item, diff };
    }
  });

  const daily = Object.values(byDay).map(({ item }) => {
    const date = new Date(item.dt * 1000);
    return {
      day: days[date.getDay()],
      dateLabel: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      temp: Math.round(item.main.temp),
      rainChance: Math.round((item.pop || 0) * 100),
      condition: item.weather?.[0]?.description || 'Clear',
    };
  });

  return { hourly, daily };
}

async function fetchWeatherBundle(query) {
  const current = await weatherService.fetchCurrent(query);
  if (!current) throw new Error('Weather data unavailable');

  let hourly = [];
  let daily = [];
  const fData = await weatherService.fetchForecast(current.name);
  if (fData?.list) {
    const parsed = buildForecastSlices(fData.list);
    hourly = parsed.hourly;
    daily = parsed.daily;
  }

  return { current, hourly, daily };
}

function getAgriWeatherAdvisories(current, hourly) {
  if (!current) return [];
  const advisories = [];
  const temp = current.main?.temp || 0;
  const windKmh = (current.wind?.speed || 0) * 3.6;
  const maxRain = Math.max(0, ...hourly.map((h) => h.rainChance || 0));

  if (maxRain >= 50) {
    advisories.push({
      level: 'warning',
      text: `Rain probability reaches ${maxRain}% in upcoming hours. Postpone foliar spraying and clear field drainage channels.`,
    });
  }
  if (temp >= 37) {
    advisories.push({
      level: 'warning',
      text: `High temperature (${Math.round(temp)}°C). Schedule irrigation early morning or late evening to cut evaporation.`,
    });
  }
  if (windKmh >= 22) {
    advisories.push({
      level: 'warning',
      text: `Strong winds (~${Math.round(windKmh)} km/h). Avoid pesticide spraying to prevent spray drift.`,
    });
  }
  if (advisories.length === 0) {
    advisories.push({
      level: 'success',
      text: 'Conditions look steady for routine field inspection, fertilizer top-dressing, and scheduled irrigation.',
    });
  }
  return advisories;
}

export default function Weather() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const registeredCity =
    currentUser?.location?.split(',')?.[0]?.trim() || 'Pune';
  const [city, setCity] = useState(registeredCity);
  const [cityInput, setCityInput] = useState('');
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(Boolean(weatherService.isAvailable));
  const [error, setError] = useState(
    weatherService.isAvailable ? '' : 'Weather service is not configured on the server'
  );
  const [updatedLabel, setUpdatedLabel] = useState('');

  const runSearch = async (query, labelCity) => {
    if (!weatherService.isAvailable) {
      setError('Weather service is not configured on the server');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const next = await fetchWeatherBundle(query);
      setBundle(next);
      setCity(labelCity || next.current.name || registeredCity);
      setUpdatedLabel(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      setError(`Could not load weather forecast: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!weatherService.isAvailable) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setCity(registeredCity);
        return fetchWeatherBundle({ q: registeredCity });
      })
      .then((next) => {
        if (cancelled) return;
        setBundle(next);
        setCity(next?.current?.name || registeredCity);
        setUpdatedLabel(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
      })
      .catch((err) => {
        if (!cancelled) setError(`Could not load weather forecast: ${err.message}`);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [registeredCity]);

  const handleCitySearch = (e) => {
    e.preventDefault();
    if (!cityInput.trim()) return;
    runSearch({ q: cityInput.trim() }, cityInput.trim());
    setCityInput('');
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      showToast('Location detection is not supported in this browser.', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        runSearch(
          { lat: pos.coords.latitude, lon: pos.coords.longitude },
          'Current Location'
        );
      },
      () => {
        showToast('Unable to access location. Search your town or district manually.', true);
      }
    );
  };

  const current = bundle?.current;
  const hourly = bundle?.hourly || [];
  const daily = bundle?.daily || [];
  const advisories = getAgriWeatherAdvisories(current, hourly);
  const rainMm = current?.rain?.['1h'] ?? current?.rain?.['3h'] ?? 0;
  const topRainProb = hourly.length > 0 ? hourly[0].rainChance : 0;

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Agricultural Weather Forecast"
          subtitle={
            updatedLabel
              ? `• Last updated ${updatedLabel}`
              : 'Search any village, town, or district for field weather'
          }
          action={
            <form className="weather-search-bar" onSubmit={handleCitySearch}>
              <input
                type="text"
                placeholder="Search city or district..."
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                aria-label="City or district"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Search size={14} /> Check
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleUseLocation}
              >
                <MapPin size={14} /> My Location
              </button>
            </form>
          }
        >
          {loading ? (
            <div className="empty-state">
              <CloudSun size={28} />
              <h4>Loading live forecast for {city}...</h4>
            </div>
          ) : error || !current ? (
            <div className="error-state-box">
              <AlertTriangle size={22} />
              <div>
                <h4>Weather data currently unavailable</h4>
                <p>{error || 'Connect VITE_WEATHER_API_KEY to fetch live OpenWeatherMap data.'}</p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => runSearch(`q=${encodeURIComponent(city)}`, city)}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="weather-page-grid">
              <div className="weather-hero-panel">
                <div className="weather-hero-top">
                  <div>
                    <h2>
                      {current.name}, {current.sys?.country || 'IN'}
                    </h2>
                    <p className="weather-desc-cap">{current.weather?.[0]?.description}</p>
                  </div>
                  <div className="weather-hero-temp">{Math.round(current.main.temp)}°C</div>
                </div>

                <div className="weather-metrics-grid">
                  <div className="weather-metric-tile">
                    <Thermometer size={17} />
                    <span>Feels Like</span>
                    <strong>{Math.round(current.main.feels_like)}°C</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <Droplets size={17} />
                    <span>Humidity</span>
                    <strong>{current.main.humidity}%</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <Wind size={17} />
                    <span>Wind Speed</span>
                    <strong>{Math.round(current.wind.speed * 3.6)} km/h</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <CloudRain size={17} />
                    <span>Rain Prob.</span>
                    <strong>{topRainProb}%</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <Cloud size={17} />
                    <span>Rainfall</span>
                    <strong>{rainMm} mm</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <Gauge size={17} />
                    <span>Pressure</span>
                    <strong>{current.main.pressure} hPa</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <Sunrise size={17} />
                    <span>Sunrise</span>
                    <strong>{formatSunTime(current.sys?.sunrise)}</strong>
                  </div>
                  <div className="weather-metric-tile">
                    <Sunset size={17} />
                    <span>Sunset</span>
                    <strong>{formatSunTime(current.sys?.sunset)}</strong>
                  </div>
                </div>
              </div>

              <div className="weather-advisory-col">
                <h4>
                  <Compass size={16} /> Field Guidance &amp; Alerts
                </h4>
                <div className="compact-list">
                  {advisories.map((adv, idx) => (
                    <div key={idx} className={`alert-feed-item ${adv.level}`}>
                      <p style={{ margin: 0 }}>{adv.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DashboardCard>

        {hourly.length > 0 && (
          <DashboardCard title="Hourly Forecast (Next 24 Hours)" subtitle="3-hour intervals">
            <div className="hourly-strip">
              {hourly.map((slot, idx) => (
                <div className="hourly-card" key={idx}>
                  <span className="post-meta">{slot.time}</span>
                  <strong>{slot.temp}°C</strong>
                  <span className="rain-chip">
                    <CloudRain size={12} /> {slot.rainChance}%
                  </span>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        {daily.length > 0 && (
          <DashboardCard
            title="Multi-Day Outlook"
            subtitle="5-day forecast"
          >
            <div className="forecast-days-grid">
              {daily.map((day, idx) => (
                <div className="forecast-day-tile" key={idx}>
                  <div className="forecast-day-title">{day.day}</div>
                  <div className="post-meta">{day.dateLabel}</div>
                  <Sun size={22} className="weather-icon-accent" style={{ margin: '8px 0' }} />
                  <div className="forecast-day-temp">{day.temp}°C</div>
                  <div className="post-meta">{day.condition}</div>
                  <div className="rain-chip" style={{ marginTop: '6px' }}>
                    Rain: {day.rainChance}%
                  </div>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}
      </div>
    </DashboardLayout>
  );
}

