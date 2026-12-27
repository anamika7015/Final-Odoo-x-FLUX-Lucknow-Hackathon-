import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { clearAuth, setBootstrapError, setCredentials, setInitialized, setUser } from '@/app/store';
import { api, bindAuthCallbacks, refreshAccessToken } from '@/services/api';
import { PublicLayout } from '@/layouts/PublicLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { connectSocket, disconnectSocket } from '@/services/socket';

const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/features/auth/AuthForms').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('@/features/auth/AuthForms').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/features/auth/AuthForms').then((m) => ({ default: m.ResetPasswordPage })));
const HomePage = lazy(() => import('@/features/marketplace/HomePage').then((m) => ({ default: m.HomePage })));
const MarketplacePage = lazy(() => import('@/features/marketplace/MarketplacePage').then((m) => ({ default: m.MarketplacePage })));
const EquipmentDetailPage = lazy(() => import('@/features/marketplace/EquipmentDetailPage').then((m) => ({ default: m.EquipmentDetailPage })));
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('@/features/shared/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const InfoPage = lazy(() => import('@/features/shared/InfoPage').then((m) => ({ default: m.InfoPage })));
const ContactPage = lazy(() => import('@/features/contact/ContactPage').then((m) => ({ default: m.ContactPage })));
const AboutPage = lazy(() => import('@/features/about/AboutPage').then((m) => ({ default: m.AboutPage })));
const CategoryManagementPage = lazy(() => import('@/features/shared/ManagementPages').then((m) => ({ default: m.CategoryManagementPage })));
const CouponManagementPage = lazy(() => import('@/features/shared/ManagementPages').then((m) => ({ default: m.CouponManagementPage })));
const FarmerDashboard = lazy(() => import('@/features/farmer/FarmerDashboard').then((m) => ({ default: m.FarmerDashboard })));
const FarmerBookingsPage = lazy(() => import('@/features/farmer/FarmerBookingsPage').then((m) => ({ default: m.FarmerBookingsPage })));
const FarmerFieldsPage = lazy(() => import('@/features/farmer/FarmerFieldsPage').then((m) => ({ default: m.FarmerFieldsPage })));
const FarmerProfilePage = lazy(() => import('@/features/farmer/FarmerProfilePage').then((m) => ({ default: m.FarmerProfilePage })));
const FarmerPaymentsPage = lazy(() => import('@/features/farmer/FarmerPaymentsPage').then((m) => ({ default: m.FarmerPaymentsPage })));
const FarmerTrackingPage = lazy(() => import('@/features/farmer/FarmerTrackingPage').then((m) => ({ default: m.FarmerTrackingPage })));
const OwnerDashboard = lazy(() => import('@/features/owner/OwnerDashboard').then((m) => ({ default: m.OwnerDashboard })));
const OwnerOnboardingPage = lazy(() => import('@/features/owner/OwnerOnboardingPage').then((m) => ({ default: m.OwnerOnboardingPage })));
const OwnerAddEquipmentPage = lazy(() => import('@/features/owner/OwnerEquipmentPage').then((m) => ({ default: m.OwnerAddEquipmentPage })));
const OwnerEquipmentPage = lazy(() => import('@/features/owner/OwnerEquipmentPage').then((m) => ({ default: m.OwnerEquipmentPage })));
const OwnerBookingsPage = lazy(() => import('@/features/owner/OwnerBookingsPage').then((m) => ({ default: m.OwnerBookingsPage })));
const OwnerOperatorsPage = lazy(() => import('@/features/owner/OwnerOperatorsPage').then((m) => ({ default: m.OwnerOperatorsPage })));
const OwnerEarningsPage = lazy(() => import('@/features/owner/OwnerOperationsPage').then((m) => ({ default: m.OwnerEarningsPage })));
const OwnerExpensesPage = lazy(() => import('@/features/owner/OwnerOperationsPage').then((m) => ({ default: m.OwnerExpensesPage })));
const OwnerMaintenancePage = lazy(() => import('@/features/owner/OwnerOperationsPage').then((m) => ({ default: m.OwnerMaintenancePage })));
const OperatorActiveTripPage = lazy(() => import('@/features/operator/OperatorPages').then((m) => ({ default: m.OperatorActiveTripPage })));
const OperatorDashboard = lazy(() => import('@/features/operator/OperatorPages').then((m) => ({ default: m.OperatorDashboard })));
const AdminDashboard = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminDashboard })));
const AdminEquipmentPage = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminEquipmentPage })));
const AdminOwnersPage = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminOwnersPage })));
const AdminFarmersView = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminFarmersView })));
const AdminOperatorsView = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminOperatorsView })));
const AdminBookingsView = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminBookingsView })));
const AdminPaymentsView = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminPaymentsView })));
const AdminReportsPage = lazy(() => import('@/features/admin/AdminPages').then((m) => ({ default: m.AdminReportsPage })));
const SupportTicketsPage = lazy(() => import('@/features/support/SupportPages').then((m) => ({ default: m.SupportTicketsPage })));
const CreateSupportTicketPage = lazy(() => import('@/features/support/SupportPages').then((m) => ({ default: m.CreateSupportTicketPage })));
const SupportTicketDetailPage = lazy(() => import('@/features/support/SupportPages').then((m) => ({ default: m.SupportTicketDetailPage })));
const DhartiAIWidget = lazy(() => import('@/components/dharti-ai/DhartiAIWidget').then((m) => ({ default: m.DhartiAIWidget })));

