import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  IconOverview,
  IconProxies,
  IconConnections,
  IconRules,
  IconProfiles,
  IconSettings,
  IconCode,
  IconLogs,
  IconShield,
  IconMenu,
  IconSpark,
  IconClose,
  IconSignOut,
  IconWarning,
  IconChevronRight
} from './Icons';
import { useI18n } from '../i18n';
import { AppearanceControls, Brand } from './Brand';
import type { ProxyMode, SessionState, StatusResponse } from '../api/types';

export type PageId =
  | 'overview'
  | 'proxies'
  | 'connections'
  | 'rules'
  | 'profiles'
  | 'settings'
  | 'yaml'
  | 'logs'
  | 'panel'
  | 'onboarding';

export function Layout(props: {
  page: PageId;
  onNavigate: (p: PageId) => void;
  session: SessionState;
  status: StatusResponse | null;
  profileDisplayName?: string;
  resolvedTheme: 'dark' | 'light';
  onToggleTheme: () => void;
  statusError: string | null;
  onRefreshStatus: () => void;
  onToggleService: (nextRunning: boolean) => void;
  onModeChange: (mode: ProxyMode) => void;
  onLogout: () => void;
  busyAction: boolean;
  children: ComponentChildren;
}) {
  const { t, lang } = useI18n();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
    window.scrollTo(0, 0);
  }, [props.page]);

  useEffect(() => {
    if (!drawerOpen) return;
    const desktop = window.matchMedia('(min-width: 768px)');
    const close = () => setDrawerOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    closeButton.current?.focus();
    desktop.addEventListener('change', close);
    window.addEventListener('keydown', onKey);
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('keydown', onKey);
      menuButton.current?.focus();
    };
  }, [drawerOpen]);

  const navGroups: Array<{
    id: string;
    label: string;
    items: Array<{ id: PageId; label: string; icon: (p: { className?: string }) => preact.JSX.Element }>;
  }> = [
    {
      id: 'nav-runtime',
      label: t.nav.groupRuntime,
      items: [
        { id: 'overview', label: t.nav.overview, icon: IconOverview },
        { id: 'proxies', label: t.nav.proxies, icon: IconProxies },
        { id: 'connections', label: t.nav.connections, icon: IconConnections },
        { id: 'rules', label: t.nav.rules, icon: IconRules }
      ]
    },
    {
      id: 'nav-config',
      label: t.nav.groupConfig,
      items: [
        { id: 'profiles', label: t.nav.profiles, icon: IconProfiles },
        { id: 'settings', label: t.nav.settings, icon: IconSettings },
        { id: 'yaml', label: t.nav.yaml, icon: IconCode }
      ]
    },
    {
      id: 'nav-system',
      label: t.nav.groupSystem,
      items: [
        { id: 'logs', label: t.nav.logs, icon: IconLogs },
        { id: 'panel', label: t.nav.panel, icon: IconShield },
        { id: 'onboarding', label: t.nav.onboarding, icon: IconSpark }
      ]
    }
  ];

  const mobileTabs: Array<{ id: PageId; label: string; icon: (p: { className?: string }) => preact.JSX.Element }> = [
    { id: 'overview', label: lang === 'en-US' ? 'Home' : '总览', icon: IconOverview },
    { id: 'proxies', label: lang === 'en-US' ? 'Proxy' : '代理', icon: IconProxies },
    { id: 'connections', label: lang === 'en-US' ? 'Conn' : '连接', icon: IconConnections },
    { id: 'profiles', label: lang === 'en-US' ? 'Profiles' : '配置', icon: IconProfiles },
    { id: 'settings', label: lang === 'en-US' ? 'Settings' : '设置', icon: IconSettings }
  ];

  const running = props.status?.running ?? false;
  const activeTaskCount = props.status?.active_tasks?.length ?? 0;
  const isBusy = props.busyAction || activeTaskCount > 0;
  const unavailable = !props.status || !!props.statusError;
  const currentMode = props.status?.mode;
  const english = lang === 'en-US';
  const accountAction =
    props.session.isGuest || props.session.isNoAuth ? (english ? 'Admin sign in' : '管理员登录') : t.status.logout;
  const statusLabel = props.statusError ? (english ? 'Offline' : '连接异常')
    : !props.status ? t.common.loading : isBusy ? t.status.busy : running ? t.status.running : t.status.stopped;
  const profileLabel =
    props.profileDisplayName ||
    (props.status?.profile ? props.status.profile.replace(/^(file|subscription):/, '') : t.status.noProfile);
  const avatarText =
    (props.session.isNoAuth
      ? (lang === 'en-US' ? 'N' : '免')
      : props.session.isGuest
        ? (lang === 'en-US' ? 'G' : '客')
        : props.session.username.slice(0, 1).toUpperCase()) || 'U';
  const versionText = `v${props.status?.dash_version || '0.9.1'}`;

  const navigate = (p: PageId) => {
    props.onNavigate(p);
    setDrawerOpen(false);
  };

  return (
    <div class="app-shell">
      <div class={`sidebar-backdrop ${drawerOpen ? 'open' : ''}`} onClick={() => setDrawerOpen(false)} />

      <aside id="navigation" class={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label={english ? 'Navigation' : '主导航'}>
        <div class="sidebar-header">
          <button type="button" class="sidebar-brand" onClick={() => navigate('overview')} title={`${t.appName} ${versionText}`}>
            <Brand />
          </button>
          <button type="button" ref={closeButton} class="icon-btn drawer-close" aria-label={t.common.close} onClick={() => setDrawerOpen(false)}>
            <IconClose />
          </button>
        </div>

        <nav class="sidebar-nav" aria-label={english ? 'Pages' : '功能导航'}>
          {navGroups.map((g) => (
            <div key={g.id} class="nav-group">
              <div id={g.id} class="nav-group-label">
                {g.label}
              </div>
              <div class="nav-items" role="group" aria-labelledby={g.id}>
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const active = props.page === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      class={`nav-item ${active ? 'active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      title={item.label}
                      aria-label={item.label}
                      onClick={() => navigate(item.id)}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div class="sidebar-footer">
          <span class="user-avatar" aria-hidden="true">{avatarText}</span>
          <div class="sidebar-user">
            <strong>{props.session.isNoAuth ? t.status.noauth : props.session.isGuest ? t.status.guest : props.session.username}</strong>
            <span class="sidebar-version">{versionText}</span>
          </div>
          <button type="button" class="icon-btn" title={accountAction} aria-label={accountAction}
            onClick={props.onLogout}>
            <IconSignOut />
          </button>
        </div>
      </aside>

      <div class="main-area" inert={drawerOpen}>
        <header class="topbar">
          <div class="topbar-left">
            <button
              type="button"
              class="menu-btn"
              ref={menuButton}
              aria-controls="navigation"
              aria-expanded={drawerOpen}
              aria-label={english ? 'Open navigation' : '打开导航菜单'}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <IconMenu />
            </button>

            <span class={`badge service-status ${props.statusError ? 'badge-red' : isBusy ? 'badge-amber' : running ? 'badge-green' : ''}`}>
              {(isBusy || (!props.status && !props.statusError)) ? <span class="spinner" /> : <span class="status-dot" />}
              {statusLabel}
            </span>

            <button
              type="button"
              class="profile-chip"
              disabled={!props.status}
              title={`${t.status.activeProfile}: ${props.status?.profile || '—'}`}
              onClick={() => navigate('profiles')}
            >
              <span class="profile-chip-text">{props.status ? profileLabel : '—'}</span>
              <IconChevronRight />
            </button>
          </div>

          <div class="topbar-right">
            {props.page !== 'overview' && (
              <div class="segmented topbar-desktop-only" role="group" aria-label={english ? 'Proxy mode' : '代理模式'}>
                {(['rule', 'global', 'direct'] as ProxyMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    class={currentMode === m ? 'active' : ''}
                    aria-pressed={currentMode === m}
                    disabled={!running || !props.status?.controller.reachable || isBusy || unavailable}
                    onClick={() => props.onModeChange(m)}
                  >
                    {t.status[m]}
                  </button>
                ))}
              </div>
            )}
            <label
              class="switch"
              title={running ? t.status.stop : t.status.start}
            >
              <input
                type="checkbox"
                aria-label={english ? (running ? 'Stop proxy' : 'Start proxy') : (running ? '停止代理服务' : '启动代理服务')}
                checked={running}
                disabled={isBusy || unavailable}
                onChange={(e) => {
                  const target = e.currentTarget as HTMLInputElement;
                  const desired = target.checked;
                  target.checked = running;
                  props.onToggleService(desired);
                }}
              />
              <span class="switch-track" />
              <span class="topbar-desktop-only">{english ? 'Proxy service' : '代理服务'}</span>
            </label>
            <span class="topbar-divider" aria-hidden="true" />
            <AppearanceControls resolvedTheme={props.resolvedTheme} onToggleTheme={props.onToggleTheme} />
          </div>
        </header>

        <main class="content-container">
          {props.statusError && (props.status || props.page !== 'overview') && (
            <div class="alert alert-warning" role="alert">
              <IconWarning className="alert-icon" />
              <div class="alert-body">
                {english ? 'Status unavailable. Data may be outdated.' : '状态更新失败，当前数据可能已过期。'} {props.statusError}
              </div>
              <button type="button" class="btn" onClick={props.onRefreshStatus}>{t.common.retry}</button>
            </div>
          )}
          {props.children}
        </main>
      </div>

      <nav inert={drawerOpen} class="mobile-bottom-nav" aria-label={english ? 'Quick access' : '底部快捷导航'}>
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = props.page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              class={`mobile-tab ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <Icon />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
