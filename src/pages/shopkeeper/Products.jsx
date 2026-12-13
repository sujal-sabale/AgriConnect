import { useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import ProductsSection from '../../components/shopkeeper/ProductsSection';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function ShopkeeperProducts() {
  const { shopProducts, setShopProducts } = useMarketplace();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <DashboardLayout>
      <ProductsSection
        products={shopProducts}
        setProducts={setShopProducts}
        modalOpen={modalOpen}
        onOpenModal={() => setModalOpen(true)}
        onCloseModal={() => setModalOpen(false)}
      />
    </DashboardLayout>
  );
}

