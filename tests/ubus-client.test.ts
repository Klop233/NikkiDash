import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ubusCall,
  setSessionSid,
  clearSessionSid,
  getSessionSid,
  saveStoredSession,
  loadStoredSession,
  setAuthExpiredHandler,
  setAutoRenewHandler,
  splitUtf8Chunks,
  RpcError
} from '../frontend/src/api/ubus';

describe('ubus HTTP client security & resilience', () => {
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    clearSessionSid();
    setAuthExpiredHandler(null);
    setAutoRenewHandler(null);
  });

  afterEach(() => {
    globalThis.fetch = origFetch;
  });

  it('keeps SID strictly in memory and sends via Authorization Bearer with credentials=omit', async () => {
    setSessionSid('0123456789abcdef0123456789abcdef');
    expect(document.cookie).toBe('');
    expect(localStorage.length).toBe(0);

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1, result: { ok: true } })
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const res = await ubusCall<{ ok: boolean }>('nikki-dash', 'get_status', {});
    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('/ubus/call/nikki-dash');
    expect(init.credentials).toBe('omit');
    expect(init.headers['Authorization']).toBe('Bearer 0123456789abcdef0123456789abcdef');
  });

  it('clears SID and fires expired handler on -32001 session not found', async () => {
    setSessionSid('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    const onExp = vi.fn();
    setAuthExpiredHandler(onExp);

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1, error: { code: -32001, message: 'Session not found' } })
    }) as unknown as typeof fetch;

    await expect(ubusCall('nikki-dash', 'get_status')).rejects.toBeInstanceOf(RpcError);
    expect(getSessionSid()).toBe('');
    expect(onExp).toHaveBeenCalledTimes(1);
  });

  it('probes session.access on -32002 and triggers expired handler when SID is actually dead', async () => {
    setSessionSid('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
    const onExp = vi.fn();
    setAuthExpiredHandler(onExp);

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 1, error: { code: -32002, message: 'Access denied' } })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 2, error: { code: -32002, message: 'Access denied' } })
      }) as unknown as typeof fetch;

    await expect(ubusCall('nikki-dash', 'get_status')).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(getSessionSid()).toBe('');
    expect(onExp).toHaveBeenCalledTimes(1);
  });

  it('silently auto-renews once across concurrent expired requests and retries transparently', async () => {
    setSessionSid('11111111111111111111111111111111');
    const onExp = vi.fn();
    setAuthExpiredHandler(onExp);

    const renewedSid = '22222222222222222222222222222222';
    const renewFn = vi.fn().mockImplementation(async () => {
      setSessionSid(renewedSid);
      return renewedSid;
    });
    setAutoRenewHandler(renewFn);

    globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const auth = (init.headers as Record<string, string>)['Authorization'];
      if (auth === `Bearer ${renewedSid}`) {
        return {
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 2, result: { ok: true, renewed: true } })
        };
      }
      return {
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 1, error: { code: -32001, message: 'Session not found' } })
      };
    }) as unknown as typeof fetch;

    const [r1, r2] = await Promise.all([
      ubusCall<{ ok: boolean; renewed: boolean }>('nikki-dash', 'get_status'),
      ubusCall<{ ok: boolean; renewed: boolean }>('nikki-dash', 'get_profiles')
    ]);

    expect(r1.renewed).toBe(true);
    expect(r2.renewed).toBe(true);
    expect(renewFn).toHaveBeenCalledTimes(1);
    expect(onExp).not.toHaveBeenCalled();
    expect(getSessionSid()).toBe(renewedSid);
  });

  it('falls back to auth expired handler when auto-renew returns null', async () => {
    setSessionSid('33333333333333333333333333333333');
    const onExp = vi.fn();
    setAuthExpiredHandler(onExp);
    setAutoRenewHandler(vi.fn().mockResolvedValue(null));

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1, error: { code: -32001, message: 'Session not found' } })
    }) as unknown as typeof fetch;

    await expect(ubusCall('nikki-dash', 'get_status')).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(getSessionSid()).toBe('');
    expect(onExp).toHaveBeenCalledTimes(1);
  });

  it('persists session across refresh via sessionStorage/localStorage without cookies and clears both on logout', () => {
    const sess = {
      sid: 'cccccccccccccccccccccccccccccccc',
      username: 'root',
      isGuest: false,
      isAdmin: true,
      expiresAt: Date.now() + 3600_000
    };
    saveStoredSession(sess, false);
    expect(document.cookie).toBe('');
    expect(loadStoredSession()?.sid).toBe(sess.sid);
    expect(localStorage.getItem('nikki_dash_session_v1')).toBeNull();

    saveStoredSession(sess, true);
    expect(localStorage.getItem('nikki_dash_session_v1')).not.toBeNull();

    clearSessionSid();
    expect(loadStoredSession()).toBeNull();
    expect(sessionStorage.getItem('nikki_dash_session_v1')).toBeNull();
    expect(localStorage.getItem('nikki_dash_session_v1')).toBeNull();
  });

  it('splits large UTF-8 YAML into base64 chunks under uhttpd 64 KiB POST limit', () => {
    const bigYaml = 'proxies:\n' + '  - name: "节点-🚀"\n'.repeat(3000);
    const chunks = splitUtf8Chunks(bigYaml, 28 * 1024);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) {
      expect(c.length).toBeLessThan(48 * 1024);
    }
    // Reassemble and verify exact round-trip
    const rawParts = chunks.map((b64) => {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    });
    const total = rawParts.reduce((a, b) => a + b.length, 0);
    const joined = new Uint8Array(total);
    let offset = 0;
    for (const p of rawParts) {
      joined.set(p, offset);
      offset += p.length;
    }
    expect(new TextDecoder().decode(joined)).toBe(bigYaml);
  });
});
