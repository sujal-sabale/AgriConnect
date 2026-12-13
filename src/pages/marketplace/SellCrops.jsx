import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, MessageSquare, Plus, ShoppingCart, Sprout, Tractor, Trash2, X } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import { readMediaForPost } from '../../data/communityPosts';

export default function SellCrops() {
  const { currentUser } = useAuth();
  const {
    cropListings,
    addCropListing,
    deleteCropListing,
    addCropInquiry,
    updateCropInquiryStatus,
  } = useMarketplace();
  const { showToast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [inquiryTarget, setInquiryTarget] = useState(null);
  const [manageCropId, setManageCropId] = useState(null);

  const [cropName, setCropName] = useState('');
  const [variety, setVariety] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [harvestDate, setHarvestDate] = useState('');
  const [location, setLocation] = useState(currentUser?.location || '');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState(null);

  const [buyerName, setBuyerName] = useState(currentUser?.name || '');
  const [buyerPhone, setBuyerPhone] = useState(currentUser?.phone || '');
  const [buyerMessage, setBuyerMessage] = useState('');

  const sellerDisplay = currentUser?.name
    ? currentUser.name.charAt(0).toUpperCase() + currentUser.name.slice(1)
    : 'Farmer';

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!cropName.trim() || !quantity.trim() || !price.trim()) {
      showToast('Enter crop name, available quantity, and expected price.', true);
      return;
    }
    const image = (await readMediaForPost(photoFile)) || 'Assets/Trending Crops/Wheat.webp';
    addCropListing({
      cropName: cropName.trim(),
      variety: variety.trim() || 'Standard Grade',
      quantity: quantity.trim(),
      price: price.trim(),
      harvestDate: harvestDate || new Date().toISOString().slice(0, 10),
      location: location.trim() || 'Maharashtra',
      sellerName: sellerDisplay,
      sellerId: currentUser?.id || null,
      image,
      description: description.trim(),
    });
    setCropName('');
    setVariety('');
    setQuantity('');
    setPrice('');
    setHarvestDate('');
    setDescription('');
    setPhotoFile(null);
    setCreateOpen(false);
    showToast('Harvested crop listed for buyer inquiries!');
  };

  const handleSendInquiry = (e) => {
    e.preventDefault();
    if (!inquiryTarget || !buyerMessage.trim()) return;
    addCropInquiry(inquiryTarget.id, {
      buyerName: buyerName.trim() || 'Interested Buyer',
      buyerPhone: buyerPhone.trim() || 'Provided upon reply',
      message: buyerMessage.trim(),
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    });
    setBuyerMessage('');
    setInquiryTarget(null);
    showToast('Inquiry submitted to the crop seller.');
  };

  const managingCrop = cropListings.find((c) => c.id === manageCropId) || null;

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <div className="marketplace-subnav">
          <Link to="/marketplace" className="community-tab-btn">
            <ShoppingCart size={15} /> Buy Products
          </Link>
          <Link to="/marketplace/sell-crops" className="community-tab-btn active">
            <Sprout size={15} /> Sell Harvested Crops
          </Link>
          <Link to="/marketplace/rent-equipment" className="community-tab-btn">
            <Tractor size={15} /> Rent Equipment
          </Link>
        </div>

        <DashboardCard
          title="Sell Harvested Crops"
          subtitle="List farm produce lots and receive direct buyer inquiries"
          action={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={14} /> List Harvested Crop
            </button>
          }
        >
          <div className="marketplace-grid">
            {cropListings.map((item) => {
              const isMine =
                Boolean(item.sellerId && currentUser?.id && String(item.sellerId) === String(currentUser.id)) ||
                item.sellerName?.trim().toLowerCase() ===
                  sellerDisplay.trim().toLowerCase();
              return (
                <div className="product-card" key={item.id}>
                  <div className="product-img">
                    <img
                      src={item.image || 'Assets/Trending Crops/Wheat.webp'}
                      alt={item.cropName}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'Assets/Trending Crops/Wheat.webp';
                      }}
                    />
                  </div>
                  <div className="product-info">
                    <span className="role-tag farmer">{item.variety}</span>
                    <h4 style={{ marginTop: '8px' }}>{item.cropName}</h4>
                    <div className="product-price">{item.price}</div>
                    <div className="product-seller">
                      Qty: {item.quantity} • Harvested: {item.harvestDate}
                    </div>
                    <div className="product-seller">
                      Seller: {item.sellerName} • {item.location}
                    </div>
                    <p className="product-description">{item.description}</p>
                    {item.inquiries?.length > 0 && (
                      <div className="post-meta" style={{ marginBottom: '8px', color: 'var(--primary-green)' }}>
                        {item.inquiries.length} buyer inquiry(ies) received
                      </div>
                    )}
                    <div className="product-actions">
                      {!isMine ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                          onClick={() => setInquiryTarget(item)}
                        >
                          <MessageSquare size={14} /> Buyer Inquiry
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => setManageCropId(item.id)}
                          >
                            <MessageSquare size={14} /> Inquiries ({item.inquiries?.length || 0})
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-sm"
                            onClick={() => {
                              deleteCropListing(item.id);
                              showToast(`Deleted ${item.cropName}.`);
                            }}
                            aria-label={`Delete ${item.cropName}`}
                            title="Delete crop listing"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </DashboardCard>
      </div>

      <Modal
        isOpen={createOpen}
        title="List Harvested Crop"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate}>
          <div className="two-col-form">
            <div className="form-group">
              <label>Crop Name</label>
              <input
                type="text"
                placeholder="e.g., Sharbati Wheat"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Variety / Grade</label>
              <input
                type="text"
                placeholder="e.g., Grade A Sun-dried"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
              />
            </div>
          </div>
          <div className="two-col-form">
            <div className="form-group">
              <label>Available Quantity</label>
              <input
                type="text"
                placeholder="e.g., 40 Quintals"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Price per kg or quintal</label>
              <input
                type="text"
                placeholder="e.g., ₹2,200 / quintal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="two-col-form">
            <div className="form-group">
              <label>Harvest Date</label>
              <input
                type="date"
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Location</label>
              <input
                type="text"
                placeholder="District, State"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Crop Photograph (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files[0] || null)}
            />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              rows="3"
              placeholder="Moisture level, packaging, pickup details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="modal-actions-end">
            <button type="button" className="btn btn-subtle" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Publish Listing
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(inquiryTarget)}
        title={`Send Inquiry: ${inquiryTarget?.cropName || ''}`}
        onClose={() => setInquiryTarget(null)}
      >
        <form onSubmit={handleSendInquiry}>
          <p className="post-meta" style={{ marginBottom: '12px' }}>
            Send a purchase inquiry directly to {inquiryTarget?.sellerName}.
          </p>
          <div className="two-col-form">
            <div className="form-group">
              <label>Your Name</label>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Contact Phone (Optional)</label>
              <input
                type="tel"
                placeholder="+91 98XXXXXXXX"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Required Quantity &amp; Message</label>
            <textarea
              rows="3"
              placeholder="Specify quantity needed and preferred pickup date..."
              value={buyerMessage}
              onChange={(e) => setBuyerMessage(e.target.value)}
              required
            />
          </div>
          <div className="modal-actions-end">
            <button type="button" className="btn btn-subtle" onClick={() => setInquiryTarget(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Submit Inquiry
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(managingCrop)}
        title={`Buyer Inquiries: ${managingCrop?.cropName || ''}`}
        onClose={() => setManageCropId(null)}
      >
        {managingCrop && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {!managingCrop.inquiries || managingCrop.inquiries.length === 0 ? (
              <p className="post-meta">No buyer inquiries received yet for this crop lot.</p>
            ) : (
              managingCrop.inquiries.map((inq) => {
                const status = inq.status || 'pending';
                return (
                  <div className="compact-list-row" key={inq.id} style={{ alignItems: 'flex-start', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '8px' }}>
                      <div>
                        <strong>{inq.buyerName}</strong>
                        <div className="post-meta">
                          {inq.buyerPhone} • {inq.date}
                        </div>
                      </div>
                      <span
                        className={`order-status ${
                          status === 'accepted'
                            ? 'status-delivered'
                            : status === 'declined'
                              ? 'status-cancelled'
                              : 'status-pending'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                    <p style={{ fontSize: '13px', margin: 0 }}>{inq.message}</p>
                    {status === 'pending' && (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            updateCropInquiryStatus(managingCrop.id, inq.id, 'accepted');
                            showToast(`Accepted inquiry from ${inq.buyerName}.`);
                          }}
                        >
                          <Check size={13} /> Accept Offer
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            updateCropInquiryStatus(managingCrop.id, inq.id, 'declined');
                            showToast(`Declined inquiry from ${inq.buyerName}.`);
                          }}
                        >
                          <X size={13} /> Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}

