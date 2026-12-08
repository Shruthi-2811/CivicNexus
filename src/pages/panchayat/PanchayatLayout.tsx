import { Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  HandHeart,
  Home,
  Landmark,
  Lightbulb,
  ShieldCheck,
  UserRoundCog,
  UserCircle,
  Users,
} from 'lucide-react';
import { DashboardLayout, PageHeader, type NavItem } from '@/layouts/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, Spinner } from '@/components/ui';

const nav: NavItem[] = [
  { to: '/panchayat', label: 'Overview', icon: <Home className="h-4 w-4" />, end: true },
  { to: '/panchayat/grievances', label: 'Grievance Management', icon: <ClipboardList className="h-4 w-4" /> },
  { to: '/panchayat/community', label: 'Community Resources', icon: <Landmark className="h-4 w-4" /> },
  { to: '/panchayat/resolvers', label: 'Resolver Directory', icon: <UserRoundCog className="h-4 w-4" /> },
  { to: '/panchayat/initiatives', label: 'Initiative Review', icon: <Lightbulb className="h-4 w-4" /> },
  { to: '/panchayat/participation', label: 'Citizen Participation', icon: <Users className="h-4 w-4" /> },
  { to: '/panchayat/support', label: 'NGO / CSR Support', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/panchayat/verification', label: 'Verification', icon: <ShieldCheck className="h-4 w-4" /> },
  { to: '/panchayat/analytics', label: 'Reports & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { to: '/panchayat/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/panchayat/profile', label: 'Profile', icon: <UserCircle className="h-4 w-4" /> },
];

export default function PanchayatLayout() {
  const { profile, loading } = useAuth();

  if (loading) return <Spinner label="Loading administration portal…" />;

  if (!profile || profile.role !== 'panchayat_official') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
        <EmptyState
          icon={<ShieldCheck className="h-10 w-10" />}
          title="Access denied"
          description="This portal is restricted to verified Panchayat officials. If you believe you should have access, your account still needs verification."
          action={<a href="/" className="btn-primary">Back to Home</a>}
        />
      </div>
    );
  }

  if (profile.verification_status !== 'verified') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
        <EmptyState
          icon={<ShieldCheck className="h-10 w-10" />}
          title="Verification pending"
          description={`Your official account (${profile.designation ?? 'Panchayat official'}) is awaiting verification. You will gain administrative access once an administrator confirms your designation.`}
          action={<a href="/" className="btn-primary">Back to Home</a>}
        />
      </div>
    );
  }

  return (
    <DashboardLayout title="Panchayat Portal" nav={nav}>
      <Outlet />
    </DashboardLayout>
  );
}

export function VerifiedGate({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  if (!profile || profile.verification_status !== 'verified') {
    return (
      <PageHeader title="Verification required" subtitle="Administrative actions need a verified account." />
    );
  }
  return <>{children}</>;
}
