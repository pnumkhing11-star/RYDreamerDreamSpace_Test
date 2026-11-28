import React, { useEffect } from 'react';
import { GENERATED_MEDIA } from '../data/worldSeed';
import { TRANSLATIONS, type UILanguage } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  language: UILanguage;
  onChangeLanguage: (lang: UILanguage) => void;
  onStart: () => void;
  authClaimed: boolean;
  authenticated: boolean;
  onOpenAuth: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  language,
  onChangeLanguage,
  onStart,
  authClaimed,
  authenticated,
  onOpenAuth,
}) => {
  const t = TRANSLATIONS[language];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#f6f1e6] text-stone-900">
      {/* Illustrated Key-Art Backdrop with calm left negative space */}
      <img
        src={GENERATED_MEDIA.titleArt}
        alt="RYDreamer's Dream Spaces floating islands and flying whales"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#f8f3e8]/92 via-[#f8f3e8]/58 to-transparent"
      />

      {/* Minimal top-right language + install utility */}
      <div className="relative z-10 flex items-center justify-end gap-3 p-5">
        <label htmlFor="title-lang-select" className="sr-only">
          {t.languageLabel}
        </label>
        <select
          id="title-lang-select"
          value={language}
          onChange={(e) => onChangeLanguage(e.target.value as UILanguage)}
          className="rounded-lg border border-stone-300 bg-[#faf6ee]/95 px-3 py-1.5 text-xs font-medium text-stone-800 shadow-sm cursor-pointer"
        >
          <option value="th">ไทย (TH)</option>
          <option value="en">English (EN)</option>
          <option value="zh">中文 (ZH)</option>
          <option value="ja">日本語 (JA)</option>
        </select>
        <PWAInstallButton />
      </div>

      {/* Left-third negative-space composition with bespoke inline SVG crest emblem */}
      <section className="relative z-10 flex h-[calc(100%-76px)] flex-col justify-between px-6 pb-8 pt-6 md:px-14 md:pb-12">
        <div className="max-w-lg my-auto">
          <svg
            viewBox="0 0 88 88"
            className="mb-4 h-16 w-16 text-amber-800"
            aria-hidden="true"
          >
            <circle cx="44" cy="44" r="40" fill="#fbf6eb" stroke="#b47b2b" strokeWidth="2.5" />
            <path d="M22 52 L44 66 L66 52 L58 44 L30 44 Z" fill="#94a3b8" />
            <path d="M26 44 L44 35 L62 44 L44 51 Z" fill="#6ba88b" />
            <rect x="37" y="28" width="14" height="16" fill="#fffdf8" stroke="#85581b" strokeWidth="1.2" />
            <polygon points="34,29 44,18 54,29" fill="#d49b38" />
            <path d="M16 26 Q24 19 33 24 Q39 27 44 23 Q38 30 30 30 Q22 30 16 26 Z" fill="#3b5b8c" />
          </svg>

          <h1 className="font-display text-4xl font-bold tracking-tight text-stone-900 md:text-5xl text-balance">
            {t.appTitle}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-stone-700 md:text-lg max-w-md">
            {t.subtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="rounded-lg bg-stone-900 px-6 py-3 text-sm font-semibold text-[#faf6ee] shadow-md hover:bg-stone-800 active:scale-[0.99] transition-all whitespace-nowrap cursor-pointer"
            >
              {t.enterWorld}
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg border border-stone-400 bg-[#faf6ee]/95 px-4 py-3 text-sm font-medium text-stone-800 hover:bg-stone-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              {authenticated
                ? 'ปลดล็อกสิทธิ์เอเจนซีแล้ว'
                : authClaimed
                  ? 'ปลดล็อกรหัสผ่านเอเจนซี'
                  : 'ตั้งรหัสผ่านเอเจนซีครั้งแรก'}
            </button>
          </div>
        </div>

        <p className="text-xs font-medium text-stone-700">
          {t.controlsHint}
        </p>
      </section>
    </main>
  );
};
