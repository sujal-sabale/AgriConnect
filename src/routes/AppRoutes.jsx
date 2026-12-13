import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute';
import LoadingSkeleton from '../components/common/LoadingSkeleton';

const Login = lazy(() => import('../pages/auth/Login'));
const Register = lazy(() => import('../pages/auth/Register'));

const FarmerHome = lazy(() => import('../pages/farmer/Dashboard'));
const Weather = lazy(() => import('../pages/farmer/Weather'));
const MarketPrices = lazy(() => import('../pages/farmer/MarketPrices'));
const FarmingAssistant = lazy(() => import('../pages/farmer/FarmingAssistant'));
const GovernmentSchemes = lazy(() => import('../pages/farmer/GovernmentSchemes'));

const ShopkeeperHome = lazy(() => import('../pages/shopkeeper/Dashboard'));
const ShopkeeperProducts = lazy(() => import('../pages/shopkeeper/Products'));
const ShopkeeperInventory = lazy(() => import('../pages/shopkeeper/Inventory'));
const ShopkeeperOrders = lazy(() => import('../pages/shopkeeper/Orders'));
const ShopkeeperCustomers = lazy(() => import('../pages/shopkeeper/Customers'));
const ShopkeeperAnalytics = lazy(() => import('../pages/shopkeeper/Analytics'));
const ShopkeeperBilling = lazy(() => import('../pages/shopkeeper/Billing'));
const ShopkeeperPromotions = lazy(() => import('../pages/shopkeeper/Promotions'));

const Community = lazy(() => import('../pages/community/Community'));
const Network = lazy(() => import('../pages/community/Network'));
const Groups = lazy(() => import('../pages/community/Groups'));
const SavedPosts = lazy(() => import('../pages/community/SavedPosts'));

const MarketplacePage = lazy(() => import('../pages/marketplace/Marketplace'));
const SellCrops = lazy(() => import('../pages/marketplace/SellCrops'));
const RentEquipment = lazy(() => import('../pages/marketplace/RentEquipment'));
const Cart = lazy(() => import('../pages/marketplace/Cart'));
const MyOrders = lazy(() => import('../pages/marketplace/MyOrders'));

const Messages = lazy(() => import('../pages/shared/Messages'));
const Notifications = lazy(() => import('../pages/shared/Notifications'));
const Profile = lazy(() => import('../pages/shared/Profile'));
const Settings = lazy(() => import('../pages/shared/Settings'));
const Help = lazy(() => import('../pages/shared/Help'));

function PageFallback() {
  return (
    <div style={{ padding: '24px', maxWidth: '1000px', margin: '0 auto' }}>
      <LoadingSkeleton rows={3} />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Farmer Routes */}
        <Route
          path="/farmer"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <FarmerHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/weather"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <Weather />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/market-prices"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <MarketPrices />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/farming-assistant"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <FarmingAssistant />
            </ProtectedRoute>
          }
        />
        <Route
          path="/farmer/government-schemes"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <GovernmentSchemes />
            </ProtectedRoute>
          }
        />

        {/* Shopkeeper Routes */}
        <Route
          path="/shopkeeper"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/products"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperProducts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/inventory"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperInventory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/orders"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/customers"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperCustomers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/analytics"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperAnalytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/billing"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperBilling />
            </ProtectedRoute>
          }
        />
        <Route
          path="/shopkeeper/promotions"
          element={
            <ProtectedRoute allowedRoles={['shopkeeper']}>
              <ShopkeeperPromotions />
            </ProtectedRoute>
          }
        />

        {/* Unified Community, Network, Messaging & Marketplace (Shared Across Both Roles) */}
        <Route
          path="/community"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Community />
            </ProtectedRoute>
          }
        />
        <Route
          path="/community/network"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Network />
            </ProtectedRoute>
          }
        />
        <Route
          path="/community/groups"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Groups />
            </ProtectedRoute>
          }
        />
        <Route
          path="/community/saved"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <SavedPosts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/messages"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Messages />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Notifications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile/:id"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <MarketplacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace/sell-crops"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <SellCrops />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace/rent-equipment"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <RentEquipment />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace/cart"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <Cart />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace/orders"
          element={
            <ProtectedRoute allowedRoles={['farmer']}>
              <MyOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Settings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/help"
          element={
            <ProtectedRoute allowedRoles={['farmer', 'shopkeeper']}>
              <Help />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}

