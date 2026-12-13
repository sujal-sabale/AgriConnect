import { useState } from 'react';
import { Edit3, Eye, Package, Plus, Trash2 } from 'lucide-react';
import Modal from '../Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getCategoryDefaultImage } from '../../data/categoryImages';
import { readMediaForPost } from '../../data/communityPosts';

function getStockStatus(qty) {
  if (qty <= 0) return 'out-of-stock';
  if (qty <= 10) return 'low-stock';
  return 'in-stock';
}

export default function ProductsSection({
  products,
  setProducts,
  modalOpen,
  onOpenModal,
  onCloseModal,
}) {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const rawName = (currentUser?.shopName || currentUser?.name || '').trim();
  const sellerName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
    : 'AgriConnect Agro Store';
  const sellerRegion =
    currentUser?.location?.split(',').pop()?.trim().toLowerCase() || 'maharashtra';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  const [editingProduct, setEditingProduct] = useState(null);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [description, setDescription] = useState('');

  const resetForm = () => {
    setEditingProduct(null);
    setName('');
    setCategory('');
    setPrice('');
    setUnit('');
    setStockQty('');
    setImageFile(null);
    setDescription('');
  };

  const openAddModal = () => {
    resetForm();
    onOpenModal();
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setUnit(product.unit);
    setStockQty(String(product.stockQty));
    setImageFile(null);
    setDescription(product.description || '');
    onOpenModal();
  };

  const handleCloseFormModal = () => {
    resetForm();
    onCloseModal();
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase());
    const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
    const matchesStock = stockFilter === 'all' || p.stockStatus === stockFilter;
    return matchesSearch && matchesCat && matchesStock;
  });

  const inStockCount = products.filter((p) => p.stockStatus === 'in-stock').length;
  const lowStockCount = products.filter((p) => p.stockStatus === 'low-stock').length;
  const outStockCount = products.filter((p) => p.stockStatus === 'out-of-stock').length;

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const numericPrice = Number(price);
    const numericQty = Number(stockQty);

    if (
      !name.trim() ||
      !category ||
      !numericPrice ||
      numericPrice <= 0 ||
      !unit ||
      String(stockQty).trim() === '' ||
      Number.isNaN(numericQty) ||
      numericQty < 0
    ) {
      showToast('Please fill in all required product fields.', true);
      return;
    }

    const uploadedImage = imageFile ? await readMediaForPost(imageFile) : null;

    if (editingProduct) {
      const updated = {
        ...editingProduct,
        name: name.trim(),
        category,
        price: numericPrice,
        unit,
        stockQty: numericQty,
        stockStatus: getStockStatus(numericQty),
        image: uploadedImage || editingProduct.image,
        description: description.trim(),
      };
      setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? updated : p)));
      handleCloseFormModal();
      showToast('Product updated & synced with Marketplace!');
      return;
    }

    const newProduct = {
      id: `product-${Date.now()}`,
      name: name.trim(),
      category,
      price: numericPrice,
      unit,
      stockQty: numericQty,
      stockStatus: getStockStatus(numericQty),
      seller: sellerName,
      sellerId: currentUser?.id || null,
      location: sellerRegion,
      image: uploadedImage || getCategoryDefaultImage(category),
      description: description.trim(),
    };

    setProducts((prev) => [newProduct, ...prev]);
    handleCloseFormModal();
    showToast('Product published to Store & Marketplace!');
  };

  const confirmDelete = () => {
    if (!deletingProduct) return;
    setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
    setDeletingProduct(null);
    showToast('Product deleted successfully!');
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
          <Package size={18} /> My Products
        </h3>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openAddModal}
        >
          <Plus size={15} /> Add Product
        </button>
      </div>

      <div className="marketplace-filters">
        <div className="filter-row marketplace-filter-row">
          <div className="form-group">
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="form-group">
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              <option value="fertilizers">Fertilizers</option>
              <option value="seeds">Seeds</option>
              <option value="pesticides">Pesticides</option>
              <option value="tools">Tools</option>
              <option value="irrigation">Irrigation Equipment</option>
              <option value="machinery">Agricultural Machinery</option>
              <option value="organic">Organic Products</option>
              <option value="others">Others</option>
            </select>
          </div>
          <div className="form-group">
            <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
              <option value="all">All Stock</option>
              <option value="in-stock">In Stock</option>
              <option value="low-stock">Low Stock</option>
              <option value="out-of-stock">Out of Stock</option>
            </select>
          </div>
        </div>
      </div>

      <div className="stats-grid products-stats-row">
        <div className="stat-card accent-green">
          <div className="stat-number">{products.length}</div>
          <div className="stat-label">Total Products</div>
        </div>
        <div className="stat-card accent-blue">
          <div className="stat-number">{inStockCount}</div>
          <div className="stat-label">In Stock</div>
        </div>
        <div className="stat-card accent-amber">
          <div className="stat-number">{lowStockCount}</div>
          <div className="stat-label">Low Stock</div>
        </div>
        <div className="stat-card accent-red">
          <div className="stat-number">{outStockCount}</div>
          <div className="stat-label">Out of Stock</div>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="empty-state">
          <p style={{ marginBottom: '12px', fontWeight: 600 }}>
            {products.length === 0
              ? 'You have not listed any products in your store yet.'
              : 'No products match your filters.'}
          </p>
          {products.length === 0 ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
              <Plus size={14} /> Add Your First Product
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setStockFilter('all');
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="product-grid" id="productsGrid">
          {filteredProducts.map((p) => {
            const badgeLabel =
              p.stockStatus === 'out-of-stock'
                ? 'OUT OF STOCK'
                : p.stockStatus === 'low-stock'
                  ? 'LOW STOCK'
                  : 'IN STOCK';
            const badgeClass =
              p.stockStatus === 'low-stock'
                ? 'stock-badge status-pending'
                : 'stock-badge status-delivered';

            return (
              <div className="product-card" key={p.id}>
                <div className="product-image">
                  {p.image ? (
                    <img
                      src={p.image}
                      alt={p.name}
                      onError={(e) => {
                        const fallback = getCategoryDefaultImage(p.category);
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />
                  ) : (
                    <Package size={32} />
                  )}
                  <span
                    className={badgeClass}
                    style={
                      p.stockStatus === 'out-of-stock'
                        ? { background: 'var(--status-danger-bg)', color: 'var(--status-danger)' }
                        : undefined
                    }
                  >
                    {badgeLabel}
                  </span>
                </div>
                <div className="product-info">
                  <h4>{p.name}</h4>
                  <div className="product-price">
                    ₹{p.price.toLocaleString('en-IN')}/{p.unit}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '13px', margin: '4px 0 8px' }}>
                    Stock:{' '}
                    <strong
                      style={{
                        color:
                          p.stockStatus === 'out-of-stock'
                            ? 'var(--status-danger)'
                            : p.stockStatus === 'low-stock'
                              ? 'var(--status-warning)'
                              : 'var(--status-success)',
                      }}
                    >
                      {p.stockQty} {p.unit}s
                    </strong>
                  </div>
                  <div style={{ marginBottom: '14px' }}>
                    <span
                      className="status-badge"
                      style={{ background: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
                    >
                      {p.category}
                    </span>
                  </div>
                  <div className="product-actions">
                    <button
                      type="button"
                      className="btn btn-info-soft btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => setViewingProduct(p)}
                    >
                      <Eye size={14} /> View
                    </button>
                    <button
                      type="button"
                      className="btn btn-warning-soft btn-sm"
                      onClick={() => openEditModal(p)}
                      title="Edit product"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      onClick={() => setDeletingProduct(p)}
                      title="Delete product"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={modalOpen}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        onClose={handleCloseFormModal}
      >
        <form onSubmit={handleSaveProduct}>
          <div className="form-group">
            <label>Product Name</label>
            <input
              type="text"
              placeholder="Enter product name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} required>
              <option value="">Select Category</option>
              <option value="fertilizers">Fertilizers</option>
              <option value="seeds">Seeds</option>
              <option value="pesticides">Pesticides</option>
              <option value="tools">Tools</option>
              <option value="irrigation">Irrigation Equipment</option>
              <option value="machinery">Agricultural Machinery</option>
              <option value="organic">Organic Products</option>
              <option value="others">Others</option>
            </select>
          </div>
          <div className="form-group">
            <label>Price (₹)</label>
            <input
              type="number"
              min="1"
              placeholder="Enter price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Unit</label>
            <select value={unit} onChange={(e) => setUnit(e.target.value)} required>
              <option value="">Select Unit</option>
              <option value="kg">Per KG</option>
              <option value="bag">Per Bag</option>
              <option value="pack">Per Pack</option>
              <option value="liter">Per Liter</option>
              <option value="piece">Per Piece</option>
              <option value="set">Per Set</option>
            </select>
          </div>
          <div className="form-group">
            <label>Stock Quantity</label>
            <input
              type="number"
              min="0"
              placeholder="Available quantity"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Product Image {editingProduct ? '(Leave blank to keep current)' : '(Optional)'}</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files[0] || null)}
            />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              rows="3"
              placeholder="Product description, benefits, usage instructions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
            <button type="button" className="btn btn-subtle" onClick={handleCloseFormModal}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editingProduct ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Product Modal */}
      <Modal
        isOpen={Boolean(viewingProduct)}
        title={viewingProduct?.name || 'Product Details'}
        onClose={() => setViewingProduct(null)}
      >
        {viewingProduct && (
          <div className="detail-list">
            <div className="detail-row">
              <span className="detail-label">Category</span>
              <span className="detail-value" style={{ textTransform: 'capitalize' }}>
                {viewingProduct.category}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Price</span>
              <span className="detail-value">
                ₹{viewingProduct.price.toLocaleString('en-IN')}/{viewingProduct.unit}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Available Stock</span>
              <span className="detail-value">
                {viewingProduct.stockQty} {viewingProduct.unit}s
              </span>
            </div>
            {viewingProduct.description && (
              <div className="detail-row">
                <span className="detail-label">Description</span>
                <span className="detail-value" style={{ maxWidth: '280px' }}>
                  {viewingProduct.description}
                </span>
              </div>
            )}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setViewingProduct(null)}
          >
            Close
          </button>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingProduct)}
        title="Delete Product"
        onClose={() => setDeletingProduct(null)}
      >
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          Are you sure you want to remove <strong>{deletingProduct?.name}</strong> from your
          inventory?
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-subtle"
            onClick={() => setDeletingProduct(null)}
          >
            Cancel
          </button>
          <button type="button" className="btn btn-danger-soft" onClick={confirmDelete}>
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
