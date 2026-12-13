import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Info, ShoppingBag, ShoppingCart, Star, Tractor, Sprout } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/Modal';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import { getCategoryDefaultImage } from '../../data/categoryImages';

export default function MarketplacePage() {
  const {
    catalogProducts,
    cart,
    wishlist,
    toggleWishlist,
    addToCart,
  } = useMarketplace();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [priceRange, setPriceRange] = useState('all');
  const [location, setLocation] = useState('all');
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);

  const q = search.trim().toLowerCase();
  const filtered = catalogProducts.filter((p) => {
    if (category !== 'all' && p.category !== category) return false;
    if (
      location !== 'all' &&
      !String(p.location || '').toLowerCase().includes(location)
    ) {
      return false;
    }
    if (onlyWishlist && !wishlist.includes(p.id)) return false;
    if (priceRange === 'under-500' && p.price >= 500) return false;
    if (priceRange === '500-1000' && (p.price < 500 || p.price > 1000)) return false;
    if (priceRange === '1000-2000' && (p.price <= 1000 || p.price > 2000)) return false;
    if (priceRange === 'above-2000' && p.price <= 2000) return false;
    if (q) {
      const text = `${p.name} ${p.seller} ${p.description} ${p.category}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        {/* 3-Part Marketplace Nav */}
        <div className="marketplace-subnav">
          <Link to="/marketplace" className="community-tab-btn active">
            <ShoppingCart size={15} /> Buy Agricultural Products
          </Link>
          <Link to="/marketplace/sell-crops" className="community-tab-btn">
            <Sprout size={15} /> Sell Harvested Crops
          </Link>
          <Link to="/marketplace/rent-equipment" className="community-tab-btn">
            <Tractor size={15} /> Rent Equipment
          </Link>
          <Link to="/marketplace/orders" className="community-tab-btn">
            <ShoppingBag size={15} /> My Orders
          </Link>
          <Link to="/marketplace/cart" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
            <ShoppingCart size={14} /> Cart ({cartCount})
          </Link>
        </div>

        <DashboardCard
          title="Buy Agricultural Products"
          subtitle="Seeds, fertilizers, crop protection, tools, and drip irrigation kits from agro-dealers"
          action={
            <button
              type="button"
              className={`btn btn-sm ${onlyWishlist ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setOnlyWishlist((p) => !p)}
            >
              <Heart size={14} /> Wishlist ({wishlist.length})
            </button>
          }
        >
          <div className="filter-row" style={{ marginBottom: '18px' }}>
            <div className="form-group">
              <label>Search Products</label>
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search seeds, NPK, tools, seller..."
              />
            </div>
            <div className="form-group">
              <label htmlFor="mkCat">Category</label>
              <select
                id="mkCat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">All Categories</option>
                <option value="fertilizers">Fertilizers</option>
                <option value="seeds">Seeds</option>
                <option value="pesticides">Crop Protection Products</option>
                <option value="irrigation">Irrigation Equipment</option>
                <option value="tools">Farming Tools</option>
                <option value="machinery">Agricultural Machinery</option>
                <option value="organic">Organic Farming Products</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="mkPrice">Price Range</label>
              <select
                id="mkPrice"
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
              >
                <option value="all">Any Price</option>
                <option value="under-500">Under ₹500</option>
                <option value="500-1000">₹500 - ₹1,000</option>
                <option value="1000-2000">₹1,000 - ₹2,000</option>
                <option value="above-2000">Above ₹2,000</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="mkLoc">Location</label>
              <select
                id="mkLoc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              >
                <option value="all">All Regions</option>
                <option value="maharashtra">Maharashtra</option>
                <option value="punjab">Punjab</option>
                <option value="gujarat">Gujarat</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No matching products"
              description="Try clearing search or filter criteria."
            />
          ) : (
            <div className="marketplace-grid">
              {filtered.map((p) => {
                const isFav = wishlist.includes(p.id);
                const isOutOfStock = p.stockStatus === 'out-of-stock' || p.stockQty === 0;
                const stockLabel = isOutOfStock
                  ? 'Out of Stock'
                  : p.stockStatus === 'low-stock'
                    ? `Low Stock (${p.stockQty})`
                    : 'In Stock';
                return (
                  <div className="product-card" key={p.id}>
                    <div className="product-img">
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = getCategoryDefaultImage(p.category);
                        }}
                      />
                      <span className="stock-pill-overlay">{stockLabel}</span>
                    </div>
                    <div className="product-info">
                      <div className="product-rating-row">
                        <span className="role-tag shopkeeper">{p.category}</span>
                        <span className="rating-chip">
                          <Star size={12} fill="#D99A38" color="#D99A38" /> 4.8
                        </span>
                      </div>
                      <h4>{p.name}</h4>
                      <div className="product-price">{p.priceLabel}</div>
                      <div className="product-seller">
                        Seller: {p.seller} ({p.location})
                      </div>
                      <p className="product-description">{p.description}</p>

                      <div className="product-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                          disabled={isOutOfStock}
                          onClick={() => {
                            addToCart(p);
                            showToast(`${p.name} added to cart.`);
                          }}
                        >
                          <ShoppingCart size={14} /> {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setDetailProduct(p)}
                          aria-label={`View details for ${p.name}`}
                        >
                          <Info size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-subtle btn-sm"
                          onClick={() => {
                            toggleWishlist(p.id);
                            showToast(isFav ? 'Removed from wishlist' : 'Added to wishlist');
                          }}
                          aria-label={`Save ${p.name} to wishlist`}
                        >
                          <Heart
                            size={14}
                            fill={isFav ? '#DC2626' : 'none'}
                            color={isFav ? '#DC2626' : '#64748B'}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DashboardCard>
      </div>

      <Modal
        isOpen={Boolean(detailProduct)}
        title={detailProduct?.name || 'Product Details'}
        onClose={() => setDetailProduct(null)}
      >
        {detailProduct && (
          <div>
            <img
              src={detailProduct.image}
              alt={detailProduct.name}
              style={{ width: '100%', maxHeight: '220px', objectFit: 'cover', borderRadius: '10px', marginBottom: '12px' }}
            />
            <div className="detail-list">
              <div className="detail-row">
                <strong>Price</strong>
                <span>{detailProduct.priceLabel}</span>
              </div>
              <div className="detail-row">
                <strong>Seller</strong>
                <span>{detailProduct.seller}</span>
              </div>
              <div className="detail-row">
                <strong>Region</strong>
                <span style={{ textTransform: 'capitalize' }}>{detailProduct.location}</span>
              </div>
              <div className="detail-row">
                <strong>Availability</strong>
                <span
                  className={`stock-badge ${
                    detailProduct.stockStatus === 'out-of-stock'
                      ? 'stock-out-of-stock'
                      : detailProduct.stockStatus === 'low-stock'
                        ? 'stock-low-stock'
                        : 'stock-in-stock'
                  }`}
                >
                  {detailProduct.stockStatus === 'out-of-stock'
                    ? 'Out of Stock'
                    : detailProduct.stockStatus === 'low-stock'
                      ? `Low Stock (${detailProduct.stockQty})`
                      : 'Available'}
                </span>
              </div>
            </div>
            <p style={{ marginTop: '12px', fontSize: '14px' }}>{detailProduct.description}</p>
            <div className="modal-actions-end">
              <button
                type="button"
                className="btn btn-primary"
                disabled={detailProduct.stockStatus === 'out-of-stock'}
                onClick={() => {
                  addToCart(detailProduct);
                  setDetailProduct(null);
                  showToast(`${detailProduct.name} added to cart.`);
                }}
              >
                {detailProduct.stockStatus === 'out-of-stock' ? 'Out of Stock' : 'Add to Cart'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}

