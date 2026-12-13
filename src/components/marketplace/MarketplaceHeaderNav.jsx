import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, ShoppingCart, Sprout, Tractor } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';

const MARKETPLACE_TABS = [
  { to: '/marketplace', id: 'buy', label: 'Buy Agricultural Products', icon: ShoppingCart },
  { to: '/marketplace/sell-crops', id: 'sell', label: 'Sell Harvested Crops', icon: Sprout },
  { to: '/marketplace/rent-equipment', id: 'rent', label: 'Rent Equipment', icon: Tractor },
  { to: '/marketplace/orders', id: 'orders', label: 'My Orders', icon: ShoppingBag },
];

export default function MarketplaceHeaderNav({
  activeTab,
  onlyWishlist = false,
  onToggleWishlist,
}) {
  const navigate = useNavigate();
  const { catalogProducts, wishlist, cart } = useMarketplace();

  const wishlistCount = catalogProducts.filter(
    (p) => wishlist.includes(p.id) || (p.shopProductId && wishlist.includes(p.shopProductId))
  ).length;
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const handleWishlistClick = () => {
    if (typeof onToggleWishlist === 'function') {
      onToggleWishlist();
    } else {
      navigate('/marketplace?wishlist=1');
    }
  };

  return (
    <div className="marketplace-nav-block">
      <div className="marketplace-topbar">
        <div className="marketplace-topbar-actions">
          <button
            type="button"
            className={`btn btn-sm ${onlyWishlist ? 'btn-primary' : 'btn-outline'}`}
            onClick={handleWishlistClick}
            aria-pressed={onlyWishlist}
          >
            <Heart
              size={14}
              fill={onlyWishlist ? 'currentColor' : 'none'}
            />{' '}
            Wishlist ({wishlistCount})
          </button>
          <Link to="/marketplace/cart" className="btn btn-primary btn-sm">
            <ShoppingCart size={14} /> Cart ({cartCount})
          </Link>
        </div>
      </div>

      <nav className="marketplace-subnav" aria-label="Marketplace sections">
        {MARKETPLACE_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeTab;
          return (
            <Link
              key={item.id}
              to={item.to}
              className={`community-tab-btn ${isActive ? 'active' : ''}`}
            >
              <Icon size={15} /> {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
