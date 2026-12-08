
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
import IllustrationImage from '@/components/IllustrationImage';
import villageCommunity from '@/assets/village-community.svg';
import citizenParticipation from '@/assets/citizen-participation.svg';
import panchayatHall from '@/assets/panchayat-hall.svg';
import ngoVolunteers from '@/assets/ngo-volunteers.svg';
import communityPlanning from '@/assets/community-planning.svg';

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
  const { language, t } = useLanguage();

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
          className="home-hero"
        >
          <div className="mx-auto grid min-h-[520px] max-w-7xl items-center gap-8 px-4 pb-12 pt-28 sm:px-6 sm:pb-14 sm:pt-32 lg:grid-cols-2 lg:gap-12">

            <div className="max-w-xl">
              <span className="eyebrow inline-flex rounded-full border border-leaf-100 bg-white/75 px-4 py-2 shadow-sm">Community-led village progress</span>
              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-civic-900 sm:text-5xl lg:text-6xl">
                Let’s Make Our Village Better!
              </h1>

              <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
                Report problems, get help and improve your village together.
              </p>

              <Link
                to={getStartedRoute}
                className="btn-primary mt-7 min-h-14 px-7 py-3 text-base shadow-lg shadow-civic-700/15 sm:text-lg"
              >
                Get Started
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </Link>
            </div>

            <div className="relative mx-auto w-full max-w-[540px]">
              <IllustrationImage
                src={villageCommunity}
                alt="Illustration of villagers, homes, a village road, trees and a waterway"
                className="aspect-[24/17] w-full rounded-[2rem] border-8 border-white/80 object-cover shadow-[0_28px_70px_rgba(18,59,99,0.16)]"
                fallbackIcon={HandHeart}
                priority
              />
              <div className="absolute -bottom-4 left-4 flex items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-4 py-3 text-sm font-bold text-civic-800 shadow-lg sm:left-8">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-leaf-50 text-leaf-700">
                  <HandHeart aria-hidden="true" className="h-4 w-4" />
                </span>
                {t('Community action, together')}
              </div>
            </div>
          </div>
        </section>

        <section id="stakeholders" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="mx-auto mb-8 max-w-2xl text-center">
            <span className="eyebrow">{t('One platform, every community voice')}</span>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-civic-900 sm:text-4xl">
              {t('Built for people who make villages stronger')}
            </h2>
            <p className="mt-3 text-slate-600">{t('A shared space to raise local needs, coordinate action and see progress clearly.')}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {([
              { title: 'Citizens', description: 'Report local concerns, follow updates and take part in community initiatives.', icon: Users, tone: 'bg-civic-50 text-civic-700', image: citizenParticipation, alt: 'A resident reporting a local issue and taking part in village life' },
              { title: 'Panchayat officials', description: 'Review reports, coordinate resolutions and guide community proposals.', icon: Landmark, tone: 'bg-emerald-50 text-emerald-700', image: panchayatHall, alt: 'A Panchayat hall where local officials meet residents' },
              { title: 'NGOs & partners', description: 'Discover approved projects and offer transparent community support.', icon: Handshake, tone: 'bg-amber-50 text-amber-700', image: ngoVolunteers, alt: 'Community volunteers working together to plant a tree' },
              { title: 'Administrators', description: 'Verify eligible accounts and help keep access and participation accountable.', icon: Shield, tone: 'bg-violet-50 text-violet-700', image: null, alt: '' },
            ] as const).map(({ title, description, icon: Icon, tone, image, alt }) => (
              <article key={title} className="card card-interactive overflow-hidden">
                {image ? (
                  <IllustrationImage
                    src={image}
                    alt={alt}
                    className="aspect-[16/10] w-full object-cover"
                    fallbackIcon={Icon}
                  />
                ) : (
                  <div className="flex aspect-[16/10] items-center justify-center bg-gradient-to-br from-violet-50 via-white to-civic-50">
                    <span className={`flex h-20 w-20 items-center justify-center rounded-3xl ${tone}`}>
                      <Icon aria-hidden="true" className="h-10 w-10" />
                    </span>
                  </div>
                )}
                <div className="p-5 sm:p-6">
                  <h3 className="font-display text-lg font-bold text-civic-800">{t(title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{t(description)}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="border-y border-civic-100 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="mx-auto mb-9 max-w-2xl text-center">
              <span className="eyebrow">{t('A clear path from idea to action')}</span>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-civic-900 sm:text-4xl">{t('How CivicNexus works')}</h2>
            </div>
            <div className="grid items-center gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-9">
              <IllustrationImage
                src={communityPlanning}
                alt="Citizens, Panchayat staff and community partners planning local development together"
                className="aspect-[16/11] w-full rounded-3xl border border-slate-200 object-cover shadow-lg"
                fallbackIcon={Handshake}
              />
              <div className="space-y-3">
                {([
                  { number: '01', title: 'Raise a concern or idea', description: 'Citizens share a local grievance or propose an initiative with helpful details.', icon: ClipboardCheck, tone: 'bg-sky-50 text-sky-700' },
                  { number: '02', title: 'Review and collaborate', description: 'Panchayat teams review submissions while residents and partners find ways to contribute.', icon: Handshake, tone: 'bg-emerald-50 text-emerald-700' },
                  { number: '03', title: 'Follow visible progress', description: 'Updates and participation records make next steps easier to understand.', icon: Activity, tone: 'bg-violet-50 text-violet-700' },
                ] as const).map(({ number, title, description, icon: Icon, tone }) => (
                  <article key={number} className="flex gap-4 rounded-2xl border border-slate-200 bg-[#FAFCFE] p-4 sm:p-5">
                    <div className="flex shrink-0 flex-col items-center gap-2">
                      <span className="font-display text-xs font-extrabold tracking-[0.15em] text-leaf-600">{number}</span>
                      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}><Icon aria-hidden="true" className="h-5 w-5" /></span>
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-civic-800">{t(title)}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">{t(description)}</p>
                    </div>
                  </article>
                ))}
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