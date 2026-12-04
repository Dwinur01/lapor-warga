import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Skeleton, ToastContainer } from '../components/ui';
import { useAuthStore } from '../lib/auth';
import type { Role } from '../types/api';

const OnboardingPage = lazy(() =>
  import('../features/auth/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const LoginOtpPage = lazy(() =>
  import('../features/auth/LoginOtpPage').then((m) => ({ default: m.LoginOtpPage })),
);
const HomePage = lazy(() =>
  import('../features/home/HomePage').then((m) => ({ default: m.HomePage })),
);
const CreateReportPage = lazy(() =>
  import('../features/report-create/CreateReportPage').then((m) => ({
    default: m.CreateReportPage,
  })),
);
const ReportSuccessPage = lazy(() =>
  import('../features/report-create/ReportSuccessPage').then((m) => ({
    default: m.ReportSuccessPage,
  })),
);
const ReportDetailPage = lazy(() =>
  import('../features/report-detail/ReportDetailPage').then((m) => ({
    default: m.ReportDetailPage,
  })),
);
const MyReportsPage = lazy(() =>
  import('../features/my-reports/MyReportsPage').then((m) => ({ default: m.MyReportsPage })),
);
const PublicMapPage = lazy(() =>
  import('../features/public-map/PublicMapPage').then((m) => ({ default: m.PublicMapPage })),
);
const NotificationsPage = lazy(() =>
  import('../features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  })),
);
const ProfilePage = lazy(() =>
  import('../features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

const AdminLoginPage = lazy(() =>
  import('../admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })),
);
const AdminDashboardPage = lazy(() =>
  import('../admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminReportsPage = lazy(() =>
  import('../admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })),
);
const AdminReportDetailPage = lazy(() =>
  import('../admin/AdminReportDetailPage').then((m) => ({ default: m.AdminReportDetailPage })),
);
const AdminMapPage = lazy(() =>
  import('../admin/AdminMapPage').then((m) => ({ default: m.AdminMapPage })),
);
const AdminAnalyticsPage = lazy(() =>
  import('../admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })),
);
const AdminOfficersDepartmentsPage = lazy(() =>
  import('../admin/AdminOfficersDepartmentsPage').then((m) => ({
    default: m.AdminOfficersDepartmentsPage,
  })),
);
const AdminUsersSettingsPage = lazy(() =>
  import('../admin/AdminUsersSettingsPage').then((m) => ({ default: m.AdminUsersSettingsPage })),
);

function RequireAuth({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();
  if (!accessToken) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to="/masuk" state={{ returnTo }} replace />;
  }
  return <>{children}</>;
}

function RequireAdminRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { accessToken, user } = useAuthStore();
  if (!accessToken || !user) {
    return <Navigate to="/admin/masuk" replace />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to="/admin/reports" replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { accessToken, hasSeenOnboarding } = useAuthStore();
  if (accessToken) return <Navigate to="/beranda" replace />;
  if (hasSeenOnboarding) return <Navigate to="/masuk" replace />;
  return <OnboardingPage />;
}

function RouteFallback() {
  return (
    <div className="p-6 max-w-md mx-auto flex flex-col gap-3">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <ToastContainer />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/masuk" element={<LoginOtpPage />} />
          <Route path="/beranda" element={<HomePage />} />
          <Route path="/peta" element={<PublicMapPage />} />
          <Route path="/laporan/:id" element={<ReportDetailPage />} />

          <Route path="/lapor" element={<Navigate to="/lapor/foto" replace />} />
          <Route
            path="/lapor/foto"
            element={
              <RequireAuth>
                <CreateReportPage />
              </RequireAuth>
            }
          />
          <Route
            path="/lapor/lokasi"
            element={
              <RequireAuth>
                <CreateReportPage />
              </RequireAuth>
            }
          />
          <Route
            path="/lapor/analisis"
            element={
              <RequireAuth>
                <CreateReportPage />
              </RequireAuth>
            }
          />
          <Route
            path="/lapor/sukses/:ticket"
            element={
              <RequireAuth>
                <ReportSuccessPage />
              </RequireAuth>
            }
          />
          <Route
            path="/lapor/sukses"
            element={
              <RequireAuth>
                <ReportSuccessPage />
              </RequireAuth>
            }
          />
          <Route
            path="/laporan-saya"
            element={
              <RequireAuth>
                <MyReportsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/notifikasi"
            element={
              <RequireAuth>
                <NotificationsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/profil"
            element={
              <RequireAuth>
                <ProfilePage />
              </RequireAuth>
            }
          />

          <Route path="/admin/masuk" element={<AdminLoginPage />} />
          <Route
            path="/admin/dashboard"
            element={
              <RequireAdminRole roles={['ADMIN', 'SUPER_ADMIN']}>
                <AdminDashboardPage />
              </RequireAdminRole>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <RequireAdminRole roles={['OFFICER', 'ADMIN', 'SUPER_ADMIN']}>
                <AdminReportsPage />
              </RequireAdminRole>
            }
          />
          <Route
            path="/admin/reports/:id"
            element={
              <RequireAdminRole roles={['OFFICER', 'ADMIN', 'SUPER_ADMIN']}>
                <AdminReportDetailPage />
              </RequireAdminRole>
            }
          />
          <Route
            path="/admin/map"
            element={
              <RequireAdminRole roles={['ADMIN', 'SUPER_ADMIN']}>
                <AdminMapPage />
              </RequireAdminRole>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <RequireAdminRole roles={['ADMIN', 'SUPER_ADMIN']}>
                <AdminAnalyticsPage />
              </RequireAdminRole>
            }
          />
          <Route
            path="/admin/petugas-dinas"
            element={
              <RequireAdminRole roles={['ADMIN', 'SUPER_ADMIN']}>
                <AdminOfficersDepartmentsPage />
              </RequireAdminRole>
            }
          />
          <Route
            path="/admin/pengguna-pengaturan"
            element={
              <RequireAdminRole roles={['SUPER_ADMIN']}>
                <AdminUsersSettingsPage />
              </RequireAdminRole>
            }
          />

          <Route path="*" element={<Navigate to="/beranda" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
