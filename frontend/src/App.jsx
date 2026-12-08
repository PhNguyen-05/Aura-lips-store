import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import api from './services/api.service';
import { setAuthenticated, setAnonymous } from './store/authSlice';
import { CartProvider } from './context/CartContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

const Home = lazy(() => import('./pages/Home'));
const Shop = lazy(() => import('./pages/Shop'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const News = lazy(() => import('./pages/News'));
const ArticleDetail = lazy(() => import('./pages/ArticleDetail'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Orders = lazy(() => import('./pages/Orders'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const UserProfile = lazy(() => import('./pages/UserProfile'));
const AdminProfile = lazy(() => import('./pages/AdminProfile'));
const AdminOrders = lazy(() => import('./pages/AdminOrders'));
const AdminProducts = lazy(() => import('./pages/AdminProducts'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminReviews = lazy(() => import('./pages/AdminReviews'));
const AdminSuppliers = lazy(() => import('./pages/AdminSuppliers'));
const AdminPromotions = lazy(() => import('./pages/AdminPromotions'));
const AdminLayout = lazy(() => import('./components/AdminLayout'));

const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

function SessionBootstrap() {
    const dispatch = useDispatch();

    useEffect(() => {
        let active = true;
        api.get('/auth/profile')
            .then(({ data }) => { if (active) dispatch(setAuthenticated(data.user)); })
            .catch(() => { if (active) dispatch(setAnonymous()); });
        return () => { active = false; };
    }, [dispatch]);

    return null;
}

function AppLayout() {
    const location = useLocation();
    const isAuthPage = AUTH_PATHS.includes(location.pathname);
    const isAdminPage = location.pathname.startsWith('/admin');

    return (
        <div className={`d-flex flex-column min-vh-100 ${isAuthPage ? '' : 'aura-app'}`}>
            {!isAuthPage && !isAdminPage && <Navbar />}

            <main className="flex-grow-1">
                <Suspense fallback={<div className="d-flex min-vh-50 align-items-center justify-content-center" role="status">Đang tải trang…</div>}>
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/shop" element={<Shop key={location.search} />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/checkout" element={<Checkout />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/product/:id" element={<ProductDetail />} />
                    <Route path="/news" element={<News />} />
                    <Route path="/article/:id" element={<ArticleDetail />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route path="/profile" element={<Navigate to="/user/profile" replace />} />
                    <Route
                        path="/user/profile"
                        element={
                            <ProtectedRoute>
                                <UserProfile />
                            </ProtectedRoute>
                        }
                    />
                    <Route path="/admin" element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}>
                        <Route index element={<Navigate to="dashboard" replace />} />
                        <Route path="dashboard" element={<AdminDashboard />} />
                        <Route path="products" element={<AdminProducts />} />
                        <Route path="orders" element={<AdminOrders />} />
                        <Route path="users" element={<AdminUsers />} />
                        <Route path="reviews" element={<AdminReviews />} />
                        <Route path="suppliers" element={<AdminSuppliers />} />
                        <Route path="promotions" element={<AdminPromotions />} />
                        <Route path="profile" element={<AdminProfile />} />
                    </Route>
                </Routes>
                </Suspense>
            </main>

            {!isAuthPage && !isAdminPage && <Footer />}
        </div>
    );
}

function App() {
    return (
        <CartProvider>
            <Router>
                <SessionBootstrap />
                <AppLayout />
            </Router>
        </CartProvider>
    );
}

export default App;
