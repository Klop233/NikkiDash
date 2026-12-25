import { useI18n } from '../i18n';
import { IconMoon, IconSun } from './Icons';

export function Brand() {
  return (
    <span class="brand">
      <svg viewBox="0 0 36 36" width="36" height="36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="var(--accent)" />
        <path d="M9 26 13 10 23 26 25.5 16" stroke="white" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="27" cy="10" r="2.6" fill="#9feaff" />
      </svg>
      <span class="brand-wordmark">NikkiDash</span>
    </span>
  );
}

export function AppearanceControls(props: { resolvedTheme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const { lang, setLang, t } = useI18n();
  const dark = props.resolvedTheme === 'dark';
  const themeLabel = dark ? t.common.lightTheme : t.common.darkTheme;
  return (
    <div class="appearance">
      <button type="button" class="icon-btn" onClick={props.onToggleTheme} aria-label={themeLabel} title={themeLabel}>
        {dark ? <IconSun /> : <IconMoon />}
      </button>
      <button type="button" class="icon-btn language-btn"
        onClick={() => setLang(lang === 'zh-CN' ? 'en-US' : 'zh-CN')}
        title={lang === 'zh-CN' ? 'English' : '简体中文'}>
        {lang === 'zh-CN' ? 'EN' : '中文'}
      </button>
    </div>
  );
}
