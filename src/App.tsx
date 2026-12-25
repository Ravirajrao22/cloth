import { Routes, Route, Navigate } from 'react-router-dom';
import { StorefrontLayout } from './components/layout/StorefrontLayout';
import { HomePage } from './pages/store/HomePage';
import { ShopPage } from './pages/store/ShopPage';
import { StoreProductPage } from './pages/store/StoreProductPage';
import { CartCheckoutPage } from './pages/store/CartCheckoutPage';
import { OrderConfirmPage } from './pages/store/OrderConfirmPage';
import { TrackOrderPage } from './pages/store/TrackOrderPage';
import { MyOrdersPage } from './pages/store/MyOrdersPage';

import { AppLayout } from './components/layout/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { SalePage } from './pages/SalePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductFormPage } from './pages/ProductFormPage';
import { StockInPage } from './pages/StockInPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { ReportsPage } from './pages/ReportsPage';

export default function App() {
  return (
    <Routes>
      {/* Customer Storefront */}
      <Route element={<StorefrontLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/product/:id" element={<StoreProductPage />} />
        <Route path="/cart" element={<CartCheckoutPage />} />
        <Route path="/order/:orderNo" element={<OrderConfirmPage />} />
        <Route path="/track" element={<TrackOrderPage />} />
        <Route path="/my-orders" element={<MyOrdersPage />} />
      </Route>

      {/* Staff Admin */}
      <Route path="/admin" element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="sale" element={<SalePage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/new" element={<ProductFormPage />} />
        <Route path="products/:id" element={<ProductDetailPage />} />
        <Route path="products/:id/edit" element={<ProductFormPage />} />
        <Route path="stock-in" element={<StockInPage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="reports" element={<ReportsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
