import { Outlet } from 'react-router-dom';
import {
  Bell,
  HandHeart,
  Home,
  Landmark,
  Lightbulb,
  Search,
  UserCircle,
} from 'lucide-react';
import { DashboardLayout, PageHeader, type NavItem } from '@/layouts/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, Spinner } from '@/components/ui';

const nav: NavItem[] = [
  { to: '/ngo', label: 'Overview', icon: <Home className="h-4 w-4" />, end: true },
  { to: '/ngo/projects', label: 'Explore Projects', icon: <Search className="h-4 w-4" /> },
  { to: '/ngo/community', label: 'Community Resources', icon: <Landmark className="h-4 w-4" /> },
  { to: '/ngo/offers', label: 'My Support Offers', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/ngo/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/ngo/profile', label: 'Organisation Profile', icon: <UserCircle className="h-4 w-4" /> },
];

export default function NgoLayout() {
  const { profile, loading } = useAuth();

  if (loading) return <Spinner label="Loading NGO portal…" />;

  if (!profile || profile.role !== 'ngo') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
        <EmptyState
          icon={<Lightbulb className="h-10 w-10" />}
          title="Access denied"
          description="This portal is for registered NGO / CSR organisation accounts."
          action={<a href="/" className="btn-primary">Back to Home</a>}
        />
      </div>
    );
  }

  return (
    <DashboardLayout title="NGO / CSR Portal" nav={nav}>
      <Outlet />
    </DashboardLayout>
  );
}

export function NgoPageHeader(props: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return <PageHeader {...props} />;
}
