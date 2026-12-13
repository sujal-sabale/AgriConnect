import { useState } from 'react';
import { CheckCircle2, Download, Eye, MapPin, ShoppingBag, Truck } from 'lucide-react';
import Modal from '../Modal';
import { useToast } from '../../context/ToastContext';

function getOrderInitials(name = 'Buyer') {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AG'
  );
}

export default function OrdersSection({ orders, setOrders }) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const [detailOrder, setDetailOrder] = useState(null);
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [shippingOrder, setShippingOrder] = useState(null);

  const filteredOrders = orders.filter((o) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      o.id.toLowerCase().includes(q) ||
      o.customer.toLowerCase().includes(q) ||
      o.product.toLowerCase().includes(q) ||
      (o.address || o.region || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    const matchesDate = !dateFilter || o.date === dateFilter;
    return matchesSearch && matchesStatus && matchesDate;
  });

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const shippedCount = orders.filter((o) => o.status === 'shipped').length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const totalRevenue = orders.reduce(
    (sum, o) => sum + Number(o.grandTotal || o.amount || 0),
    0
  );

  const confirmShip = () => {
    if (!shippingOrder) return;
    setOrders((prev) =>
      prev.map((o) => (o.id === shippingOrder.id ? { ...o, status: 'shipped' } : o))
    );
    showToast(`Order #${shippingOrder.id} marked as shipped!`);
    setShippingOrder(null);
  };

  const handleExport = () => {
    const header = 'Order ID,Customer,Delivery Address,Product,Quantity,Amount,Status,Date';
    const lines = orders.map((o) =>
      [
        `#${o.id}`,
        o.customer,
        o.address || o.region || 'India',
        o.product,
        o.quantity,
        `₹${o.amount}`,
        o.status,
        o.dateLabel,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'orders.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Orders exported to CSV!');
  };

  return (
    <div className="trending-section">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <h3 className="section-heading" style={{ marginBottom: 0 }}>
          <ShoppingBag size={18} /> Order Management
        </h3>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleExport}>
          <Download size={15} /> Export CSV
        </button>
      </div>

      <div className="stats-grid products-stats-row">
        <div className="stat-card accent-amber">
          <div className="stat-number">{pendingCount}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-card accent-blue">
          <div className="stat-number">{shippedCount}</div>
          <div className="stat-label">Shipped</div>
        </div>
        <div className="stat-card accent-green">
          <div className="stat-number">{deliveredCount}</div>
          <div className="stat-label">Delivered</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">₹{totalRevenue.toLocaleString('en-IN')}</div>
          <div className="stat-label">Total Revenue</div>
        </div>
      </div>

      <div className="marketplace-filters">
        <div className="filter-row marketplace-filter-row">
          <div className="form-group">
            <input
              type="text"
              placeholder="Search orders by ID, customer, product..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="form-group">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
          <div className="form-group">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="empty-state">
          <p style={{ marginBottom: '12px', fontWeight: 600 }}>
            {orders.length === 0
              ? 'No customer orders received in your store yet.'
              : 'No orders match your filters.'}
          </p>
          {orders.length > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setDateFilter('');
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="orders-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Delivery Address</th>
                <th>Product</th>
                <th>Quantity</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => (
                <tr key={o.id}>
                  <td><strong>#{o.id}</strong></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        className="post-avatar"
                        style={{ width: '34px', height: '34px', fontSize: '13px' }}
                      >
                        {o.initials || getOrderInitials(o.customer)}
                      </div>
                      <div>
                        <p style={{ margin: 0, fontWeight: 600 }}>{o.customer}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '13px' }}>
                      <MapPin size={13} className="text-brand" aria-hidden="true" />
                      {o.address || o.region || '—'}
                    </span>
                  </td>
                  <td>{o.product}</td>
                  <td>{o.quantity}</td>
                  <td><strong>₹{o.amount.toLocaleString('en-IN')}</strong></td>
                  <td>
                    <span className={`status-badge status-${o.status}`}>
                      {o.status}
                    </span>
                  </td>
                  <td>{o.dateLabel}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {o.status === 'pending' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setShippingOrder(o)}
                        >
                          <Truck size={14} /> Ship
                        </button>
                      )}
                      {o.status === 'shipped' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-info-soft btn-sm"
                            onClick={() => setTrackingOrder(o)}
                          >
                            <MapPin size={14} /> Track
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setOrders((prev) =>
                                prev.map((ord) =>
                                  ord.id === o.id
                                    ? {
                                        ...ord,
                                        status: 'delivered',
                                        paymentStatus:
                                          ord.paymentMethod === 'cod' ? 'paid' : ord.paymentStatus,
                                      }
                                    : ord
                                )
                              );
                              showToast(`Order #${o.id} marked delivered!`);
                            }}
                          >
                            <CheckCircle2 size={14} /> Delivered
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="btn btn-subtle btn-sm"
                        onClick={() => setDetailOrder(o)}
                        title="Order Details"
                      >
                        <Eye size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Ship Confirmation Modal */}
      <Modal
        isOpen={Boolean(shippingOrder)}
        title={`Ship Order #${shippingOrder?.id || ''}`}
        onClose={() => setShippingOrder(null)}
      >
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          Mark order for <strong>{shippingOrder?.customer}</strong> ({shippingOrder?.quantity} of{' '}
          {shippingOrder?.product}) as shipped?
        </p>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '8px' }}>
          <strong>Delivery Address:</strong>{' '}
          {shippingOrder?.address || shippingOrder?.region || '—'}
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-subtle"
            onClick={() => setShippingOrder(null)}
          >
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={confirmShip}>
            Confirm Shipment
          </button>
        </div>
      </Modal>

      {/* Tracking Modal */}
      <Modal
        isOpen={Boolean(trackingOrder)}
        title={`Track Order #${trackingOrder?.id || ''}`}
        onClose={() => setTrackingOrder(null)}
      >
        {trackingOrder && (
          <div className="detail-list">
            <div className="detail-row">
              <span className="detail-label">Status</span>
              <span className="detail-value">In Transit (Shipped)</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Tracking Number</span>
              <span className="detail-value">TRK{trackingOrder.id.slice(-3)}1234</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Destination</span>
              <span className="detail-value">{trackingOrder.region || trackingOrder.address || 'India'}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Estimated Delivery</span>
              <span className="detail-value">2-3 business days</span>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setTrackingOrder(null)}
          >
            Close
          </button>
        </div>
      </Modal>

      {/* Order Details Modal */}
      <Modal
        isOpen={Boolean(detailOrder)}
        title={`Order #${detailOrder?.id || ''}`}
        onClose={() => setDetailOrder(null)}
      >
        {detailOrder && (
          <div className="detail-list">
            <div className="detail-row">
              <span className="detail-label">Customer</span>
              <span className="detail-value">{detailOrder.customer}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Delivery Address</span>
              <span className="detail-value">
                {detailOrder.address || detailOrder.region || '—'}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Product</span>
              <span className="detail-value">{detailOrder.product}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Quantity</span>
              <span className="detail-value">{detailOrder.quantity}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Amount</span>
              <span className="detail-value">
                ₹{(detailOrder.grandTotal || detailOrder.amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            {detailOrder.paymentMethod && (
              <div className="detail-row">
                <span className="detail-label">Payment</span>
                <span className="detail-value">
                  {detailOrder.paymentMethod === 'razorpay' ? 'Razorpay Online' : 'Cash on Delivery'} (
                  {detailOrder.paymentStatus || 'pending'})
                </span>
              </div>
            )}
            <div className="detail-row">
              <span className="detail-label">Status</span>
              <span className="detail-value" style={{ textTransform: 'capitalize' }}>
                {detailOrder.status}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Order Date</span>
              <span className="detail-value">{detailOrder.dateLabel}</span>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setDetailOrder(null)}
          >
            Close
          </button>
        </div>
      </Modal>
    </div>
  );
}
