
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { Spinner } from '@/components/ui';
import { LanguageProvider } from '@/i18n/LanguageContext';

import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import PendingVerificationPage from '@/pages/PendingVerificationPage';
import NotFoundPage from '@/pages/NotFoundPage';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import CommunityResourcesPage from '@/pages/CommunityResourcesPage';

// Citizen pages
import CitizenLayout from '@/pages/citizen/CitizenLayout';
import CitizenDashboard from '@/pages/citizen/CitizenDashboard';
import ReportGrievancePage from '@/pages/citizen/ReportGrievancePage';
import MyGrievancesPage from '@/pages/citizen/MyGrievancesPage';
import GrievanceDetailsPage from '@/pages/citizen/GrievanceDetailsPage';
import BrowseInitiativesPage from '@/pages/citizen/BrowseInitiativesPage';
import ProposeInitiativePage from '@/pages/citizen/ProposeInitiativePage';
import InitiativeDetailsPage from '@/pages/citizen/InitiativeDetailsPage';
import MyParticipationPage from '@/pages/citizen/MyParticipationPage';
import RewardsPage from '@/pages/citizen/RewardsPage';
import CitizenNotificationsPage from '@/pages/citizen/CitizenNotificationsPage';
import CitizenProfilePage from '@/pages/citizen/CitizenProfilePage';

// Panchayat pages
import PanchayatLayout from '@/pages/panchayat/PanchayatLayout';
import PanchayatDashboard from '@/pages/panchayat/PanchayatDashboard';
import GrievanceManagementPage from '@/pages/panchayat/GrievanceManagementPage';
import ResolverDirectoryPage from '@/pages/panchayat/ResolverDirectoryPage';
import InitiativeReviewPage from '@/pages/panchayat/InitiativeReviewPage';
import CitizenParticipationPage from '@/pages/panchayat/CitizenParticipationPage';
import SupportReviewPage from '@/pages/panchayat/SupportReviewPage';
import VerificationManagementPage from '@/pages/panchayat/VerificationManagementPage';
import PanchayatAnalyticsPage from '@/pages/panchayat/PanchayatAnalyticsPage';
import PanchayatNotificationsPage from '@/pages/panchayat/PanchayatNotificationsPage';
import PanchayatProfilePage from '@/pages/panchayat/PanchayatProfilePage';

// NGO pages
import NgoLayout from '@/pages/ngo/NgoLayout';
import NgoDashboard from '@/pages/ngo/NgoDashboard';
import {
  NgoProjectsPage,
  NgoInitiativeDetailsPage
} from '@/pages/ngo/NgoProjectsPages';
import MyOffersPage from '@/pages/ngo/MyOffersPage';
import NgoProfilePage from '@/pages/ngo/NgoProfilePage';
import NgoNotificationsPage from '@/pages/ngo/NgoNotificationsPage';

// Protected route component
function Protected({
  roles,
  children
}: {
  roles: string[];
  children: React.ReactNode;
}) {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return <Spinner label="Checking your session…" />;
  }

  // User must be logged in
  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // Profile must exist
  if (!profile) {
    return <Navigate to="/pending-verification" replace />;
  }

  // User role must match the requested dashboard
  if (!roles.includes(profile.role)) {
    const correctPath =
      profile.role === 'citizen'
        ? '/citizen'
        : profile.role === 'panchayat_official'
          ? '/panchayat'
            : profile.role === 'ngo'
              ? '/ngo'
              : '/admin';

    return <Navigate to={correctPath} replace />;
  }

  // Officials and NGOs must be verified
  if (
    profile.role !== 'citizen' &&
    profile.verification_status !== 'verified'
  ) {
    return <Navigate to="/pending-verification" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Routes>
        {/* Public pages */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/pending-verification"
          element={<PendingVerificationPage />}
        />

        {/* Citizen portal */}
        <Route
          path="/citizen"
          element={
            <Protected roles={['citizen']}>
              <CitizenLayout />
            </Protected>
          }
        >
          <Route index element={<CitizenDashboard />} />
          <Route path="report" element={<ReportGrievancePage />} />
          <Route path="grievances" element={<MyGrievancesPage />} />
          <Route path="grievances/:id" element={<GrievanceDetailsPage />} />
          <Route path="initiatives" element={<BrowseInitiativesPage />} />
          <Route path="initiatives/:id" element={<InitiativeDetailsPage />} />
          <Route path="propose" element={<ProposeInitiativePage />} />
          <Route path="participation" element={<MyParticipationPage />} />
          <Route path="rewards" element={<RewardsPage />} />
          <Route path="notifications" element={<CitizenNotificationsPage />} />
          <Route path="profile" element={<CitizenProfilePage />} />
          <Route path="community" element={<CommunityResourcesPage />} />
        </Route>

        {/* Panchayat portal */}
        <Route
          path="/panchayat"
          element={
            <Protected roles={['panchayat_official']}>
              <PanchayatLayout />
            </Protected>
          }
        >
          <Route index element={<PanchayatDashboard />} />
          <Route path="grievances" element={<GrievanceManagementPage />} />
          <Route path="resolvers" element={<ResolverDirectoryPage />} />
          <Route path="initiatives" element={<InitiativeReviewPage />} />
          <Route path="participation" element={<CitizenParticipationPage />} />
          <Route path="support" element={<SupportReviewPage />} />
          <Route path="verification" element={<VerificationManagementPage />} />
          <Route path="analytics" element={<PanchayatAnalyticsPage />} />
          <Route path="notifications" element={<PanchayatNotificationsPage />} />
          <Route path="profile" element={<PanchayatProfilePage />} />
          <Route path="community" element={<CommunityResourcesPage />} />
        </Route>

        {/* NGO portal */}
        <Route
          path="/ngo"
          element={
            <Protected roles={['ngo']}>
              <NgoLayout />
            </Protected>
          }
        >
          <Route index element={<NgoDashboard />} />
          <Route path="projects" element={<NgoProjectsPage />} />
          <Route path="projects/:id" element={<NgoInitiativeDetailsPage />} />
          <Route path="offers" element={<MyOffersPage />} />
          <Route path="notifications" element={<NgoNotificationsPage />} />
          <Route path="profile" element={<NgoProfilePage />} />
          <Route path="community" element={<CommunityResourcesPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <Protected roles={['admin']}>
              <AdminDashboard />
            </Protected>
          }
        />

        {/* Unknown routes */}
        <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </LanguageProvider>
  );
}
