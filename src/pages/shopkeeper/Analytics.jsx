import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useMarketplace } from '../../context/MarketplaceContext';

function parseOrderUnits(qtyText) {
  const match = String(qtyText || '').match(/\d+/);
  return match ? Number(match[0]) : 1;
}

function formatDateLabel(isoDate) {
  if (!isoDate) return 'Recent';
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function capitalize(str) {
  const s = String(str || 'others').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Others';
}

export default function Analytics() {
  const { orders, shopProducts, rentalInquiries } = useMarketplace();

  const analytics = useMemo(() => {
    const getOrderTotal = (o) => Number(o.grandTotal || o.amount || 0);
    const totalRevenue = orders.reduce((sum, o) => sum + getOrderTotal(o), 0);
    const completedRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + getOrderTotal(o), 0);
    const pendingRevenue = orders
      .filter((o) => o.status !== 'delivered')
      .reduce((sum, o) => sum + getOrderTotal(o), 0);
    const avgOrderValue = orders.length ? Math.round(totalRevenue / orders.length) : 0;
    const totalUnitsOrdered = orders.reduce(
      (sum, o) => sum + parseOrderUnits(o.quantity),
      0
    );
    const inventoryValuation = shopProducts.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.stockQty || 0),
      0
    );

    // Group real store orders chronologically by date
    const byDate = {};
    orders.forEach((order) => {
      const key = order.date || 'Unsorted';
      if (!byDate[key]) {
        byDate[key] = {
          dateKey: key,
          label: formatDateLabel(key),
          revenue: 0,
          orders: 0,
        };
      }
      byDate[key].revenue += getOrderTotal(order);
      byDate[key].orders += 1;
    });

    const revenueSeries = Object.values(byDate).sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );

    // Compute live category breakdown from real products + real orders
    const productCategoryMap = {};
    shopProducts.forEach((p) => {
      productCategoryMap[(p.name || '').toLowerCase()] = capitalize(p.category);
    });

    const catStats = {};
    shopProducts.forEach((p) => {
      const cat = capitalize(p.category);
      if (!catStats[cat]) {
        catStats[cat] = { category: cat, unitsSold: 0, revenue: 0, stockQty: 0 };
      }
      catStats[cat].stockQty += Number(p.stockQty || 0);
    });

    orders.forEach((o) => {
      const matched = productCategoryMap[(o.product || '').toLowerCase()] || 'Other Inputs';
      if (!catStats[matched]) {
        catStats[matched] = { category: matched, unitsSold: 0, revenue: 0, stockQty: 0 };
      }
      catStats[matched].unitsSold += parseOrderUnits(o.quantity);
      catStats[matched].revenue += getOrderTotal(o);
    });

    const categoryBreakdown = Object.values(catStats).sort(
      (a, b) => b.revenue - a.revenue
    );

    return {
      totalRevenue,
      completedRevenue,
      pendingRevenue,
      avgOrderValue,
      totalUnitsOrdered,
      inventoryValuation,
      revenueSeries,
      categoryBreakdown,
    };
  }, [orders, shopProducts]);

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <div className="demo-info-banner">
          <TrendingUp size={17} aria-hidden="true" />
          <span>
            <strong>Live Store Analytics:</strong> Metrics and charts update in real time directly from your store orders, product inventory, and equipment rental requests.
          </span>
        </div>

        <div className="stats-grid">
          <div className="stat-card accent-green">
            <div className="stat-number">
              ₹{analytics.totalRevenue.toLocaleString('en-IN')}
            </div>
            <div className="stat-label">Total Order Revenue</div>
            <div className="stat-sub">
              ₹{analytics.completedRevenue.toLocaleString('en-IN')} delivered • ₹
              {analytics.pendingRevenue.toLocaleString('en-IN')} in transit/pending
            </div>
          </div>
          <div className="stat-card accent-blue">
            <div className="stat-number">{orders.length}</div>
            <div className="stat-label">Total Live Orders</div>
            <div className="stat-sub">
              {analytics.totalUnitsOrdered} units ordered • Avg ₹
              {analytics.avgOrderValue.toLocaleString('en-IN')}/order
            </div>
          </div>
          <div className="stat-card accent-amber">
            <div className="stat-number">
              ₹{analytics.inventoryValuation.toLocaleString('en-IN')}
            </div>
            <div className="stat-label">Active Stock Value</div>
            <div className="stat-sub">
              {shopProducts.length} SKUs • {rentalInquiries.length} rental requests
            </div>
          </div>
        </div>

        <div className="two-col-home-grid">
          <DashboardCard
            title="Live Order Revenue Timeline"
            subtitle="Actual ₹ revenue aggregated by order date"
          >
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.revenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDE4DA" />
                  <XAxis dataKey="label" stroke="#64748B" />
                  <YAxis stroke="#64748B" />
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Revenue']}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#1F5132"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#1F5132' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </DashboardCard>

          <DashboardCard
            title="Live Revenue by Category"
            subtitle="Calculated from live customer orders matched to shop categories"
          >
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.categoryBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDE4DA" />
                  <XAxis dataKey="category" stroke="#64748B" />
                  <YAxis stroke="#64748B" />
                  <Tooltip
                    formatter={(val, name) => [
                      name === 'revenue'
                        ? `₹${Number(val).toLocaleString('en-IN')}`
                        : val,
                      name === 'revenue' ? 'Revenue' : 'Units Sold',
                    ]}
                  />
                  <Bar dataKey="revenue" fill="#4C956C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </DashboardCard>
        </div>

        <DashboardCard
          title="Category Performance Breakdown"
          subtitle="Live units sold, sales value, and remaining stock across categories"
        >
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Units Ordered</th>
                  <th>Sales Revenue</th>
                  <th>Available Stock Qty</th>
                </tr>
              </thead>
              <tbody>
                {analytics.categoryBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '24px' }} className="post-meta">
                      No product categories or sales recorded in your store yet.
                    </td>
                  </tr>
                ) : (
                  analytics.categoryBreakdown.map((row) => (
                    <tr key={row.category}>
                      <td><strong>{row.category}</strong></td>
                      <td>{row.unitsSold}</td>
                      <td><strong>₹{row.revenue.toLocaleString('en-IN')}</strong></td>
                      <td>{row.stockQty}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
