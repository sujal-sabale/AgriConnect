import { useState } from 'react';
import { Megaphone, Pause, Play, Star, Tag, Trash2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import Modal from '../../components/Modal';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';

export default function Promotions() {
  const { promotions, addPromotion, togglePromotionStatus, deletePromotion, reviews } =
    useMarketplace();
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState('');
  const [validTill, setValidTill] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !code.trim() || !discount.trim()) {
      showToast('Complete all offer fields.', true);
      return;
    }
    try {
      await addPromotion({
        title: title.trim(),
        code: code.trim().toUpperCase(),
        discount: discount.trim(),
        validTill: validTill || '2026-12-31',
      });
      setTitle('');
      setCode('');
      setDiscount('');
      setValidTill('');
      setModalOpen(false);
      showToast('Offer published!');
    } catch (err) {
      showToast(err?.response?.data?.error || 'Could not publish offer.', true);
    }
  };

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Promotions, Offers &amp; Discounts"
          subtitle="Manage seasonal agro-input offers for local farmers"
          action={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setModalOpen(true)}
            >
              <Megaphone size={14} /> New Offer
            </button>
          }
        >
          {promotions.length === 0 ? (
            <p className="post-meta">
              No promotions created in your store yet. Click &quot;New Offer&quot; to publish a discount code.
            </p>
          ) : (
            <div className="directory-grid">
              {promotions.map((promo) => (
              <div className="directory-card" key={promo.id}>
                <div className="directory-card-top">
                  <span className="role-tag shopkeeper">
                    <Tag size={11} style={{ verticalAlign: 'middle' }} /> {promo.code}
                  </span>
                  <span
                    className={`stock-badge ${
                      promo.status === 'Active' ? 'stock-in-stock' : 'stock-low-stock'
                    }`}
                  >
                    {promo.status}
                  </span>
                </div>
                <h4 style={{ margin: '10px 0 4px 0' }}>{promo.title}</h4>
                <div style={{ fontWeight: 700, color: 'var(--primary-green)', marginBottom: '6px' }}>
                  {promo.discount}
                </div>
                <div className="post-meta">
                  Valid till: {promo.validTill} • {promo.redemptions} redemptions
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      togglePromotionStatus(promo.id);
                      showToast(
                        promo.status === 'Active'
                          ? `Paused promo ${promo.code}`
                          : `Activated promo ${promo.code}`
                      );
                    }}
                  >
                    {promo.status === 'Active' ? (
                      <>
                        <Pause size={13} /> Pause
                      </>
                    ) : (
                      <>
                        <Play size={13} /> Activate
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-subtle btn-sm"
                    onClick={() => {
                      deletePromotion(promo.id);
                      showToast(`Deleted promo ${promo.code}`);
                    }}
                    title="Delete promo"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title="Product Reviews"
          subtitle="Feedback submitted by farming customers"
        >
          {reviews.length === 0 ? (
            <p className="post-meta">No customer product reviews yet.</p>
          ) : (
            <div className="compact-list">
              {reviews.map((rev) => (
                <div className="compact-list-row" key={rev.id}>
                  <div>
                    <strong>{rev.customer}</strong> • {rev.product}
                    <div className="post-meta" style={{ marginTop: '4px' }}>{rev.comment}</div>
                    <small className="post-meta">{rev.date}</small>
                  </div>
                  <span className="role-tag shopkeeper">
                    <Star size={12} style={{ verticalAlign: 'middle' }} /> {rev.rating}.0
                  </span>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>

      <Modal
        isOpen={modalOpen}
        title="Create Offer or Discount"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Offer Title</label>
            <input
              type="text"
              placeholder="e.g., Monsoon Drip & Fertilizer Combo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="two-col-form">
            <div className="form-group">
              <label>Promo Code</label>
              <input
                type="text"
                placeholder="e.g., MONSOON10"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Discount Label</label>
              <input
                type="text"
                placeholder="e.g., 10% OFF"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label>Valid Till</label>
            <input
              type="date"
              value={validTill}
              onChange={(e) => setValidTill(e.target.value)}
            />
          </div>
          <div className="modal-actions-end">
            <button
              type="button"
              className="btn btn-subtle"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create Offer
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}

