import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'sonner';
import { clearAuth, setCredentials, setInitialized, setUser } from '@/app/store';
import { api, bindAuthCallbacks } from '@/services/api';
import { PublicLayout } from '@/layouts/PublicLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

import { LoginPage } from '@/features/auth/LoginPage';
import { HomePage } from '@/features/marketplace/HomePage';
import { MarketplacePage } from '@/features/marketplace/MarketplacePage';
import { EquipmentDetailPage } from '@/features/marketplace/EquipmentDetailPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { SettingsPage } from '@/features/shared/SettingsPage';

import { FarmerDashboard } from '@/features/farmer/FarmerDashboard';
import { FarmerBookingsPage } from '@/features/farmer/FarmerBookingsPage';
import { FarmerFieldsPage } from '@/features/farmer/FarmerFieldsPage';
import { FarmerProfilePage } from '@/features/farmer/FarmerProfilePage';
import { FarmerPaymentsPage } from '@/features/farmer/FarmerPaymentsPage';
import { FarmerTrackingPage } from '@/features/farmer/FarmerTrackingPage';

import { OwnerDashboard } from '@/features/owner/OwnerDashboard';
import { OwnerOnboardingPage } from '@/features/owner/OwnerOnboardingPage';
import { OwnerAddEquipmentPage, OwnerEquipmentPage } from '@/features/owner/OwnerEquipmentPage';
import { OwnerBookingsPage } from '@/features/owner/OwnerBookingsPage';
import { OwnerOperatorsPage } from '@/features/owner/OwnerOperatorsPage';
import { OwnerEarningsPage, OwnerExpensesPage, OwnerMaintenancePage } from '@/features/owner/OwnerOperationsPage';

import { OperatorActiveTripPage, OperatorDashboard } from '@/features/operator/OperatorPages';

import {
  AdminBookingsView,
  AdminDashboard,
  AdminEquipmentPage,
  AdminFarmersView,
  AdminOwnersPage,
  AdminPaymentsView,
} from '@/features/admin/AdminPages';

export default function App() {
  const dispatch = useDispatch();
  const accessToken = useSelector((state) => state.auth.accessToken);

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
    let mounted = true;
    async function bootstrapSession() {
      if (!accessToken) {
        dispatch(setInitialized(true));
        return;
      }
      try {
        const res = await api.get('/auth/me');
        if (mounted) dispatch(setUser(res.data.data.user));
      } catch {
        if (mounted) dispatch(clearAuth());
      }
    }
    bootstrapSession();
    return () => {
      mounted = false;
    };
  }, [accessToken, dispatch]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" richColors />
      <Routes>
        {/* Public routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/equipment/:id" element={<EquipmentDetailPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />

        {/* Authenticated Dashboard routes */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />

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
          <Route path="/admin/verifications" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminOwnersPage /></ProtectedRoute>} />
          <Route path="/admin/operators" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminFarmersView /></ProtectedRoute>} />
          <Route path="/admin/equipment" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminEquipmentPage /></ProtectedRoute>} />
          <Route path="/admin/categories" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminEquipmentPage /></ProtectedRoute>} />
          <Route path="/admin/bookings" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminBookingsView /></ProtectedRoute>} />
          <Route path="/admin/payments" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminPaymentsView /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><AdminDashboard /></ProtectedRoute>} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
