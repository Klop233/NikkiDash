import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, '../package/nikki-dash');

describe('Static security invariants for OpenWrt package', () => {
  it('ACL grants only nikki-dash methods and never generic uci/file/exec/rc/service/luci.nikki', () => {
    const acl = JSON.parse(
      readFileSync(path.join(pkgRoot, 'files/usr/share/rpcd/acl.d/nikki-dash.json'), 'utf8')
    );

    // Unauthenticated only gets auth_info
    expect(acl.unauthenticated.read.ubus).toEqual({ 'nikki-dash': ['auth_info'] });
    expect(acl.unauthenticated.write).toBeUndefined();

    // Neither nikki-dash nor nikki-dash-guest may grant forbidden generic objects
    const forbidden = ['uci', 'file', 'exec', 'rc', 'service', 'system', 'luci', 'luci.nikki'];
    for (const group of ['nikki-dash', 'nikki-dash-guest']) {
      const readObjs = Object.keys(acl[group].read.ubus);
      const writeObjs = Object.keys(acl[group].write.ubus);
      for (const f of forbidden) {
        expect(readObjs).not.toContain(f);
        expect(writeObjs).not.toContain(f);
      }
    }

    // Guest ACL must NOT include set_access or package management RPCs
    expect(acl['nikki-dash-guest'].write.ubus['nikki-dash']).not.toContain('set_access');
    expect(acl['nikki-dash-guest'].write.ubus['nikki-dash']).not.toContain('install_core');
    expect(acl['nikki-dash-guest'].write.ubus['nikki-dash']).not.toContain('remove_luci_nikki');
  });

  it('init.d script never passes -a (no_ubusauth) or -X (CORS) and defaults to lan_auth on port 18080', () => {
    const initScript = readFileSync(path.join(pkgRoot, 'files/etc/init.d/nikki-dash'), 'utf8');
    const defaultCfg = readFileSync(path.join(pkgRoot, 'files/etc/config/nikki_dash'), 'utf8');

    expect(initScript).not.toMatch(/procd_append_param command.*\s-a(\s|$)/);
    expect(initScript).not.toMatch(/procd_append_param command.*\s-X(\s|$)/);
    expect(initScript).toContain('-S -D');
    expect(initScript).toContain('lan_auth|lan_guest|lan_noauth|wan_https');
    expect(initScript).toContain("rpcd.nikki_dash_noauth.read='nikki-dash'");
    expect(initScript).toContain("rpcd.nikki_dash_noauth.write='nikki-dash'");
    expect(defaultCfg).toContain("option access_mode 'lan_auth'");
    expect(defaultCfg).toContain("option http_port '18080'");
    expect(defaultCfg).toContain("option wan_risk_acknowledged '0'");
  });

  it('lan_noauth uses only nikki-dash ACL, revokes on switch, and cleans up on uninstall', () => {
    const accessUc = readFileSync(path.join(pkgRoot, 'files/usr/share/nikki-dash/lib/access.uc'), 'utf8');
    const revokeUc = readFileSync(path.join(pkgRoot, 'files/usr/libexec/nikki-dash/revoke_guest.uc'), 'utf8');
    const mk = readFileSync(path.join(pkgRoot, 'Makefile'), 'utf8');

    expect(accessUc).toContain("access_mode == 'lan_noauth'");
    expect(accessUc).toContain("'nikki_dash_noauth'");
    expect(accessUc).toContain("'nikki-dash-noauth'");
    expect(accessUc).not.toMatch(/nikki_dash_noauth.*['"]\*['"]/);
    expect(revokeUc).toContain('nikki-dash-noauth');
    expect(mk).toContain('rpcd.nikki_dash_noauth');
  });

  it('APK build scripts emit .post-upgrade and only promote init script .apk-new files (never /etc/config)', () => {
    const scriptsRoot = path.resolve(__dirname, '../scripts');
    for (const file of ['build-apk.mjs', 'build-bundle.mjs']) {
      const src = readFileSync(path.join(scriptsRoot, file), 'utf8');
      expect(src).toContain("'.post-upgrade'");
      expect(src).toContain('/etc/init.d/nikki-dash.apk-new');
      expect(src).not.toMatch(/mv\s+-f\s+\/etc\/config\//);
    }
    const bundleSrc = readFileSync(path.join(scriptsRoot, 'build-bundle.mjs'), 'utf8');
    expect(bundleSrc).toContain('/etc/init.d/nikki.apk-new');
  });

  it('Makefile does not hard-depend on nikki or luci-app-nikki and never modifies /etc/config/nikki in postinst', () => {
    const mk = readFileSync(path.join(pkgRoot, 'Makefile'), 'utf8');
    const dependsMatch = mk.match(/^  DEPENDS:=.+$/m);
    expect(dependsMatch).not.toBeNull();
    expect(dependsMatch![0]).not.toContain('luci-app-nikki');
    expect(dependsMatch![0]).not.toMatch(/\+nikki(\s|$)/);
    expect(mk).toContain('PKGARCH:=all');
    expect(mk).toContain('/etc/config/nikki_dash');
    expect(mk).not.toMatch(/\/etc\/init\.d\/nikki\s+(start|restart|enable)/);
  });

  it('backend ucode never exposes a generic Mihomo passthrough method or calls rpcd-hosted objects synchronously', () => {
    const rpc = readFileSync(path.join(pkgRoot, 'files/usr/share/rpcd/ucode/nikki-dash'), 'utf8');
    const mihomo = readFileSync(path.join(pkgRoot, 'files/usr/share/nikki-dash/lib/mihomo.uc'), 'utf8');
    const diag = readFileSync(path.join(pkgRoot, 'files/usr/share/nikki-dash/lib/diagnostics.uc'), 'utf8');
    const access = readFileSync(path.join(pkgRoot, 'files/usr/share/nikki-dash/lib/access.uc'), 'utf8');
    expect(rpc).not.toMatch(/\bapi\s*:\s*\{/);
    expect(mihomo).not.toMatch(/export function mihomo_request/);
    expect(mihomo).not.toContain('popen(');
    for (const src of [rpc, mihomo, diag, access]) {
      expect(src).not.toMatch(/ubus\.call\s*\(\s*['"](session|luci-rpc|luci|uci|file|iwinfo|rc)['"]/);
    }
  });

  it('LuCI Services entry registers under admin/services/nikki-dash with least-privilege ACL', () => {
    const menu = JSON.parse(
      readFileSync(path.join(pkgRoot, 'files/usr/share/luci/menu.d/luci-app-nikki-dash.json'), 'utf8')
    );
    expect(menu['admin/services/nikki-dash']).toBeDefined();
    expect(menu['admin/services/nikki-dash'].title).toBe('NikkiDash');
    expect(menu['admin/services/nikki-dash'].action.path).toBe('nikki-dash/settings');

    const luciAcl = JSON.parse(
      readFileSync(path.join(pkgRoot, 'files/usr/share/rpcd/acl.d/luci-app-nikki-dash.json'), 'utf8')
    )['luci-app-nikki-dash'];
    expect(luciAcl.read.uci).toEqual(['nikki_dash']);
    expect(luciAcl.write.uci).toEqual(['nikki_dash']);
    expect(luciAcl.read.file).toBeUndefined();
    expect(luciAcl.write.file).toBeUndefined();
    expect(Object.keys(luciAcl.write.ubus)).toEqual(['nikki-dash']);
  });
});
