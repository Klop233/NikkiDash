import { useEffect, useState } from 'preact/hooks';
import { useI18n } from '../i18n';
import { AppearanceControls, Brand } from '../components/Brand';
import { IconChevronDown, IconError, IconEye, IconLock, IconOffline, IconRefresh, IconUser, IconWarning } from '../components/Icons';
import type { AuthInfo } from '../api/types';

export function EntryPage(props: {
  booting: boolean;
  bootError: string | null;
  onRetry: () => void;
  resolvedTheme: 'dark' | 'light';
  onToggleTheme: () => void;
  children: preact.ComponentChildren;
}) {
  const { t: { connection } } = useI18n();
  return (
    <div class="entry">
      <header class="entry-header">
        <Brand />
        <AppearanceControls resolvedTheme={props.resolvedTheme} onToggleTheme={props.onToggleTheme} />
      </header>
      <main class="entry-main">
        <div class="entry-card">
          {props.bootError ? (
            <div class="connection-state">
              <div class="connection-icon"><IconOffline /></div>
              <h1>{connection.failed}</h1>
              <p>{connection.description}</p>
              <div class="connection-error mono" role="alert">{props.bootError}</div>
              <button class="btn btn-primary" type="button" disabled={props.booting} onClick={props.onRetry}>
                {props.booting ? <span class="spinner" /> : <IconRefresh />}
                {props.booting ? connection.loading : connection.retry}
              </button>
              <details>
                <summary>{connection.help}<IconChevronDown /></summary>
                <ol>
                  <li>{connection.network}</li>
                  <li>{connection.services}</li>
                </ol>
              </details>
            </div>
          ) : props.booting ? (
            <div class="connection-state" role="status">
              <div class="connection-icon"><span class="spinner" /></div>
              <h1>{connection.loading}</h1>
              <p>{connection.checking}</p>
            </div>
          ) : props.children}
        </div>
      </main>
    </div>
  );
}

export function LoginPage(props: {
  authInfo: AuthInfo | null;
  expiredNotice: boolean;
  onLogin: (username: string, password: string, remember: boolean) => Promise<void>;
  onGuestLogin: () => Promise<void>;
  onNoAuthLogin?: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [username, setUsername] = useState('root');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => !(props.authInfo?.wan_warning ?? false));
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (props.authInfo) {
      setRemember(!props.authInfo.wan_warning);
    }
  }, [props.authInfo?.wan_warning]);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (busy || !username.trim()) return;
    setError('');
    setBusy(true);
    try {
      await props.onLogin(username.trim(), password, remember);
    } catch (err) {
      setError((err as Error)?.message || t.login.failed);
    } finally {
      setBusy(false);
      setShowPassword(false);
      setPassword('');
    }
  };

  const handleGuest = async () => {
    setError('');
    setBusy(true);
    try {
      await props.onGuestLogin();
    } catch (err) {
      setError((err as Error)?.message || t.login.failed);
    } finally {
      setBusy(false);
    }
  };

  const handleNoAuth = async () => {
    if (!props.onNoAuthLogin) return;
    setError('');
    setBusy(true);
    try {
      await props.onNoAuthLogin();
    } catch (err) {
      setError((err as Error)?.message || t.login.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="login-body">
      <h1>{t.login.title}</h1>
      <p>{t.login.subtitle}</p>

      {props.expiredNotice && (
        <div class="alert alert-warning" role="status">
          <IconWarning className="alert-icon" />
          <div class="alert-body">{t.login.expired}</div>
        </div>
      )}

      {props.authInfo?.wan_warning && (
        <div class="alert alert-danger" role="alert">
          <IconError className="alert-icon" />
          <div class="alert-body">{t.login.wanBanner}</div>
        </div>
      )}

      {error && (
        <div class="alert alert-danger" role="alert">
          <IconError className="alert-icon" />
          <div class="alert-body">{error}</div>
        </div>
      )}

      <form class="stack" aria-busy={busy} onSubmit={handleSubmit}>
        <div class="field">
          <label class="field-label" for="nd-user">
            {t.login.username}
          </label>
          <div class="login-input">
            <IconUser />
            <input
              id="nd-user"
              class="input"
              type="text"
              autocomplete="username"
              value={username}
              onInput={(e) => setUsername((e.currentTarget as HTMLInputElement).value)}
              disabled={busy}
              required
            />
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="nd-pass">
            {t.login.password}
          </label>
          <div class="login-input">
            <IconLock />
            <input
              id="nd-pass"
              class={`input ${error ? 'input-error' : ''}`}
              type={showPassword ? 'text' : 'password'}
              disabled={busy}
              autocomplete="current-password"
              value={password}
              onInput={(e) => setPassword((e.currentTarget as HTMLInputElement).value)}
            />
            <button type="button" class="icon-btn" disabled={busy}
              aria-label={showPassword ? t.login.hidePassword : t.login.showPassword}
              onClick={() => setShowPassword((v) => !v)}>
              <IconEye hidden={showPassword} />
            </button>
          </div>
        </div>

        <div class="field" style={{ gap: '4px' }}>
          <label class="check-row">
            <input
              type="checkbox"
              checked={remember}
              disabled={busy}
              onChange={(e) => setRemember((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>{t.login.remember}</span>
          </label>
          <span class="field-hint">{remember ? t.login.rememberHint : t.login.sessionHint}</span>
        </div>

        <button class="btn btn-lg btn-primary" type="submit" disabled={busy || !username.trim()}>
          {busy ? t.login.loggingIn : t.login.submit}
        </button>
      </form>

      {props.authInfo?.lan_noauth_enabled && props.onNoAuthLogin && (
        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
          <button
            type="button"
            class="btn btn-lg"
            disabled={busy}
            onClick={handleNoAuth}
            style={{ width: '100%' }}
          >
            {t.login.noauthButton}
          </button>
        </div>
      )}

      {props.authInfo?.lan_guest_enabled && (
        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
          <button
            type="button"
            class="btn btn-lg"
            disabled={busy}
            onClick={handleGuest}
            style={{ width: '100%' }}
          >
            {t.login.guestButton}
          </button>
        </div>
      )}
    </div>
  );
}
