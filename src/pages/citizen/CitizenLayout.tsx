import { Outlet } from 'react-router-dom';
import {
  Award,
  Bell,
  ClipboardList,
  FilePlus2,
  HandHeart,
  Home,
  Lightbulb,
  ListChecks,
  Landmark,
  MessageSquarePlus,
  Sparkles,
  UserCircle,
} from 'lucide-react';
import { DashboardLayout, type NavItem } from '@/layouts/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import { Spinner, EmptyState } from '@/components/ui';

const nav: NavItem[] = [
  { to: '/citizen', label: 'Overview', icon: <Home className="h-4 w-4" />, end: true },
  { to: '/citizen/report', label: 'Report a Grievance', icon: <FilePlus2 className="h-4 w-4" /> },
  { to: '/citizen/grievances', label: 'My Grievances', icon: <ClipboardList className="h-4 w-4" /> },
  { to: '/citizen/initiatives', label: 'Community Initiatives', icon: <Lightbulb className="h-4 w-4" /> },
  { to: '/citizen/community', label: 'Community Resources', icon: <Landmark className="h-4 w-4" /> },
  { to: '/citizen/propose', label: 'Propose an Initiative', icon: <MessageSquarePlus className="h-4 w-4" /> },
  { to: '/citizen/participation', label: 'My Participation', icon: <HandHeart className="h-4 w-4" /> },
  { to: '/citizen/rewards', label: 'Rewards & Recognition', icon: <Award className="h-4 w-4" /> },
  { to: '/citizen/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/citizen/profile', label: 'My Profile', icon: <UserCircle className="h-4 w-4" /> },
];

export default function CitizenLayout() {
  const { profile, loading } = useAuth();

  if (loading) return <Spinner label="Loading your dashboard…" />;

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
        <EmptyState
          icon={<ListChecks className="h-10 w-10" />}
          title="Sign in required"
          description="Please sign in to access your citizen dashboard."
          action={<a href="/login" className="btn-primary">Go to Login</a>}
        />
      </div>
    );
  }

  if (profile.role !== 'citizen') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
        <EmptyState
          icon={<Sparkles className="h-10 w-10" />}
          title="Citizen portal only"
          description="This section is for citizen accounts. Use the navigation in your own portal instead."
          action={<a href="/" className="btn-primary">Back to Home</a>}
        />
      </div>
    );
  }

  return (
    <DashboardLayout title="Citizen Portal" nav={nav}>
      <Outlet />
    </DashboardLayout>
  );
}
