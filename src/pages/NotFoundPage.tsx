import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FC] px-4">
      <div className="text-center">
        <Compass className="mx-auto h-12 w-12 text-civic-300" />
        <p className="mt-4 font-display text-6xl font-bold text-civic-700">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-slate-800">Page not found</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-500">
          The page you are looking for doesn&apos;t exist or may have been moved.
        </p>
        <Link to="/" className="btn-primary mt-8">Back to Home</Link>
      </div>
    </div>
  );
}