function RouteContent({ children }) {
  return <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-10" role="status">Loading page…</div>}>{children}</Suspense>;
}

export default function App() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { accessToken, user } = useSelector((state) => state.auth);

  useEffect(() => {
    bindAuthCallbacks({
      getAccessToken: () => localStorage.getItem('dar_access_token'),
      onTokenRefreshed: ({ accessToken: nextToken, user }) => {
        dispatch(setCredentials({ accessToken: nextToken, user }));
      },
      onAuthFailed: () => {
        dispatch(clearAuth());
      },
    });
  }, [dispatch]);

  useEffect(() => {
    if (!accessToken) {
      disconnectSocket();
      return undefined;
    }
    const socket = connectSocket(accessToken);
    const liveQueryKeys = [
      ['marketplace-equipment'], ['home-equipment'], ['nearby-equipment'], ['popular-equipment'],
      ['equipment-detail'], ['equipment-availability'], ['owner-equipment'], ['owner-bookings'],
      ['owner-operators'], ['owner-dashboard'], ['farmer-bookings'], ['farmer-dashboard'],
      ['notifications'], ['unread-count'], ['/admin/bookings'], ['admin-equipment'], ['admin-dashboard'],
    ];
    const refreshLiveQueries = () => liveQueryKeys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
    let pollTimer;
    const startPolling = () => {
      if (!pollTimer) pollTimer = window.setInterval(refreshLiveQueries, 12_000);
    };
    const stopPolling = () => {
      if (pollTimer) window.clearInterval(pollTimer);
      pollTimer = undefined;
    };
    if (!socket) {
      startPolling();
      return stopPolling;
    }
    const onAvailabilityUpdate = ({ equipmentId } = {}) => {
      [
        ['marketplace-equipment'],
        ['home-equipment'],
        ['nearby-equipment'],
        ['popular-equipment'],
        ['owner-equipment'],
        ['owner-bookings'],
        ['admin-equipment'],
        ['/admin/bookings'],
      ].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
      if (equipmentId) {
        queryClient.invalidateQueries({ queryKey: ['equipment-detail', equipmentId] });
        queryClient.invalidateQueries({ queryKey: ['equipment-availability', equipmentId] });
      }
    };
    const onOperatorUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ['owner-operators'] });
      queryClient.invalidateQueries({ queryKey: ['/admin/operators'] });
    };
    const onNotification = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['farmer-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['owner-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    };
    socket.on('availability:updated', onAvailabilityUpdate);
    socket.on('operator:status:updated', onOperatorUpdate);
    socket.on('notification:new', onNotification);
    socket.on('connect', stopPolling);
    socket.on('disconnect', startPolling);
    socket.on('connect_error', startPolling);
    if (!socket.connected) startPolling();
    return () => {
      socket.off('availability:updated', onAvailabilityUpdate);
      socket.off('operator:status:updated', onOperatorUpdate);
      socket.off('notification:new', onNotification);
      socket.off('connect', stopPolling);
      socket.off('disconnect', startPolling);
      socket.off('connect_error', startPolling);
      stopPolling();
    };
  }, [accessToken, queryClient]);

  useEffect(() => {
    let mounted = true;
    async function bootstrapSession() {
      if (accessToken && user) {
        dispatch(setInitialized(true));
        return;
      }
      try {
        const res = accessToken
          ? await api.get('/auth/me')
          : await refreshAccessToken();
        if (mounted) {
          if (res.data?.data?.accessToken) {
            dispatch(setCredentials({
              accessToken: res.data.data.accessToken,
              user: res.data.data.user,
            }));
          } else {
            dispatch(setUser(res.data.data.user));
          }
        }
      } catch (error) {
        if (!mounted) return;
        if (error.response?.status === 401) dispatch(clearAuth());
        else dispatch(setBootstrapError(true));
      }
    }
    bootstrapSession();
    return () => {
      mounted = false;
    };
  }, [accessToken, dispatch, user]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" richColors />
      <Routes>
        {/* Public routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<RouteContent><HomePage /></RouteContent>} />
          <Route path="/marketplace" element={<RouteContent><MarketplacePage /></RouteContent>} />
          <Route path="/equipment/:id" element={<RouteContent><EquipmentDetailPage /></RouteContent>} />
          <Route path="/about" element={<RouteContent><AboutPage /></RouteContent>} />
          <Route path="/contact" element={<RouteContent><ContactPage /></RouteContent>} />
          <Route path="/privacy" element={<RouteContent><InfoPage page="privacy" /></RouteContent>} />
          <Route path="/terms" element={<RouteContent><InfoPage page="terms" /></RouteContent>} />
          <Route path="/help" element={<RouteContent><ContactPage /></RouteContent>} />
        </Route>

        <Route path="/login" element={<RouteContent><LoginPage /></RouteContent>} />
        <Route path="/register" element={<RouteContent><RegisterPage /></RouteContent>} />
        <Route path="/forgot-password" element={<RouteContent><ForgotPasswordPage /></RouteContent>} />
        <Route path="/reset-password" element={<RouteContent><ResetPasswordPage /></RouteContent>} />

        {/* Authenticated Dashboard routes */}
        <Route
          element={
            <ProtectedRoute>
              <RouteContent><DashboardLayout /></RouteContent>
            </ProtectedRoute>
          }
        >
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/support" element={<ProtectedRoute allowedRoles={['FARMER', 'OWNER', 'SUPER_ADMIN']}><SupportTicketsPage /></ProtectedRoute>} />
          <Route path="/support/new" element={<ProtectedRoute allowedRoles={['FARMER', 'OWNER']}><CreateSupportTicketPage /></ProtectedRoute>} />
          <Route path="/support/:id" element={<ProtectedRoute allowedRoles={['FARMER', 'OWNER', 'SUPER_ADMIN']}><SupportTicketDetailPage /></ProtectedRoute>} />

          {/* Farmer */}
          <Route path="/farmer/dashboard" element={<ProtectedRoute allowedRoles={['FARMER', 'SUPER_ADMIN']}><FarmerDashboard /></ProtectedRoute>} />
          <Route path="/farmer/bookings" element={<ProtectedRoute allowedRoles={['FARMER', 'SUPER_ADMIN']}><FarmerBookingsPage /></ProtectedRoute>} />
          <Route path="/farmer/tracking" element={<ProtectedRoute allowedRoles={['FARMER', 'SUPER_ADMIN']}><FarmerTrackingPage /></ProtectedRoute>} />
          <Route path="/farmer/fields" element={<ProtectedRoute allowedRoles={['FARMER', 'SUPER_ADMIN']}><FarmerFieldsPage /></ProtectedRoute>} />
          <Route path="/farmer/payments" element={<ProtectedRoute allowedRoles={['FARMER', 'SUPER_ADMIN']}><FarmerPaymentsPage /></ProtectedRoute>} />
          <Route path="/farmer/profile" element={<ProtectedRoute allowedRoles={['FARMER', 'SUPER_ADMIN']}><FarmerProfilePage /></ProtectedRoute>} />

          {/* Rental Owner */}
          <Route path="/owner/dashboard" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerDashboard /></ProtectedRoute>} />
          <Route path="/owner/business-profile" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerOnboardingPage /></ProtectedRoute>} />
          <Route path="/owner/equipment" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerEquipmentPage /></ProtectedRoute>} />
          <Route path="/owner/equipment/new" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerAddEquipmentPage /></ProtectedRoute>} />
          <Route path="/owner/equipment/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerAddEquipmentPage /></ProtectedRoute>} />
          <Route path="/owner/categories" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><CategoryManagementPage baseUrl="/owners/categories" title="Equipment Categories" /></ProtectedRoute>} />
          <Route path="/owner/coupons" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><CouponManagementPage title="My Coupons" /></ProtectedRoute>} />
          <Route path="/owner/bookings" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerBookingsPage /></ProtectedRoute>} />
          <Route path="/owner/operators" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerOperatorsPage /></ProtectedRoute>} />
          <Route path="/owner/tracking" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><FarmerTrackingPage /></ProtectedRoute>} />
          <Route path="/owner/maintenance" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerMaintenancePage /></ProtectedRoute>} />
          <Route path="/owner/expenses" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerExpensesPage /></ProtectedRoute>} />
          <Route path="/owner/earnings" element={<ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}><OwnerEarningsPage /></ProtectedRoute>} />

          {/* Operator */}
          <Route path="/operator/dashboard" element={<ProtectedRoute allowedRoles={['OPERATOR', 'SUPER_ADMIN']}><OperatorDashboard /></ProtectedRoute>} />
          <Route path="/operator/jobs" element={<ProtectedRoute allowedRoles={['OPERATOR', 'SUPER_ADMIN']}><OperatorActiveTripPage /></ProtectedRoute>} />
          <Route path="/operator/active-trip" element={<ProtectedRoute allowedRoles={['OPERATOR', 'SUPER_ADMIN']}><OperatorActiveTripPage /></ProtectedRoute>} />
          <Route path="/operator/history" element={<ProtectedRoute allowedRoles={['OPERATOR', 'SUPER_ADMIN']}><OperatorDashboard /></ProtectedRoute>} />
          <Route path="/operator/fuel" element={<ProtectedRoute allowedRoles={['OPERATOR', 'SUPER_ADMIN']}><OperatorActiveTripPage /></ProtectedRoute>} />
          <Route path="/operator/profile" element={<ProtectedRoute allowedRoles={['OPERATOR', 'SUPER_ADMIN']}><SettingsPage /></ProtectedRoute>} />

          {/* Super Admin */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/farmers" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminFarmersView /></ProtectedRoute>} />
          <Route path="/admin/owners" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminOwnersPage /></ProtectedRoute>} />
          <Route path="/admin/verifications" element={<Navigate to="/admin/owners" replace />} />
          <Route path="/admin/operators" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminOperatorsView /></ProtectedRoute>} />
          <Route path="/admin/equipment/new" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><OwnerAddEquipmentPage /></ProtectedRoute>} />
          <Route path="/admin/equipment/:id/edit" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><OwnerAddEquipmentPage /></ProtectedRoute>} />
          <Route path="/admin/equipment" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminEquipmentPage /></ProtectedRoute>} />
          <Route path="/admin/categories" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><CategoryManagementPage baseUrl="/admin/categories" title="Global Equipment Categories" /></ProtectedRoute>} />
          <Route path="/admin/coupons" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><CouponManagementPage title="Platform Coupon Management" /></ProtectedRoute>} />
          <Route path="/admin/bookings" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminBookingsView /></ProtectedRoute>} />
          <Route path="/admin/tracking" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><FarmerTrackingPage /></ProtectedRoute>} />
          <Route path="/admin/payments" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminPaymentsView /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminReportsPage /></ProtectedRoute>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Suspense fallback={null}><DhartiAIWidget /></Suspense>
    </BrowserRouter>
  );
}
