import DashboardLayout from '../../components/DashboardLayout';
import OrdersSection from '../../components/shopkeeper/OrdersSection';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function ShopkeeperOrders() {
  const { orders, setOrders } = useMarketplace();

  return (
    <DashboardLayout>
      <OrdersSection orders={orders} setOrders={setOrders} />
    </DashboardLayout>
  );
}

