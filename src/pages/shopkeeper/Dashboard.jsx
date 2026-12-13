import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  PackagePlus,
  ShoppingBag,
  Warehouse,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function ShopkeeperHome() {
  const { currentUser } = useAuth();
  const { shopProducts, orders } = useMarketplace();

  const rawDisplayName = (currentUser?.shopName || currentUser?.name || '').trim();
  const displayName = rawDisplayName
    ? rawDisplayName.charAt(0).toUpperCase() + rawDisplayName.slice(1)
    : 'Shop Owner';

  const totalRevenue = orders.reduce(
    (sum, o) => sum + Number(o.grandTotal || o.amount || 0),
    0
  );
  const pendingOrders = orders.filter((o) => o.status === 'pending').length;
  const lowStockProducts = shopProducts.filter(
    (p) =>
      Number(p.stockQty ?? 0) <= 10 ||
      p.stockStatus === 'low-stock' ||
      p.stockStatus === 'out-of-stock'
  );

  const liveSalesSeries = useMemo(() => {
    const byDate = {};
    orders.forEach((o) => {
      const key = o.date || 'Recent';
      if (!byDate[key]) {
        const dt = new Date(`${key}T00:00:00`);
        const label = Number.isNaN(dt.getTime())
          ? key
          : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        byDate[key] = { dateKey: key, day: label, revenue: 0 };
      }
      byDate[key].revenue += Number(o.grandTotal || o.amount || 0);
    });
    return Object.values(byDate).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [orders]);

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <section className="welcome-banner-card">
          <div className="welcome-meta-row">
            <span>Shopkeeper Workspace</span>
            <span className="welcome-loc">{currentUser?.location || 'Pune, Maharashtra'}</span>
          </div>
          <h1>Welcome, {displayName}</h1>
          <p>Manage your products, pack farmer orders, track stock, and reply in the community.</p>
          <div className="welcome-actions">
            <Link to="/shopkeeper/products" className="btn btn-primary btn-sm">
              <PackagePlus size={15} /> Add / Edit Products
            </Link>
            <Link to="/shopkeeper/orders" className="btn btn-outline btn-sm">
              <ShoppingBag size={15} /> Check Orders ({pendingOrders} pending)
            </Link>
            <Link to="/shopkeeper/inventory" className="btn btn-outline btn-sm">
              <Warehouse size={15} /> Update Stock
            </Link>
          </div>
        </section>

        <div className="stats-grid">
          <div className="stat-card accent-green">
            <div className="stat-number">₹{totalRevenue.toLocaleString('en-IN')}</div>
            <div className="stat-label">Total Live Store Revenue</div>
          </div>
          <div className="stat-card accent-blue">
            <div className="stat-number">{orders.length}</div>
            <div className="stat-label">Total Orders</div>
            <div className="stat-sub">{pendingOrders} pending dispatch</div>
          </div>
          <div className="stat-card accent-amber">
            <div className="stat-number">{shopProducts.length}</div>
            <div className="stat-label">Products Listed</div>
            <div className="stat-sub">{lowStockProducts.length} low stock</div>
          </div>
        </div>

        <div className="two-col-home-grid">
          <DashboardCard
            title="Recent Farmer Orders"
            action={
              <Link to="/shopkeeper/orders" className="btn btn-outline btn-sm">
                All Orders <ArrowRight size={14} />
              </Link>
            }
          >
            {orders.length === 0 ? (
              <p className="post-meta">
                No orders received yet. Farmer orders for your listed products will appear here.
              </p>
            ) : (
              <div className="compact-list">
                {orders.slice(0, 4).map((o) => (
                  <div className="compact-list-row" key={o.id}>
                    <div>
                      <strong>{o.customer}</strong>
                      <div className="post-meta">
                        {o.product} ({o.quantity})
                      </div>
                    </div>
                    <div className="price-cell-right">
                      <strong>₹{Number(o.grandTotal || o.amount || 0).toLocaleString('en-IN')}</strong>
                      <span className={`order-status status-${o.status}`}>{o.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </DashboardCard>

          <DashboardCard
            title="Live Sales Trend &amp; Stock Alerts"
            action={
              <Link to="/shopkeeper/analytics" className="btn btn-outline btn-sm">
                Analytics <ArrowRight size={14} />
              </Link>
            }
          >
            {lowStockProducts.length > 0 && (
              <div className="alert-feed-item warning" style={{ marginBottom: '12px' }}>
                <div className="alert-feed-head">
                  <AlertTriangle size={15} />
                  <strong>{lowStockProducts.length} product(s) running low:</strong>
                  <span>{lowStockProducts.map((p) => p.name).join(', ')}</span>
                </div>
              </div>
            )}
            <div style={{ width: '100%', height: 185 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={liveSalesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDE4DA" />
                  <XAxis dataKey="day" stroke="#64748B" />
                  <YAxis stroke="#64748B" />
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#1F5132"
                    fill="#E7F0E9"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </DashboardCard>
        </div>
      </div>
    </DashboardLayout>
  );
}
