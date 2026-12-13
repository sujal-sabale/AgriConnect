import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Package, ShoppingCart, Truck } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import Modal from '../../components/Modal';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function MyOrders() {
  const { orders } = useMarketplace();
  const [trackingOrder, setTrackingOrder] = useState(null);

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="My Orders &amp; Tracking"
          subtitle="Review agricultural input orders and dispatch progress"
          action={
            <Link to="/marketplace" className="btn btn-outline btn-sm">
              <ShoppingCart size={14} /> Marketplace
            </Link>
          }
        >
          <div className="compact-list">
            {orders.length === 0 ? (
              <div className="empty-state">
                <p style={{ marginBottom: '12px', fontWeight: 600 }}>
                  You have not placed any orders yet.
                </p>
                <Link to="/marketplace" className="btn btn-primary btn-sm">
                  <ShoppingCart size={14} /> Browse Marketplace
                </Link>
              </div>
            ) : (
              orders.map((order) => {
              const displayTotal = order.grandTotal || order.amount || 0;
              const isPaidOnline = order.paymentMethod === 'razorpay' || order.paymentStatus === 'paid';
              return (
                <div className="compact-list-row" key={order.id}>
                  <div>
                    <strong>#{order.id} — {order.product}</strong>
                    <div className="post-meta">
                      Qty: {order.quantity} • Total: ₹{displayTotal.toLocaleString('en-IN')} •{' '}
                      {order.paymentMethod === 'razorpay' ? 'Razorpay' : 'COD'} (
                      {isPaidOnline ? 'Paid' : 'Pay on Delivery'})
                      {order.invoiceNumber ? ` • ${order.invoiceNumber}` : ''} • {order.dateLabel}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className={`order-status status-${order.status}`}>{order.status}</span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setTrackingOrder(order)}
                    >
                      <Truck size={14} /> Track
                    </button>
                  </div>
                </div>
              );
            }))}
          </div>
        </DashboardCard>
      </div>

      <Modal
        isOpen={Boolean(trackingOrder)}
        title={`Order Tracking: #${trackingOrder?.id || ''}`}
        onClose={() => setTrackingOrder(null)}
      >
        {trackingOrder && (
          <div className="tracking-steps">
            <div className="tracking-step active">
              <Package size={18} />
              <div>
                <strong>Order Recorded</strong>
                <div className="post-meta">{trackingOrder.dateLabel}</div>
              </div>
            </div>
            <div
              className={`tracking-step ${
                trackingOrder.status === 'shipped' || trackingOrder.status === 'delivered'
                  ? 'active'
                  : ''
              }`}
            >
              <Truck size={18} />
              <div>
                <strong>Dispatched by Seller</strong>
                <div className="post-meta">
                  {trackingOrder.status === 'pending' ? 'Awaiting dispatch' : 'In transit'}
                </div>
              </div>
            </div>
            <div className={`tracking-step ${trackingOrder.status === 'delivered' ? 'active' : ''}`}>
              <CheckCircle2 size={18} />
              <div>
                <strong>Delivered</strong>
                <div className="post-meta">
                  {trackingOrder.status === 'delivered' ? 'Completed' : 'Pending delivery'}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}

