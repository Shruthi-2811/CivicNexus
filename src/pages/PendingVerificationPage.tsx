
import { Link } from 'react-router-dom';
import { Clock, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';

export default function PendingVerificationPage() {
  const { signOut } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
      <div className="fixed right-4 top-4 z-50">
        <LanguageSwitcher />
      </div>
      <div className="card max-w-md p-10 text-center">
        <Clock className="mx-auto h-10 w-10 text-sun-500" />

        <h1 className="mt-4 font-display text-2xl font-bold text-civic-700">
          Verification pending
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Your account has been created. Because you registered as an official or organisation,
          an administrator must verify your details before you gain administrative access.
        </p>

        <p className="mt-2 text-sm text-slate-500">
          You will receive access after your account is verified.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Link to="/" className="btn-primary">
            Back to Home
          </Link>

          <button
            onClick={signOut}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
