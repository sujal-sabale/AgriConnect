import { useState } from 'react';
import { Printer } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';

export default function Billing() {
  const { currentUser } = useAuth();
  const { orders, shopProducts } = useMarketplace();
  const { showToast } = useToast();
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id || '');

  const storeName =
    (currentUser?.shopName || '').trim() ||
    currentUser?.name ||
    'AgriConnect Agro Store';
  const storeAddress =
    (currentUser?.shopAddress || '').trim() || currentUser?.location || '';
  const storePhone = (currentUser?.phone || '').trim();
  const storeGst = (currentUser?.gstNumber || '').trim();

  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];
  const matchedProd = shopProducts.find((p) => p.name === activeOrder?.product);
  const subtotal = activeOrder?.subtotal || activeOrder?.amount || 0;
  const discountAmount = Number(activeOrder?.discountAmount || 0);
  const taxable = Math.max(0, subtotal - discountAmount);
  const gst = activeOrder?.gstAmount ?? Math.round(taxable * 0.05);
  const grandTotal = activeOrder?.grandTotal || taxable + gst;
  const invoiceNo = activeOrder?.invoiceNumber || `INV-${activeOrder?.id || '001'}`;
  const paymentMethodLabel =
    activeOrder?.paymentMethod === 'razorpay' ? 'Online (Razorpay)' : 'Cash on Delivery (COD)';
  const paymentStatusLabel =
    activeOrder?.paymentStatus === 'paid' ? 'Paid' : 'Pending Collection';

  const handlePrint = () => {
    window.print();
    showToast('Invoice ready for printing / PDF save.');
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Billing &amp; GST Invoices"
          subtitle="Generate printable GST invoices for completed and pending store orders"
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={activeOrder?.id || ''}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="compact-select"
                aria-label="Select order"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.id} — {o.customer}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={handlePrint}>
                <Printer size={14} /> Print Invoice
              </button>
            </div>
          }
        >
          {activeOrder ? (
            <div className="invoice-sheet">
              <div className="invoice-head">
                <div>
                  <h3>{storeName}</h3>
                  <p className="post-meta">
                    {invoiceNo} • Order #{activeOrder.id} • Date: {activeOrder.date}
                  </p>
                  {(storeAddress || storePhone || storeGst) && (
                    <p className="post-meta">
                      {[
                        storeAddress,
                        storePhone ? `Ph: ${storePhone}` : '',
                        storeGst ? `GSTIN: ${storeGst}` : '',
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  )}
                </div>
                <span className={`order-status status-${activeOrder.status}`}>
                  {activeOrder.status}
                </span>
              </div>

              <div className="detail-list" style={{ margin: '16px 0' }}>
                <div className="detail-row">
                  <strong>Billed To</strong>
                  <span>{activeOrder.customer}</span>
                </div>
                {activeOrder.address && (
                  <div className="detail-row">
                    <strong>Delivery Address</strong>
                    <span>{activeOrder.address}</span>
                  </div>
                )}
                <div className="detail-row">
                  <strong>Payment Method</strong>
                  <span>{paymentMethodLabel} ({paymentStatusLabel})</span>
                </div>
                <div className="detail-row">
                  <strong>Item</strong>
                  <span>{activeOrder.product}</span>
                </div>
                <div className="detail-row">
                  <strong>Quantity</strong>
                  <span>{activeOrder.quantity}</span>
                </div>
                <div className="detail-row">
                  <strong>Category</strong>
                  <span>{matchedProd?.category || 'Agricultural Input'}</span>
                </div>
                <div className="detail-row">
                  <strong>Subtotal</strong>
                  <span>₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="detail-row" style={{ color: 'var(--status-success)' }}>
                    <strong>Promo Discount {activeOrder.promoCode ? `(${activeOrder.promoCode})` : ''}</strong>
                    <span>-₹{discountAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="detail-row">
                  <strong>GST (5%)</strong>
                  <span>₹{gst.toLocaleString('en-IN')}</span>
                </div>
                <div className="detail-row">
                  <strong>Grand Total</strong>
                  <strong style={{ color: 'var(--primary-green)', fontSize: '16px' }}>
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <p className="post-meta">No orders available to invoice.</p>
          )}
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
