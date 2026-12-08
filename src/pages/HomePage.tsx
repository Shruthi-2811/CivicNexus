
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Accessibility,
  Activity,
  ArrowRight,
  Baby,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  CircleHelp,
  Construction,
  Droplets,
  HandHeart,
  Handshake,
  HeartPulse,
  House,
  Landmark,
  Lightbulb,
  Recycle,
  Shield,
  Sprout,
  TreePine,
  Users,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import PublicNavbar from '@/layouts/PublicNavbar';
import Footer from '@/layouts/Footer';
import { useAuth } from '@/context/AuthContext';
import type { Role } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { Alert } from '@/components/ui';
import { apiGet } from '@/services/api';
import { formatDate } from '@/lib/format';

type PublicOverview = {
  statistics: {
    grievancesReported: number;
    grievancesResolved: number;
    publishedInitiatives: number;
  };
  recentInitiatives: {
    id: string;
    initiative_id: string;
    title: string;
    category: string;
    village: string;
    status: string;
    created_at: string;
  }[];
};

const PORTAL_PATH: Record<Role, string> = {
  citizen: '/citizen',
  panchayat_official: '/panchayat',
  ngo: '/ngo',
  admin: '/admin',
};

const ISSUE_CATEGORIES: {
  label: string;
  category: string;
  icon: LucideIcon;
  color: string;
  background: string;
}[] = [
  { label: 'Water Supply', category: 'Drinking Water', icon: Droplets, color: 'text-blue-700', background: 'bg-blue-100' },
  { label: 'Roads and Street Maintenance', category: 'Roads', icon: Construction, color: 'text-orange-700', background: 'bg-orange-100' },
  { label: 'Streetlights and Electricity', category: 'Streetlights', icon: Lightbulb, color: 'text-amber-700', background: 'bg-amber-100' },
  { label: 'Garbage and Waste Management', category: 'Waste Management', icon: Recycle, color: 'text-emerald-700', background: 'bg-emerald-100' },
  { label: 'Drainage and Sewage', category: 'Drainage', icon: Waves, color: 'text-cyan-700', background: 'bg-cyan-100' },
  { label: 'Public Facilities', category: 'Public Facilities', icon: Building2, color: 'text-violet-700', background: 'bg-violet-100' },
  { label: 'Health and Sanitation', category: 'Sanitation', icon: HeartPulse, color: 'text-rose-700', background: 'bg-rose-100' },
  { label: 'Education and Schools', category: 'Education Infrastructure', icon: BookOpen, color: 'text-indigo-700', background: 'bg-indigo-100' },
  { label: 'Public Safety', category: 'Other', icon: Shield, color: 'text-slate-700', background: 'bg-slate-100' },
  { label: 'Housing and Basic Amenities', category: 'Other', icon: House, color: 'text-teal-700', background: 'bg-teal-100' },
  { label: 'Government Welfare Services', category: 'Other', icon: Landmark, color: 'text-cyan-800', background: 'bg-cyan-100' },
  { label: 'Women and Child Welfare', category: 'Other', icon: Baby, color: 'text-pink-700', background: 'bg-pink-100' },
  { label: 'Senior Citizen Support', category: 'Other', icon: Accessibility, color: 'text-purple-700', background: 'bg-purple-100' },
  { label: 'Environment and Plantation', category: 'Other', icon: TreePine, color: 'text-green-700', background: 'bg-green-100' },
  { label: 'Other Civic Problems', category: 'Other', icon: CircleHelp, color: 'text-gray-700', background: 'bg-gray-100' },
];

const VILLAGE_SERVICES: {
  label: string;
  icon: LucideIcon;
  path: string;
  color: string;
}[] = [
  { label: 'Suggest a Village Project', icon: Lightbulb, path: '/citizen/propose', color: 'bg-amber-100 text-amber-700' },
  { label: 'Explore Approved Projects', icon: Building2, path: '/citizen/initiatives', color: 'bg-blue-100 text-blue-700' },
  { label: 'Join a Community Activity', icon: Users, path: '/citizen/initiatives', color: 'bg-emerald-100 text-emerald-700' },
  { label: 'Volunteer for Development', icon: HandHeart, path: '/citizen/initiatives', color: 'bg-rose-100 text-rose-700' },
  { label: 'Support Plantation Activities', icon: Sprout, path: '/citizen/initiatives', color: 'bg-green-100 text-green-700' },
  { label: 'Join Cleanliness Campaigns', icon: Recycle, path: '/citizen/initiatives', color: 'bg-teal-100 text-teal-700' },
  { label: 'Support Library Development', icon: BookOpen, path: '/citizen/initiatives', color: 'bg-indigo-100 text-indigo-700' },
  { label: 'View Project Progress', icon: CheckCircle2, path: '/citizen/initiatives', color: 'bg-violet-100 text-violet-700' },
];

