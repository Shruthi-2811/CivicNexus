
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HandHeart, Landmark } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Alert } from '@/components/ui';
import type { Role } from '@/types';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import IllustrationImage from '@/components/IllustrationImage';
import villageCommunity from '@/assets/village-community.svg';

const portalPath: Record<Role, string> = {
  citizen: '/citizen',
  panchayat_official: '/panchayat',
  ngo: '/ngo',
  admin: '/admin',
};

export default function LoginPage() {
  const { signIn, profile, refreshProfile } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setError(null);
    setBusy(true);

    try {
      const { error: loginError } = await signIn(
        email.trim(),
        password
      );

      if (loginError) {
        setError(loginError);
        return;
      }

      // Fetch the latest profile from MongoDB
      await refreshProfile();

      // Get the updated profile from AuthContext
      // The login response already updates the profile.
      if (!profile) {
        // Allow React state to update before checking again.
        // refreshProfile updates the shared AuthContext state.
      }

      const savedUser = localStorage.getItem('civicnexus_user');

      if (!savedUser) {
        setError('Login succeeded, but user details could not be loaded.');
        return;
      }

      const user = JSON.parse(savedUser) as {
        role: Role;
        verification_status?: string;
      };

      // Pending or rejected officials and NGOs
      if (
        user.role !== 'citizen' &&
        user.verification_status !== 'verified'
      ) {
        navigate('/pending-verification', { replace: true });
        return;
      }

      const requestedPath = searchParams.get('next');

      // Redirect to the requested citizen page, if applicable
      if (
        user.role === 'citizen' &&
        requestedPath?.startsWith('/citizen/')
      ) {
        navigate(requestedPath, { replace: true });
        return;
      }

      // Redirect to the appropriate dashboard
      navigate(portalPath[user.role] || '/login', {
        replace: true,
      });

    } catch (error) {
      console.error('Login error:', error);
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen">
      <div className="fixed right-4 top-4 z-50">
        <LanguageSwitcher />
      </div>
      <div className="relative hidden w-1/2 flex-col justify-center overflow-hidden bg-gradient-to-br from-civic-900 via-civic-700 to-[#168B75] px-14 py-12 lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute -right-36 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <Link to="/" className="flex items-center gap-2.5 text-white">
          <Landmark className="h-8 w-8" />
          <span className="font-display text-2xl font-bold">
            CivicNexus
          </span>
        </Link>

        <h2 className="relative mt-10 max-w-md font-display text-3xl font-bold leading-tight text-white">
          Connect People. Resolve Problems. Create Impact.
        </h2>

        <p className="relative mt-4 max-w-md text-white/75">
          Sign in to report issues, track grievances, join community
          initiatives or manage your Panchayat / organisation work.
        </p>
        <IllustrationImage
          src={villageCommunity}
          alt="Residents working together to improve their village"
          className="relative mt-9 aspect-[24/17] w-full max-w-xl rounded-3xl border-4 border-white/20 object-cover shadow-2xl"
          fallbackIcon={HandHeart}
        />
      </div>

      <div className="flex w-full items-center justify-center bg-[#F5F8FC] px-4 py-16 lg:w-1/2">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-8 flex items-center gap-2 text-civic-600 lg:hidden"
          >
            <Landmark className="h-6 w-6" />
            <span className="font-display text-lg font-bold">
              CivicNexus
            </span>
          </Link>

          <h1 className="font-display text-3xl font-bold text-civic-700">
            Welcome back
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Sign in to your CivicNexus account.
          </p>

          {error && (
            <div className="mt-6">
              <Alert tone="error">{error}</Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="email" className="label">
                Email address
              </label>

              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>

              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                className="input"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full"
            >
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            New to CivicNexus?{' '}
            <Link
              to={
                searchParams.has('next')
                  ? `/register?next=${encodeURIComponent(
                      searchParams.get('next') ?? ''
                    )}`
                  : '/register'
              }
              className="font-semibold text-civic-600 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
