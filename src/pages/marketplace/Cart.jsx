import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  CreditCard,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import { getCategoryDefaultImage } from '../../data/categoryImages';

function computeDiscountFromPromo(promo, subtotal) {
  if (!promo || subtotal <= 0) return 0;
  const raw = String(promo.discount || '').trim();
  const numMatch = raw.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return 0;
  const val = Number(numMatch[1]);
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (raw.includes('%')) {
    return Math.min(subtotal, Math.round((subtotal * val) / 100));
  }
  return Math.min(subtotal, Math.round(val));
}

function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Cart() {
  const { currentUser } = useAuth();
  const {
    cart,
    updateCartQty,
    removeFromCart,
    toggleCartItemSelected,
    setAllCartSelected,
    validatePromoCode,
    placeOrder,
    startRazorpayOrder,
    verifyRazorpayPayment,
  } = useMarketplace();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [address, setAddress] = useState(currentUser?.location || '');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [submitting, setSubmitting] = useState(false);

  const isItemSelected = (item) => item.selected !== false;
  const selectedItems = cart.filter(isItemSelected);
  const allSelected = cart.length > 0 && selectedItems.length === cart.length;

  const subtotal = selectedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discountAmount = computeDiscountFromPromo(appliedPromo, subtotal);
  const taxable = Math.max(0, subtotal - discountAmount);
  const gstAmount = Math.round(taxable * 0.05);
  const grandTotal = taxable + gstAmount;

  const handleToggleItem = (id) => {
    if (appliedPromo) setAppliedPromo(null);
    toggleCartItemSelected(id);
  };

  const handleToggleAll = (checked) => {
    if (appliedPromo) setAppliedPromo(null);
    setAllCartSelected(checked);
  };

  const handleApplyPromo = async () => {
    if (selectedItems.length === 0) {
      showToast('Select at least one product to apply a promo code.', true);
      return;
    }
    if (!promoInput.trim()) {
      showToast('Enter a promo code first.', true);
      return;
    }
    setApplyingPromo(true);
    const res = await validatePromoCode(promoInput.trim(), selectedItems);
    setApplyingPromo(false);

    if (!res?.valid || !res.promotion) {
      showToast(res?.error || 'Invalid or expired promo code.', true);
      return;
    }
    setAppliedPromo(res.promotion);
    setPromoInput('');
    showToast(`Promo ${res.promotion.code} (${res.promotion.discount}) applied!`);
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      showToast('Please select at least one product from your cart to buy.', true);
      return;
    }
    if (!address.trim()) {
      showToast('Enter a delivery village or address.', true);
      return;
    }
    if (submitting) return;
    setSubmitting(true);

    try {
      if (paymentMethod === 'cod') {
        const result = await placeOrder(currentUser?.name || 'Farmer', address.trim(), {
          promoCode: appliedPromo?.code || '',
          items: selectedItems,
        });
        if (result?.orders?.length) {
          showToast(
            `Order placed (COD) for ${result.orders.length} selected product(s). Track it under My Orders.`
          );
          navigate('/marketplace/orders');
        }
        return;
      }

      const initData = await startRazorpayOrder(appliedPromo?.code || '', selectedItems);
      if (!initData?.configured) {
        showToast(
          initData?.message ||
            'Razorpay test keys are not configured yet. Please select Cash on Delivery.',
          true
        );
        setSubmitting(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        showToast('Could not load Razorpay checkout. Try Cash on Delivery.', true);
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: initData.keyId,
        amount: initData.amountPaise,
        currency: initData.currency || 'INR',
        name: 'AgriConnect Agro Store',
        description: `Order Payment (${selectedItems.length} item${selectedItems.length > 1 ? 's' : ''})`,
        order_id: initData.razorpayOrderId,
        prefill: {
          name: currentUser?.name || '',
          email: currentUser?.email || '',
          contact: currentUser?.phone || '',
        },
        theme: { color: '#1F5132' },
        handler: async (paymentResponse) => {
          try {
            const verified = await verifyRazorpayPayment(
              paymentResponse,
              address.trim(),
              appliedPromo?.code || '',
              selectedItems
            );
            showToast(
              `Payment verified! ${verified?.orders?.length || 1} order(s) confirmed.`
            );
            navigate('/marketplace/orders');
          } catch (err) {
            showToast(
              err?.response?.data?.error || 'Payment verification failed.',
              true
            );
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      });
      rzp.on('payment.failed', (resp) => {
        showToast(resp?.error?.description || 'Online payment failed.', true);
        setSubmitting(false);
      });
      rzp.open();
      return;
    } catch (err) {
      showToast(
        err?.response?.data?.error || err?.message || 'Could not place order.',
        true
      );
      setSubmitting(false);
    } finally {
      if (paymentMethod === 'cod') setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack" style={{ maxWidth: '880px' }}>
        <DashboardCard
          title="Shopping Cart &amp; Checkout"
          subtitle="Select the products you want to buy now — unselected items stay in your cart"
          action={
            <Link to="/marketplace" className="btn btn-outline btn-sm">
              <ArrowLeft size={14} /> Continue Shopping
            </Link>
          }
        >
          {cart.length === 0 ? (
            <EmptyState
              icon={ShoppingCart}
              title="Your cart is empty"
              description="Browse seeds, fertilizers, and tools in the Agricultural Marketplace."
              action={
                <Link to="/marketplace" className="btn btn-primary btn-sm">
                  Browse Products
                </Link>
              }
            />
          ) : (
            <form onSubmit={handleCheckout}>
              <div className="cart-select-bar">
                <label className="cart-select-all-label">
                  <input
                    type="checkbox"
                    className="cart-item-checkbox"
                    checked={allSelected}
                    onChange={(e) => handleToggleAll(e.target.checked)}
                  />
                  <span>
                    Select All ({selectedItems.length} of {cart.length} selected)
                  </span>
                </label>
                <span className="post-meta">
                  Selected Total: <strong>₹{subtotal.toLocaleString('en-IN')}</strong>
                </span>
              </div>

              <div className="compact-list">
                {cart.map((item) => {
                  const selected = isItemSelected(item);
                  const fallbackImg = getCategoryDefaultImage(item.category || 'fertilizers');
                  const thumbSrc = item.image || fallbackImg;
                  return (
                    <div
                      className={`cart-item ${selected ? 'selected' : 'unselected'}`}
                      key={item.id}
                    >
                      <div className="cart-item-main">
                        <input
                          type="checkbox"
                          className="cart-item-checkbox"
                          checked={selected}
                          onChange={() => handleToggleItem(item.id)}
                          aria-label={`Select ${item.name} to buy`}
                        />
                        <img
                          src={thumbSrc}
                          alt={item.name}
                          className="cart-item-thumb"
                          onError={(e) => {
                            if (e.currentTarget.src !== fallbackImg) {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = fallbackImg;
                            }
                          }}
                        />
                        <div>
                          <strong>{item.name}</strong>
                          <div className="post-meta">
                            ₹{item.price}/{item.unit || 'unit'} • {item.seller || 'AgriConnect Store'}
                          </div>
                        </div>
                      </div>

                      <div className="cart-item-controls">
                        <button
                          type="button"
                          className="cart-qty-btn"
                          onClick={() => updateCartQty(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus size={13} />
                        </button>
                        <span>{item.qty}</span>
                        <button
                          type="button"
                          className="cart-qty-btn"
                          onClick={() => updateCartQty(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus size={13} />
                        </button>
                        <strong style={{ minWidth: '72px', textAlign: 'right' }}>
                          ₹{(item.price * item.qty).toLocaleString('en-IN')}
                        </strong>
                        <button
                          type="button"
                          className="btn btn-subtle btn-sm"
                          onClick={() => {
                            if (appliedPromo) setAppliedPromo(null);
                            removeFromCart(item.id);
                          }}
                          aria-label={`Remove ${item.name} from cart`}
                          title="Remove item"
                          style={{ padding: '6px 8px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="form-group" style={{ marginTop: '18px' }}>
                <label htmlFor="cartAddress">Delivery Village / Taluka / Address</label>
                <input
                  id="cartAddress"
                  type="text"
                  placeholder="Enter delivery location..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ marginTop: '14px' }}>
                <label htmlFor="cartPromo">Promo Code (Optional)</label>
                {appliedPromo ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--status-success-bg)',
                      color: 'var(--status-success)',
                      fontWeight: 600,
                    }}
                  >
                    <span>
                      <Tag size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                      {appliedPromo.code} applied ({appliedPromo.discount})
                    </span>
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm"
                      onClick={() => setAppliedPromo(null)}
                      aria-label="Remove promo code"
                    >
                      <X size={13} /> Remove
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="cartPromo"
                      type="text"
                      placeholder="e.g. MONSOON10"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleApplyPromo}
                      disabled={applyingPromo}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {applyingPromo ? 'Checking...' : 'Apply'}
                    </button>
                  </div>
                )}
              </div>

              <div className="form-group" style={{ marginTop: '14px' }}>
                <label>Payment Method</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '12px',
                      borderRadius: '10px',
                      border: `1.5px solid ${paymentMethod === 'cod' ? 'var(--primary-green)' : 'var(--border-color)'}`,
                      background: paymentMethod === 'cod' ? 'var(--light-green)' : 'var(--bg-card)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      style={{ width: 'auto', margin: 0 }}
                    />
                    <Banknote size={18} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>Cash on Delivery</div>
                      <div className="post-meta">Pay on arrival at your farm</div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '12px',
                      borderRadius: '10px',
                      border: `1.5px solid ${paymentMethod === 'razorpay' ? 'var(--primary-green)' : 'var(--border-color)'}`,
                      background: paymentMethod === 'razorpay' ? 'var(--light-green)' : 'var(--bg-card)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="razorpay"
                      checked={paymentMethod === 'razorpay'}
                      onChange={() => setPaymentMethod('razorpay')}
                      style={{ width: 'auto', margin: 0 }}
                    />
                    <CreditCard size={18} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>Pay Online (Razorpay)</div>
                      <div className="post-meta">UPI, Cards, NetBanking</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="detail-list" style={{ margin: '16px 0' }}>
                <div className="detail-row">
                  <span>Selected Items Subtotal ({selectedItems.length})</span>
                  <span>₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="detail-row" style={{ color: 'var(--status-success)' }}>
                    <span>Promo Discount ({appliedPromo?.code})</span>
                    <span>-₹{discountAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="detail-row">
                  <span>GST (5%)</span>
                  <span>₹{gstAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="cart-summary" style={{ marginTop: '6px' }}>
                  <span>Grand Total</span>
                  <span>₹{grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={submitting || selectedItems.length === 0}
              >
                {submitting
                  ? 'Processing Order...'
                  : selectedItems.length === 0
                    ? 'Select at least 1 product to buy'
                    : paymentMethod === 'razorpay'
                      ? `Pay ₹${grandTotal.toLocaleString('en-IN')} Online (${selectedItems.length} item${selectedItems.length > 1 ? 's' : ''})`
                      : `Place Order (COD — ₹${grandTotal.toLocaleString('en-IN')})`}
              </button>
            </form>
          )}
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}