const HELP_NARRATION = {
  en: 'Welcome to CivicNexus. Tap Report a Problem to report a village issue. Tap Track My Complaint to see updates. Tap Help My Village to find projects. You can choose a picture for water, roads, streetlights, waste, health, education, and other village problems.',
  ta: 'CivicNexus-க்கு வரவேற்கிறோம். கிராமப் பிரச்சினையைப் புகாரளிக்க பிரச்சினையைப் புகாரளிக்கவும் என்பதைத் தட்டவும். புதுப்பிப்புகளைக் காண எனது புகாரைக் கண்காணிக்கவும் என்பதைத் தட்டவும். திட்டங்களைக் காண எனது கிராமத்திற்கு உதவுங்கள் என்பதைத் தட்டவும். குடிநீர், சாலைகள், தெருவிளக்குகள், கழிவு, சுகாதாரம், கல்வி மற்றும் பிற கிராமப் பிரச்சினைகளுக்கான படத்தைத் தேர்ந்தெடுக்கலாம்.',
} as const;

export default function HomePage() {
  const { session, profile } = useAuth();
  const { language } = useLanguage();

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioMessage, setAudioMessage] = useState('');
  const [publicOverview, setPublicOverview] = useState<PublicOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const citizenRoute = (path: string) => {
    if (session && profile?.role === 'citizen') return path;
    if (session && profile) return PORTAL_PATH[profile.role];
    return session
      ? '/pending-verification'
      : `/login?next=${encodeURIComponent(path)}`;
  };

  useEffect(() => {
    let cancelled = false;
    apiGet<PublicOverview>('/public/overview')
      .then((result) => {
        if (!cancelled) setPublicOverview(result);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setOverviewError(error instanceof Error ? error.message : 'Unable to load public community updates.');
        }
      });
    return () => { cancelled = true; };
  }, []);

  const getStartedRoute = session && profile
    ? PORTAL_PATH[profile.role]
    : session
      ? '/pending-verification'
      : '/register';

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function toggleHelpAudio() {
    if (!('speechSynthesis' in window)) {
      setAudioMessage('Audio is not available on this device.');
      return;
    }

    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setAudioMessage('Audio stopped.');
      return;
    }

    const narration = new SpeechSynthesisUtterance(HELP_NARRATION[language]);
    narration.lang = language === 'ta' ? 'ta-IN' : 'en-IN';

    narration.onend = () => {
      setIsSpeaking(false);
      setAudioMessage('');
    };

    narration.onerror = (event) => {
      setIsSpeaking(false);

      if (event.error === 'canceled' || event.error === 'interrupted') return;

      setAudioMessage('Audio could not play. Please try again.');
    };

    setAudioMessage('');
    setIsSpeaking(true);
    window.speechSynthesis.speak(narration);
  }

  return (
    <div className="min-h-screen bg-[#F8FAF8]">
      <PublicNavbar />

      <main>
        {/* HERO SECTION */}
        <section
          id="home"
          className="bg-gradient-to-br from-civic-50 via-white to-leaf-50"
        >
          <div className="mx-auto grid min-h-[420px] max-w-7xl items-center gap-8 px-4 pb-10 pt-28 sm:px-6 sm:pb-12 sm:pt-32 lg:grid-cols-2 lg:gap-12">

            <div className="max-w-xl">
              <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-civic-800 sm:text-5xl">
                Let’s Make Our Village Better!
              </h1>

              <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-700">
                Report problems, get help and improve your village together.
              </p>

              <Link
                to={getStartedRoute}
                className="mt-6 inline-flex min-h-14 items-center justify-center gap-3 rounded-xl bg-civic-700 px-7 py-3 text-lg font-bold text-white shadow-sm transition hover:bg-civic-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-civic-200"
              >
                Get Started
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </Link>
            </div>

            <div aria-hidden="true" className="flex justify-center">
              <div className="relative flex h-60 w-60 items-end justify-center overflow-hidden rounded-full bg-sky-100 sm:h-72 sm:w-72">

                <div className="absolute left-5 top-8 h-12 w-12 rounded-full bg-sun-500" />

                <div className="absolute bottom-0 left-0 h-28 w-48 rounded-tr-[100%] bg-leaf-500" />

                <div className="absolute bottom-0 right-0 h-36 w-48 rounded-tl-[100%] bg-leaf-100" />

                <div className="relative mb-10 flex h-32 w-36 flex-col items-center rounded-t-[2.5rem] bg-white shadow-md sm:mb-12 sm:h-36 sm:w-40">

                  <div
                    className="absolute -top-8 h-0 w-0"
                    style={{
                      borderLeft: '5rem solid transparent',
                      borderRight: '5rem solid transparent',
                      borderBottom: '2.5rem solid #D9534F',
                    }}
                  />

                  <div className="mt-5 flex gap-6">
                    <span className="h-5 w-5 rounded-sm bg-sky-300" />
                    <span className="h-5 w-5 rounded-sm bg-sky-300" />
                  </div>

                  <span className="mt-4 h-12 w-8 rounded-t-lg bg-sun-500" />
                </div>

                <div className="absolute bottom-7 left-7 flex items-end gap-2">
                  <span className="flex flex-col items-center">
                    <span className="h-4 w-4 rounded-full bg-sun-500" />
                    <span className="h-9 w-6 rounded-t-full bg-berry-500" />
                  </span>

                  <span className="flex flex-col items-center">
                    <span className="h-5 w-5 rounded-full bg-sky-200" />
                    <span className="h-11 w-7 rounded-t-full bg-sky-500" />
                  </span>
                </div>

                <HandHeart className="absolute bottom-5 right-7 h-9 w-9 text-leaf-700" />
              </div>
            </div>
          </div>
        </section>

        {/* MAIN SERVICES */}
        <section
          id="services"
          className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12"
        >
          <div className="mb-6 text-center">
            <h2 className="font-display text-2xl font-extrabold text-civic-800 sm:text-3xl">
              What Would You Like to Do?
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5">

            <Link
              to={citizenRoute('/citizen/report')}
              className="group flex min-h-48 flex-col items-center rounded-2xl border-2 border-rose-100 bg-white p-4 text-center shadow-sm transition hover:border-rose-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 sm:min-h-52 sm:p-5"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-700 sm:h-20 sm:w-20">
                <Construction aria-hidden="true" className="h-9 w-9 sm:h-11 sm:w-11" />
              </span>

              <span className="mt-3 font-display text-base font-extrabold text-civic-800 sm:text-lg">
                Report a Problem
              </span>

              <span className="mt-1 text-sm text-slate-600">
                Submit a civic complaint
              </span>
            </Link>

            <Link
              to={citizenRoute('/citizen/grievances')}
              className="group flex min-h-48 flex-col items-center rounded-2xl border-2 border-sky-100 bg-white p-4 text-center shadow-sm transition hover:border-sky-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-200 sm:min-h-52 sm:p-5"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sky-100 text-sky-700 sm:h-20 sm:w-20">
                <ClipboardCheck aria-hidden="true" className="h-9 w-9 sm:h-11 sm:w-11" />
              </span>

              <span className="mt-3 font-display text-base font-extrabold text-civic-800 sm:text-lg">
                Track My Complaint
              </span>

              <span className="mt-1 text-sm text-slate-600">
                Check status and updates
              </span>
            </Link>

            <Link
              to={citizenRoute('/citizen/initiatives')}
              className="group flex min-h-48 flex-col items-center rounded-2xl border-2 border-emerald-100 bg-white p-4 text-center shadow-sm transition hover:border-emerald-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 sm:min-h-52 sm:p-5"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 sm:h-20 sm:w-20">
                <HandHeart aria-hidden="true" className="h-9 w-9 sm:h-11 sm:w-11" />
              </span>

              <span className="mt-3 font-display text-base font-extrabold text-civic-800 sm:text-lg">
                Help My Village
              </span>

              <span className="mt-1 text-sm text-slate-600">
                Join village projects
              </span>
            </Link>

            <button
              type="button"
              onClick={toggleHelpAudio}
              aria-pressed={isSpeaking}
              className="group flex min-h-48 flex-col items-center rounded-2xl border-2 border-amber-100 bg-white p-4 text-center shadow-sm transition hover:border-amber-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-200 sm:min-h-52 sm:p-5"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700 sm:h-20 sm:w-20">
                {isSpeaking
                  ? <X aria-hidden="true" className="h-9 w-9 sm:h-11 sm:w-11" />
                  : <Volume2 aria-hidden="true" className="h-9 w-9 sm:h-11 sm:w-11" />}
              </span>

              <span className="mt-3 font-display text-base font-extrabold text-civic-800 sm:text-lg">
                {isSpeaking ? 'Stop Listening' : 'Listen for Help'}
              </span>

              <span className="mt-1 text-sm text-slate-600">
                {isSpeaking ? 'Tap to stop audio' : 'Hear simple instructions'}
              </span>

              <span aria-live="polite" className="sr-only">
                {audioMessage}
              </span>
            </button>
          </div>
        </section>

        <section id="impact" className="border-y border-sky-100 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
            <div className="mb-6 flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-civic-700">
                <Activity aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-civic-800 sm:text-3xl">
                  Community progress
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Live totals from CivicNexus records; no sample statistics.
                </p>
              </div>
            </div>

            {overviewError && <Alert tone="error">{overviewError}</Alert>}
            {!overviewError && !publicOverview && (
              <p className="text-sm text-slate-500" role="status">Loading community records…</p>
            )}
            {publicOverview && (
              <>
                <dl className="grid gap-4 sm:grid-cols-3">
                  {[
                    { label: 'Grievances reported', value: publicOverview.statistics.grievancesReported },
                    { label: 'Grievances resolved', value: publicOverview.statistics.grievancesResolved },
                    { label: 'Published initiatives', value: publicOverview.statistics.publishedInitiatives },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-sky-100 bg-sky-50/60 p-5">
                      <dd className="font-display text-3xl font-extrabold text-civic-800">{item.value}</dd>
                      <dt className="mt-1 text-sm font-medium text-slate-600">{item.label}</dt>
                    </div>
                  ))}
                </dl>

                <div className="mt-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-bold text-civic-700">Recent community initiatives</h3>
                    <Link to={citizenRoute('/citizen/initiatives')} className="text-sm font-semibold text-civic-600 hover:underline">
                      Browse initiatives <ArrowRight aria-hidden="true" className="inline h-4 w-4" />
                    </Link>
                  </div>
                  {publicOverview.recentInitiatives.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
                      No initiatives have been published yet.
                    </p>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {publicOverview.recentInitiatives.map((initiative) => (
                        <article key={initiative.id} className="rounded-xl border border-slate-200 bg-white p-5">
                          <p className="text-xs font-semibold uppercase tracking-wide text-civic-500">
                            {initiative.category || 'Community initiative'}
                          </p>
                          <h4 className="mt-2 font-semibold text-slate-800">{initiative.title}</h4>
                          <p className="mt-2 text-sm text-slate-500">
                            {initiative.village} · {formatDate(initiative.created_at)}
                          </p>
                          <p className="mt-3 text-xs font-medium text-civic-700">{initiative.status}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        {/* NGO & COMMUNITY PARTNERS SECTION */}
        <section
          id="ngo-partners"
          className="border-y border-emerald-100 bg-emerald-50"
        >
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">

            <div className="rounded-2xl border-2 border-emerald-200 bg-white p-6 shadow-sm sm:p-8">

              <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">

                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Handshake aria-hidden="true" className="h-11 w-11" />
                </div>

                <div className="flex-1">

                  <span className="text-sm font-bold uppercase tracking-wider text-emerald-700">
                    Community Partnership
                  </span>

                  <h2 className="mt-1 font-display text-2xl font-extrabold text-civic-800 sm:text-3xl">
                    Are You an NGO or Community Organisation?
                  </h2>

                  <p className="mt-2 leading-relaxed text-slate-600">
                    Partner with local Panchayats, support village development
                    projects, contribute resources and participate in meaningful
                    community initiatives.
                  </p>
                </div>

                <Link
                  to="/register"
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 font-bold text-white transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200"
                >
                  Join as NGO
                  <ArrowRight aria-hidden="true" className="h-5 w-5" />
                </Link>

              </div>
            </div>
          </div>
        </section>

        {/* PROBLEM CATEGORIES */}
        <section
          id="categories"
          className="border-y border-slate-200 bg-white"
        >
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">

            <div className="mb-6 text-center">
              <h2 className="font-display text-2xl font-extrabold text-civic-800 sm:text-3xl">
                All Problem Categories
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                Tap a picture to start a report.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
              {ISSUE_CATEGORIES.map(
                ({ label, category, icon: Icon, color, background }) => (
                  <Link
                    key={label}
                    to={citizenRoute(
                      `/citizen/report?category=${encodeURIComponent(category)}&categoryLabel=${encodeURIComponent(label)}`
                    )}
                    aria-label={`Report ${label}`}
                    className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#FAFCFA] p-3 text-center transition hover:border-civic-300 hover:bg-civic-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-civic-200 sm:min-h-32"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-full ${background} ${color}`}
                    >
                      <Icon aria-hidden="true" className="h-7 w-7" />
                    </span>

                    <span className="text-sm font-bold leading-tight text-civic-800">
                      {label}
                    </span>
                  </Link>
                )
              )}
            </div>
          </div>
        </section>

        {/* VILLAGE DEVELOPMENT */}
        <section
          id="development"
          className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12"
        >
          <div className="mb-6 text-center">
            <h2 className="font-display text-2xl font-extrabold text-civic-800 sm:text-3xl">
              Village Development
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {VILLAGE_SERVICES.map(
              ({ label, icon: Icon, path, color }) => (
                <Link
                  key={label}
                  to={citizenRoute(path)}
                  className="flex min-h-28 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-civic-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-civic-200 sm:min-h-32 sm:flex-col sm:justify-center sm:p-4 sm:text-center"
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}
                  >
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </span>

                  <span className="text-sm font-bold leading-tight text-civic-800">
                    {label}
                  </span>
                </Link>
              )
            )}
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            Need Help? Official and emergency contact details are not available in this demo.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}