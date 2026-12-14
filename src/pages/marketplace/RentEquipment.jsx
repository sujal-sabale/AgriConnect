import { useState } from 'react';
import { Check, Pencil, Plus, Tractor, Trash2, X } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import Modal from '../../components/Modal';
import MarketplaceHeaderNav from '../../components/marketplace/MarketplaceHeaderNav';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import { readMediaForPost } from '../../data/communityPosts';
import { getCategoryDefaultImage } from '../../data/categoryImages';

const EQUIPMENT_CATEGORIES = [
  'Tractors',
  'Harvesters',
  'Rotavators',
  'Seed Drills',
  'Sprayers',
  'Cultivators',
  'Other Machinery',
];

function formatRentalPrice(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^(₹|\$|€|£|rs\.?\s|inr\s)/i.test(raw)) return raw;
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    return `₹${Number(raw).toLocaleString('en-IN')}`;
  }
  return `₹${raw}`;
}

export default function RentEquipment() {
  const { currentUser } = useAuth();
  const {
    rentals,
    rentalInquiries,
    addEquipmentRental,
    updateEquipmentRental,
    toggleRentalAvailability,
    deleteEquipmentRental,
    addEquipmentInquiry,
    updateRentalInquiryStatus,
  } = useMarketplace();
  const { showToast } = useToast();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedRental, setSelectedRental] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [durationNote, setDurationNote] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [editingRental, setEditingRental] = useState(null);
  const [eqName, setEqName] = useState('');
  const [eqCategory, setEqCategory] = useState('Tractors');
  const [eqPrice, setEqPrice] = useState('');
  const [eqDuration, setEqDuration] = useState('Hourly or Daily');
  const [eqLocation, setEqLocation] = useState(currentUser?.location || '');
  const [eqSpecs, setEqSpecs] = useState('');
  const [eqPhoto, setEqPhoto] = useState(null);

  const isShopkeeper = currentUser?.type === 'shopkeeper';
  const rawOwner = isShopkeeper
    ? (currentUser?.shopName || currentUser?.name || '').trim()
    : (currentUser?.name || '').trim();
  const ownerDisplay = rawOwner
    ? rawOwner.charAt(0).toUpperCase() + rawOwner.slice(1)
    : 'Owner';
  const ownerRoleLabel = isShopkeeper ? 'Shopkeeper' : 'Farmer';

  const isOwnedRental = (item) => {
    if (!item) return false;
    if (item.ownerId && currentUser?.id) {
      return String(item.ownerId) === String(currentUser.id);
    }
    const itemOwner = String(item.owner || '').trim().toLowerCase();
    return (
      itemOwner === ownerDisplay.trim().toLowerCase() ||
      (currentUser?.name &&
        itemOwner === String(currentUser.name).trim().toLowerCase()) ||
      (currentUser?.email === 'shopkeeper@agriconnect.in' &&
        item.ownerRole === 'shopkeeper')
    );
  };

  const roleScopedRentals = isShopkeeper ? rentals.filter(isOwnedRental) : rentals;
  const categories = [
    ...new Set([...EQUIPMENT_CATEGORIES, ...roleScopedRentals.map((r) => r.category)]),
  ];
  const visible = roleScopedRentals.filter(
    (r) => categoryFilter === 'all' || r.category === categoryFilter
  );

  const resetRentalForm = () => {
    setEditingRental(null);
    setEqName('');
    setEqCategory('Tractors');
    setEqPrice('');
    setEqDuration('Hourly or Daily');
    setEqLocation(currentUser?.location || '');
    setEqSpecs('');
    setEqPhoto(null);
  };

  const openAddRentalModal = () => {
    resetRentalForm();
    setAddOpen(true);
  };

  const openEditRentalModal = (item) => {
    setEditingRental(item);
    setEqName(item.name || '');
    setEqCategory(item.category || 'Tractors');
    setEqPrice(item.price || '');
    setEqDuration(item.duration || 'Hourly or Daily');
    setEqLocation(item.location || currentUser?.location || '');
    setEqSpecs(item.specs || '');
    setEqPhoto(null);
    setAddOpen(true);
  };

  const closeRentalModal = () => {
    setAddOpen(false);
    resetRentalForm();
  };

  const handleAddRentalSubmit = async (e) => {
    e.preventDefault();
    if (!eqName.trim() || !eqPrice.trim()) {
      showToast('Enter equipment name and rental rate.', true);
      return;
    }
    const uploadedImage = await readMediaForPost(eqPhoto);

    const formattedPrice = formatRentalPrice(eqPrice);

    if (editingRental) {
      updateEquipmentRental(editingRental.id, {
        name: eqName.trim(),
        category: eqCategory,
        price: formattedPrice,
        duration: eqDuration,
        location: eqLocation.trim() || 'India',
        specs: eqSpecs.trim() || 'Available for seasonal farm rental on inquiry.',
        ...(uploadedImage ? { image: uploadedImage } : {}),
      });
      closeRentalModal();
      showToast('Equipment details updated!');
      return;
    }

    const image = uploadedImage || getCategoryDefaultImage(eqCategory);

    addEquipmentRental({
      name: eqName.trim(),
      category: eqCategory,
      price: formattedPrice,
      duration: eqDuration,
      owner: ownerDisplay,
      ownerId: currentUser?.id || null,
      ownerRole: currentUser?.type || 'farmer',
      location: eqLocation.trim() || 'India',
      image,
      specs: eqSpecs.trim() || 'Available for seasonal farm rental on inquiry.',
    });

    closeRentalModal();
    showToast('Equipment listed for rent!');
  };

  const handleInquirySubmit = (e) => {
    e.preventDefault();
    if (!selectedRental) return;
    addEquipmentInquiry(selectedRental.id, {
      requester: ownerDisplay,
      owner: selectedRental.owner,
      equipmentName: selectedRental.name,
      startDate: startDate || 'Flexible',
      durationNote: durationNote.trim() || '1 Day',
    });
    setStartDate('');
    setDurationNote('');
    setSelectedRental(null);
    showToast('Booking inquiry sent to equipment owner!');
  };

  const incomingRequests = rentalInquiries.filter(
    (req) =>
      Boolean(
        req.ownerId && currentUser?.id && String(req.ownerId) === String(currentUser.id)
      ) ||
      (!req.ownerId &&
        (req.owner?.trim().toLowerCase() === ownerDisplay.trim().toLowerCase() ||
          (currentUser?.name &&
            req.owner?.trim().toLowerCase() ===
              String(currentUser.name).trim().toLowerCase())))
  );

  const mySubmittedInquiries = rentalInquiries.filter(
    (req) =>
      Boolean(
        req.requesterId &&
          currentUser?.id &&
          String(req.requesterId) === String(currentUser.id)
      ) ||
      req.requester?.trim().toLowerCase() === ownerDisplay.trim().toLowerCase()
  );

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        {!isShopkeeper && <MarketplaceHeaderNav activeTab="rent" />}

        <DashboardCard
          title={isShopkeeper ? 'My Listed Rental Equipment' : 'Rent Agricultural Equipment'}
          subtitle={
            isShopkeeper
              ? 'Manage farm machinery your store offers for rent and respond to farmer booking requests'
              : 'Browse farm machinery to rent, or list your own equipment for nearby growers'
          }
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="compact-select"
                aria-label="Filter equipment category"
              >
                <option value="all">All Equipment</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openAddRentalModal}
              >
                <Plus size={14} /> List Equipment for Rent
              </button>
            </div>
          }
        >
          {visible.length === 0 ? (
            <div className="empty-state">
              <p style={{ marginBottom: '12px', fontWeight: 600 }}>
                {isShopkeeper
                  ? 'You have not listed any equipment for rent yet.'
                  : 'No rental equipment matches this category.'}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openAddRentalModal}
              >
                <Plus size={14} /> List Equipment for Rent
              </button>
            </div>
          ) : (
            <div className="marketplace-grid">
              {visible.map((item) => {
                const isMine = isOwnedRental(item);
                return (
                <div className="product-card" key={item.id}>
                  <div className="product-img">
                    <img
                      src={item.image || getCategoryDefaultImage(item.category || 'Irrigation Equipment')}
                      alt={item.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getCategoryDefaultImage(
                          item.category || 'Irrigation Equipment'
                        );
                      }}
                    />
                    <span className="stock-pill-overlay">{item.availability}</span>
                  </div>
                  <div className="product-info">
                    <div className="product-rating-row">
                      <span className="role-tag farmer">{item.category}</span>
                      {item.ownerRole && (
                        <span className={`role-tag ${item.ownerRole}`}>
                          {item.ownerRole === 'shopkeeper' ? 'Shopkeeper' : 'Farmer'}
                        </span>
                      )}
                    </div>
                    <h4>{item.name}</h4>
                    <div className="product-price">{formatRentalPrice(item.price)}</div>
                    <div className="product-seller">{item.duration}</div>
                    <div className="product-seller">
                      Owner: {item.owner} • {item.location}
                    </div>
                    <p className="product-description">{item.specs}</p>

                    <div className="product-actions">
                      {!isMine ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                          disabled={item.availability !== 'Available'}
                          onClick={() => setSelectedRental(item)}
                        >
                          <Tractor size={14} /> Send Booking Inquiry
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => {
                              toggleRentalAvailability(item.id);
                              showToast('Updated availability.');
                            }}
                          >
                            {item.availability === 'Available' ? 'Mark Unavailable' : 'Mark Available'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditRentalModal(item)}
                            aria-label={`Edit ${item.name}`}
                            title="Edit equipment"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-soft btn-sm"
                            onClick={() => {
                              deleteEquipmentRental(item.id);
                              showToast(`Deleted ${item.name}.`);
                            }}
                            aria-label={`Delete ${item.name}`}
                            title="Delete equipment"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}

          {incomingRequests.length > 0 && (
            <div style={{ marginTop: '22px' }}>
              <h4 style={{ marginBottom: '10px' }}>Incoming Booking Requests (Your Equipment)</h4>
              <div className="compact-list">
                {incomingRequests.map((req) => {
                  const status = req.status || 'pending';
                  return (
                    <div className="compact-list-row" key={`in-${req.id}`}>
                      <span>
                        <strong>{req.equipmentName}</strong> • Requested by {req.requester} ({req.startDate}, {req.durationNote})
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span
                          className={`order-status ${
                            status === 'confirmed'
                              ? 'status-delivered'
                              : status === 'declined'
                                ? 'status-cancelled'
                                : 'status-pending'
                          }`}
                        >
                          {status}
                        </span>
                        {status === 'pending' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                updateRentalInquiryStatus(req.id, 'confirmed');
                                showToast(`Confirmed booking for ${req.equipmentName}.`);
                              }}
                            >
                              <Check size={13} /> Confirm
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                updateRentalInquiryStatus(req.id, 'declined');
                                showToast(`Declined booking for ${req.equipmentName}.`);
                              }}
                            >
                              <X size={13} /> Decline
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!isShopkeeper && mySubmittedInquiries.length > 0 && (
            <div style={{ marginTop: '22px' }}>
              <h4 style={{ marginBottom: '10px' }}>Submitted Rental Inquiries</h4>
              <div className="compact-list">
                {mySubmittedInquiries.map((req) => {
                  const status = req.status || 'pending';
                  return (
                    <div className="compact-list-row" key={req.id}>
                      <span>
                        <strong>{req.equipmentName}</strong> • Preferred Date: {req.startDate} ({req.durationNote})
                      </span>
                      <span
                        className={`order-status ${
                          status === 'confirmed'
                            ? 'status-delivered'
                            : status === 'declined'
                              ? 'status-cancelled'
                              : 'status-pending'
                        }`}
                      >
                        {status === 'confirmed'
                          ? 'Confirmed'
                          : status === 'declined'
                            ? 'Declined'
                            : 'Inquiry Sent'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </DashboardCard>
      </div>

      {/* Add / Edit Equipment for Rent Modal */}
      <Modal
        isOpen={addOpen}
        title={
          editingRental
            ? 'Edit Rental Equipment'
            : `List Equipment for Rent (${ownerRoleLabel})`
        }
        onClose={closeRentalModal}
      >
        <form onSubmit={handleAddRentalSubmit}>
          <div className="two-col-form">
            <div className="form-group">
              <label htmlFor="rentEqName">Equipment Name</label>
              <input
                id="rentEqName"
                type="text"
                placeholder="e.g., 45 HP Tractor or Boom Sprayer"
                value={eqName}
                onChange={(e) => setEqName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="rentEqCat">Category</label>
              <select
                id="rentEqCat"
                value={eqCategory}
                onChange={(e) => setEqCategory(e.target.value)}
              >
                {[...new Set([...EQUIPMENT_CATEGORIES, ...(eqCategory ? [eqCategory] : [])])].map(
                  (c) => (
                    <option key={c} value={c}>{c}</option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="two-col-form">
            <div className="form-group">
              <label htmlFor="rentEqPrice">Rental Price (₹)</label>
              <input
                id="rentEqPrice"
                type="text"
                placeholder="e.g., 800 / hour or 1,500 / day"
                value={eqPrice}
                onChange={(e) => setEqPrice(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="rentEqDur">Rental Duration</label>
              <select
                id="rentEqDur"
                value={eqDuration}
                onChange={(e) => setEqDuration(e.target.value)}
              >
                <option value="Hourly">Hourly</option>
                <option value="Daily">Daily</option>
                <option value="Hourly or Daily">Hourly or Daily</option>
                <option value="Weekly">Weekly</option>
              </select>
            </div>
          </div>

          <div className="two-col-form">
            <div className="form-group">
              <label htmlFor="rentEqLoc">Location</label>
              <input
                id="rentEqLoc"
                type="text"
                placeholder="Village, District, State"
                value={eqLocation}
                onChange={(e) => setEqLocation(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="rentEqImg">
                {editingRental ? 'Change Photo (Optional)' : 'Equipment Photo (Optional)'}
              </label>
              <input
                id="rentEqImg"
                type="file"
                accept="image/*"
                onChange={(e) => setEqPhoto(e.target.files[0] || null)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="rentEqSpecs">Details &amp; Terms (Operator / Fuel)</label>
            <textarea
              id="rentEqSpecs"
              rows="3"
              placeholder="Mention horsepower, attachments included, or fuel/operator terms..."
              value={eqSpecs}
              onChange={(e) => setEqSpecs(e.target.value)}
            />
          </div>

          <div className="modal-actions-end">
            <button type="button" className="btn btn-subtle" onClick={closeRentalModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editingRental ? 'Save Changes' : 'Publish Rental Listing'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Send Booking Inquiry Modal */}
      <Modal
        isOpen={Boolean(selectedRental)}
        title={`Booking Inquiry: ${selectedRental?.name || ''}`}
        onClose={() => setSelectedRental(null)}
      >
        <form onSubmit={handleInquirySubmit}>
          <p className="post-meta" style={{ marginBottom: '12px' }}>
            Owner: {selectedRental?.owner} ({selectedRental?.location}). This sends an inquiry only—no payment is charged.
          </p>
          <div className="form-group">
            <label>Preferred Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Duration &amp; Acreage Details</label>
            <input
              type="text"
              placeholder="e.g., 4 hours for 3 acres wheat field"
              value={durationNote}
              onChange={(e) => setDurationNote(e.target.value)}
              required
            />
          </div>
          <div className="modal-actions-end">
            <button type="button" className="btn btn-subtle" onClick={() => setSelectedRental(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Submit Inquiry
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
