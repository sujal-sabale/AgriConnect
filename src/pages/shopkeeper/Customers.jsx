import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import { useCommunity } from '../../context/CommunityContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function Customers() {
  const { customers, orders } = useMarketplace();
  const { profiles } = useCommunity();
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const liveCustomers = useMemo(() => {
    const byName = new Map();
    customers.forEach((c) => {
      const key = String(c.name || '').trim().toLowerCase();
      if (key) {
        byName.set(key, {
          ...c,
          orders: Number(c.orders || 0),
          totalSpent: Number(c.totalSpent || 0),
        });
      }
    });

    orders.forEach((o) => {
      const key = String(o.customer || '').trim().toLowerCase();
      if (!key) return;
      const existing = byName.get(key);
      const orderAmt = Number(o.grandTotal || o.amount || 0);
      if (!existing) {
        byName.set(key, {
          id: `cust-${key}`,
          name: o.customer,
          phone: 'Verified Buyer',
          location: o.address || o.region || 'India',
          orders: 1,
          totalSpent: orderAmt,
          lastOrder: o.product,
        });
      } else if (existing.id?.startsWith('cust-')) {
        existing.orders += 1;
        existing.totalSpent += orderAmt;
      }
    });

    const profileList = Object.values(profiles || {});
    return [...byName.values()].map((c) => {
      const matchedProfile = profileList.find(
        (p) => String(p.name || '').trim().toLowerCase() === String(c.name || '').trim().toLowerCase()
      );
      return {
        ...c,
        profileId: matchedProfile?.id || '',
      };
    });
  }, [customers, orders, profiles]);

  const q = search.trim().toLowerCase();
  const visible = liveCustomers.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q) ||
      c.lastOrder.toLowerCase().includes(q)
  );

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Farmer Customers"
          subtitle="Agricultural buyers derived from store orders and repeat customers"
          action={
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search customer or location..."
            />
          }
        >
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Location</th>
                  <th>Orders</th>
                  <th>Total Spent</th>
                  <th>Last Product</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '24px' }} className="post-meta">
                      {liveCustomers.length === 0
                        ? 'No customers yet. Customers will appear here once farmers place orders from your store.'
                        : 'No customers match your search.'}
                    </td>
                  </tr>
                ) : (
                  visible.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div className="post-meta">{c.phone}</div>
                    </td>
                    <td>{c.location}</td>
                    <td>{c.orders}</td>
                    <td><strong>₹{c.totalSpent.toLocaleString('en-IN')}</strong></td>
                    <td>{c.lastOrder}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() =>
                          navigate(
                            c.profileId
                              ? `/messages?to=${encodeURIComponent(c.profileId)}`
                              : '/messages'
                          )
                        }
                      >
                        <Mail size={14} /> Message
                      </button>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
