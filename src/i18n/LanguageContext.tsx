import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { translateText, translations, type Language, type TranslationKey } from './translations';

const STORAGE_KEY = 'civicnexus_language';

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
const originalText = new WeakMap<Node, { source: string; rendered: string }>();
const originalAttributes = new WeakMap<Element, Map<string, { source: string; rendered: string }>>();

function isLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'ta';
}

function translateDocument(language: Language) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;

  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent || parent.closest('[data-no-translate="true"], script, style, noscript')) continue;
    const current = node.nodeValue ?? '';
    let translation = originalText.get(node);
    if (!translation || current !== translation.rendered) {
      translation = { source: current, rendered: current };
    }

    const rendered = translateText(translation.source, language) ?? translation.source;
    if (rendered !== current) node.nodeValue = rendered;
    translation.rendered = rendered;
    originalText.set(node, translation);
  }

  document.body.querySelectorAll<HTMLElement>('*:not([data-no-translate="true"] *)').forEach((element) => {
    let attributes = originalAttributes.get(element);
    if (!attributes) {
      attributes = new Map();
      originalAttributes.set(element, attributes);
    }

    ['placeholder', 'aria-label', 'title'].forEach((attribute) => {
      const current = element.getAttribute(attribute);
      if (current === null) return;
      let translation = attributes!.get(attribute);
      if (!translation || current !== translation.rendered) {
        translation = { source: current, rendered: current };
      }

      const rendered = translateText(translation.source, language) ?? translation.source;
      if (rendered !== current) element.setAttribute(attribute, rendered);
      translation.rendered = rendered;
      attributes!.set(attribute, translation);
    });
  });
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return isLanguage(saved) ? saved : 'en';
    } catch (error) {
      console.error('Could not read the saved language preference:', error);
      return 'en';
    }
  });

  const setLanguage = (nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLanguage);
    } catch (error) {
      console.error('Could not save the language preference:', error);
    }
  };

  useEffect(() => {
    document.documentElement.lang = language;
    translateDocument(language);

    const observer = new MutationObserver(() => translateDocument(language));
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'aria-label', 'title'],
    });

    return () => observer.disconnect();
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage,
    t: (key) => translations[language][key],
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider.');
  return context;
}
