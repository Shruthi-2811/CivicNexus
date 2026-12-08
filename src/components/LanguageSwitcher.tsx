import { Languages } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

export default function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  return (
    <label
      data-no-translate="true"
      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-civic-200 bg-white px-2.5 text-sm font-semibold text-civic-800 shadow-sm"
    >
      <Languages aria-hidden="true" className="h-4 w-4 shrink-0 text-civic-600" />
      <span className="sr-only">{language === 'ta' ? 'மொழி' : 'Language'}</span>
      <select
        aria-label={language === 'ta' ? 'மொழி' : 'Language'}
        value={language}
        onChange={(event) => setLanguage(event.target.value === 'ta' ? 'ta' : 'en')}
        className="max-w-[7.5rem] cursor-pointer bg-transparent py-1 outline-none"
      >
        <option value="en">English</option>
        <option value="ta">தமிழ்</option>
      </select>
    </label>
  );
}
