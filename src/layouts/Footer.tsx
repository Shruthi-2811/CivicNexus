import { Link } from 'react-router-dom';
import { Landmark } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-civic-800 bg-civic-900 text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-civic-800">
          <Landmark aria-hidden="true" className="h-5 w-5 text-leaf-300" />
          <span className="font-display font-extrabold text-white">CivicNexus</span>
        </Link>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-white/75">
          <Link to="/" className="transition hover:text-white">Home</Link>
          <a href="#stakeholders" className="transition hover:text-white">Stakeholders</a>
          <a href="#how-it-works" className="transition hover:text-white">How it works</a>
          <a href="#services" className="transition hover:text-white">Services</a>
          <a href="#categories" className="transition hover:text-white">Categories</a>
          <a href="#development" className="transition hover:text-white">Village Development</a>
          <Link to="/login" className="transition hover:text-white">Login</Link>
        </nav>
        <p className="text-xs text-white/55">Demo project — not an official government website.</p>
      </div>
    </footer>
  );
}
