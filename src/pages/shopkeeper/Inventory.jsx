import { useState } from 'react';
import { Package, Plus } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';
import SearchBar from '../../components/common/SearchBar';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useToast } from '../../context/ToastContext';
import { getCategoryDefaultImage } from '../../data/categoryImages';

const BASE_CATEGORIES = [
  { id: 'fertilizers', label: 'Fertilizers' },
  { id: 'seeds', label: 'Seeds' },
  { id: 'pesticides', label: 'Pesticides & Crop Protection' },
  { id: 'irrigation', label: 'Irrigation Equipment' },
  { id: 'tools', label: 'Farming Tools' },
  { id: 'organic', label: 'Organic Products' },
  { id: 'others', label: 'Others' },
];

const CATEGORY_LABELS = Object.fromEntries(BASE_CATEGORIES.map((c) => [c.id, c.label]));

function formatCategoryLabel(cat = 'others') {
  if (CATEGORY_LABELS[cat]) return CATEGORY_LABELS[cat];
  return cat
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

const LOW_STOCK_THRESHOLD = 10;

function isLowStockItem(item) {
  return (
    Number(item?.stockQty ?? 0) <= LOW_STOCK_THRESHOLD ||
    item?.stockStatus === 'low-stock' ||
    item?.stockStatus === 'out-of-stock'
  );
}

function computeStatus(qty) {
  if (qty <= 0) return 'out-of-stock';
  if (qty <= LOW_STOCK_THRESHOLD) return 'low-stock';
  return 'in-stock';
}

function formatStatusLabel(status) {
  if (status === 'out-of-stock') return 'Out of Stock';
  if (status === 'low-stock') return 'Low Stock';
  return 'In Stock';
}

export default function Inventory() {
  const { currentUser } = useAuth();
  const { shopProducts, setShopProducts } = useMarketplace();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [onlyLow, setOnlyLow] = useState(false);
  const [qtyInputs, setQtyInputs] = useState({});

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('fertilizers');
  const [customCategory, setCustomCategory] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newUnit, setNewUnit] = useState('bag');
  const [newStock, setNewStock] = useState('');

  const allCategoryIds = [
    ...new Set(shopProducts.map((p) => (p.category || 'others').toLowerCase())),
  ];

  const q = search.trim().toLowerCase();
  const filteredProducts = shopProducts.filter((item) => {
    const itemCat = (item.category || 'others').toLowerCase();
    if (categoryFilter !== 'all' && itemCat !== categoryFilter) return false;
    if (onlyLow && !isLowStockItem(item)) return false;
    if (q && !item.name.toLowerCase().includes(q) && !itemCat.includes(q)) return false;
    return true;
  });

  const groupedByCategory = filteredProducts.reduce((acc, item) => {
    const key = (item.category || 'others').toLowerCase();
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const handleQtyChange = (id, value) => {
    setQtyInputs((prev) => ({ ...prev, [id]: value }));
  };

  const handleAddStock = (item) => {
    const raw = qtyInputs[item.id];
    const amount = Number(raw);
    if (!raw || Number.isNaN(amount) || amount <= 0) {
      showToast('Enter a valid quantity greater than 0.', true);
      return;
    }
    const nextQty = (item.stockQty || 0) + Math.floor(amount);
    setShopProducts((prev) =>
      prev.map((p) =>
        p.id === item.id
          ? { ...p, stockQty: nextQty, stockStatus: computeStatus(nextQty) }
          : p
      )
    );
    setQtyInputs((prev) => ({ ...prev, [item.id]: '' }));
    showToast(`Added ${Math.floor(amount)} ${item.unit}(s) to ${item.name}.`);
  };

  const handleCreateInventoryItem = (e) => {
    e.preventDefault();
    const chosenCat =
      newCategory === '__custom__'
        ? customCategory.trim().toLowerCase()
        : newCategory;
    const numericQty = Number(newStock);
    const numericPrice = Number(newPrice);

    if (
      !newName.trim() ||
      !chosenCat ||
      String(newStock).trim() === '' ||
      Number.isNaN(numericQty) ||
      numericQty < 0 ||
      Number.isNaN(numericPrice) ||
      numericPrice <= 0
    ) {
      showToast('Please enter product name, category, valid price, and opening stock.', true);
      return;
    }

    const qty = Math.floor(numericQty);
    const created = {
      id: `inv-${Date.now()}`,
      name: newName.trim(),
      category: chosenCat,
      price: numericPrice,
      unit: newUnit,
      stockQty: qty,
      stockStatus: computeStatus(qty),
      seller: (currentUser?.shopName || currentUser?.name || '').trim() || 'AgriConnect Store',
      sellerId: currentUser?.id || null,
      image: getCategoryDefaultImage(chosenCat),
      description: `${formatCategoryLabel(chosenCat)} item added from shop inventory.`,
    };

    setShopProducts((prev) => [created, ...prev]);
    setNewName('');
    setNewCategory('fertilizers');
    setCustomCategory('');
    setNewPrice('');
    setNewUnit('bag');
    setNewStock('');
    setAddOpen(false);
    showToast(`${created.name} added under ${formatCategoryLabel(chosenCat)}.`);
  };

  const lowCount = shopProducts.filter(isLowStockItem).length;

  return (
    <DashboardLayout>
      <div className="dashboard-stack">
        <DashboardCard
          title="Stock &amp; Inventory (Category-Wise)"
          subtitle="Add any shop item, organize stock by category, and enter any quantity to restock"
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search item or category..."
              />
              <button
                type="button"
                className={`btn btn-sm ${onlyLow ? 'btn-secondary' : 'btn-outline'}`}
                onClick={() => setOnlyLow((prev) => !prev)}
                aria-pressed={onlyLow}
              >
                {onlyLow ? `Showing Low Stock (${lowCount})` : `Low Stock (${lowCount})`}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setAddOpen(true)}
              >
                <Plus size={15} /> Add Item
              </button>
            </div>
          }
        >
          {/* Category Filter Pills */}
          <div className="community-filter-bar">
            <div className="community-filter-pills">
              <button
                type="button"
                className={`community-filter-btn ${categoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCategoryFilter('all')}
              >
                All Categories ({shopProducts.length})
              </button>
              {allCategoryIds.map((catId) => {
                const count = shopProducts.filter(
                  (p) => (p.category || 'others').toLowerCase() === catId
                ).length;
                return (
                  <button
                    key={catId}
                    type="button"
                    className={`community-filter-btn ${categoryFilter === catId ? 'active' : ''}`}
                    onClick={() => setCategoryFilter(catId)}
                  >
                    {formatCategoryLabel(catId)} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title={onlyLow ? 'No low stock items right now' : 'No matching stock items'}
              description={
                onlyLow
                  ? 'All products in this view have more than 10 units in stock.'
                  : 'Try another category or add a new item to your inventory.'
              }
              action={
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {(onlyLow || search.trim() || categoryFilter !== 'all') && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setOnlyLow(false);
                        setSearch('');
                        setCategoryFilter('all');
                      }}
                    >
                      Show All Stock
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setAddOpen(true)}
                  >
                    <Plus size={14} /> Add Inventory Item
                  </button>
                </div>
              }
            />
          ) : (
            <div className="dashboard-stack">
              {Object.entries(groupedByCategory).map(([catKey, items]) => (
                <section className="category-group-block" key={catKey}>
                  <div className="category-group-header">
                    <h4>{formatCategoryLabel(catKey)}</h4>
                    <span className="post-meta">{items.length} item(s)</span>
                  </div>

                  <div className="table-container desktop-only-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Price</th>
                          <th>Available Stock</th>
                          <th>Status</th>
                          <th>Quick Restock</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => (
                          <tr key={item.id}>
                            <td><strong>{item.name}</strong></td>
                            <td>₹{item.price}/{item.unit}</td>
                            <td>
                              <strong>{item.stockQty}</strong> {item.unit}(s)
                            </td>
                            <td>
                              <span className={`stock-badge stock-${item.stockStatus}`}>
                                {formatStatusLabel(item.stockStatus)}
                              </span>
                            </td>
                            <td>
                              <div className="restock-inline-form">
                                <input
                                  type="number"
                                  min="1"
                                  placeholder="Enter qty"
                                  value={qtyInputs[item.id] ?? ''}
                                  onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                  aria-label={`Quantity for ${item.name}`}
                                />
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handleAddStock(item)}
                                >
                                  <Plus size={14} /> Add
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mobile-price-cards">
                    {items.map((item) => (
                      <div className="mobile-price-card" key={item.id}>
                        <div className="mobile-price-top">
                          <div>
                            <strong>{item.name}</strong>
                            <div className="post-meta">₹{item.price}/{item.unit}</div>
                          </div>
                          <span className={`stock-badge stock-${item.stockStatus}`}>
                            {formatStatusLabel(item.stockStatus)}
                          </span>
                        </div>
                        <div style={{ margin: '8px 0', fontSize: '14px' }}>
                          Available: <strong>{item.stockQty}</strong> {item.unit}(s)
                        </div>
                        <div className="restock-inline-form">
                          <input
                            type="number"
                            min="1"
                            placeholder="Qty"
                            value={qtyInputs[item.id] ?? ''}
                            onChange={(e) => handleQtyChange(item.id, e.target.value)}
                            aria-label={`Quantity for ${item.name}`}
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleAddStock(item)}
                          >
                            <Plus size={14} /> Add
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>

      <Modal
        isOpen={addOpen}
        title="Add New Inventory Item"
        onClose={() => setAddOpen(false)}
      >
        <form onSubmit={handleCreateInventoryItem}>
          <div className="form-group">
            <label htmlFor="invName">Product Name</label>
            <input
              id="invName"
              type="text"
              placeholder="e.g., DAP 18-46-0 Fertilizer or Cotton Seeds"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
          </div>

          <div className="two-col-form">
            <div className="form-group">
              <label htmlFor="invCat">Category</label>
              <select
                id="invCat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              >
                {BASE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
                <option value="__custom__">+ Custom Category</option>
              </select>
            </div>

            {newCategory === '__custom__' ? (
              <div className="form-group">
                <label htmlFor="invCustomCat">Custom Category Name</label>
                <input
                  id="invCustomCat"
                  type="text"
                  placeholder="e.g., Micronutrients"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  required
                />
              </div>
            ) : (
              <div className="form-group">
                <label htmlFor="invUnit">Unit</label>
                <select
                  id="invUnit"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                >
                  <option value="bag">Per Bag</option>
                  <option value="kg">Per KG</option>
                  <option value="pack">Per Pack</option>
                  <option value="liter">Per Liter</option>
                  <option value="kit">Per Kit</option>
                  <option value="piece">Per Piece</option>
                  <option value="set">Per Set</option>
                </select>
              </div>
            )}
          </div>

          {newCategory === '__custom__' && (
            <div className="form-group">
              <label htmlFor="invUnitCustom">Unit</label>
              <select
                id="invUnitCustom"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
              >
                <option value="bag">Per Bag</option>
                <option value="kg">Per KG</option>
                <option value="pack">Per Pack</option>
                <option value="liter">Per Liter</option>
                <option value="kit">Per Kit</option>
                <option value="piece">Per Piece</option>
                <option value="set">Per Set</option>
              </select>
            </div>
          )}

          <div className="two-col-form">
            <div className="form-group">
              <label htmlFor="invPrice">Selling Price (₹)</label>
              <input
                id="invPrice"
                type="number"
                min="1"
                placeholder="e.g., 550"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="invStock">Opening Stock Quantity</label>
              <input
                id="invStock"
                type="number"
                min="0"
                placeholder="e.g., 40"
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="modal-actions-end">
            <button type="button" className="btn btn-subtle" onClick={() => setAddOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add to Inventory
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
