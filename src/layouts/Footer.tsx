import { Link } from 'react-router-dom';
import { Landmark } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-civic-800">
          <Landmark aria-hidden="true" className="h-5 w-5" />
          <span className="font-display font-bold">CivicNexus</span>
        </Link>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-civic-700">
          <Link to="/" className="hover:underline">Home</Link>
          <a href="#services" className="hover:underline">Services</a>
          <a href="#categories" className="hover:underline">Categories</a>
          <a href="#development" className="hover:underline">Village Development</a>
          <Link to="/login" className="hover:underline">Login</Link>
        </nav>
        <p className="text-xs text-slate-500">Demo project — not an official government website.</p>
      </div>
    </footer>
  );
}
