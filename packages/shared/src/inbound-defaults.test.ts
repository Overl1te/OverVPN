import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { vlessRealityInboundSettingsSchema } from '../dist/schemas.js';
import type {
  Hysteria2InboundSettings,
  TrojanInboundSettings,
  VlessRealityInboundSettings,
  VlessXhttpTlsInboundSettings,
} from './schemas.ts';
import {
  applyVpnPublicHostFallback,
  applyVpnTlsPathsFallback,
  buildDefaultInboundSettings,
} from './inbound-defaults.ts';

describe('buildDefaultInboundSettings', () => {
  it('uses configured public host instead of example.com', () => {
    const settings = buildDefaultInboundSettings('HYSTERIA2', {
      publicHost: 'vpn.overl1te-private.online',
    }) as Hysteria2InboundSettings;
    assert.equal(settings.publicHost, 'vpn.overl1te-private.online');
    assert.equal(settings.tls.sni, 'vpn.overl1te-private.online');
    assert.deepEqual(settings.tls.domains, ['vpn.overl1te-private.online']);
  });

  it('includes alternative ACME ports when they differ from 80/443', () => {
    const settings = buildDefaultInboundSettings('TROJAN', {
      publicHost: 'vpn.example.org',
      acmeHttpPort: 8081,
      acmeTlsPort: 8443,
    }) as TrojanInboundSettings;
    assert.equal(settings.tls.mode, 'ACME');
    if (settings.tls.mode === 'ACME') {
      assert.equal(settings.tls.alternativeHttpPort, 8081);
      assert.equal(settings.tls.alternativeTlsPort, 8443);
      assert.equal(settings.tls.disableTlsAlpnChallenge, true);
    }
  });

  it('omits alternative ACME ports on standard 80/443', () => {
    const settings = buildDefaultInboundSettings('HYSTERIA2', {
      publicHost: 'vpn.example.org',
      acmeHttpPort: 80,
      acmeTlsPort: 443,
    }) as Hysteria2InboundSettings;
    assert.equal(settings.tls.mode, 'ACME');
    if (settings.tls.mode === 'ACME') {
      assert.equal(settings.tls.alternativeHttpPort, undefined);
      assert.equal(settings.tls.alternativeTlsPort, undefined);
      assert.equal(settings.tls.disableTlsAlpnChallenge, false);
    }
  });

  it('defaults to FILES TLS when install cert paths are provided', () => {
    const settings = buildDefaultInboundSettings('HYSTERIA2', {
      publicHost: 'vpn.example.org',
      acmeHttpPort: 8081,
      acmeTlsPort: 8443,
      tlsCertificatePath: '/var/lib/sing-box-certs/vpn-fullchain.pem',
      tlsKeyPath: '/var/lib/sing-box-certs/vpn-privkey.pem',
    }) as Hysteria2InboundSettings;
    assert.equal(settings.tls.mode, 'FILES');
    if (settings.tls.mode === 'FILES') {
      assert.equal(settings.tls.certificatePath, '/var/lib/sing-box-certs/vpn-fullchain.pem');
      assert.equal(settings.tls.keyPath, '/var/lib/sing-box-certs/vpn-privkey.pem');
      assert.equal(settings.tls.sni, 'vpn.example.org');
    }
  });

  it('preserves listen overrides when switching presets', () => {
    const settings = buildDefaultInboundSettings(
      'SHADOWSOCKS',
      {
        publicHost: 'vpn.host.test',
        singBoxTcpPort: 4443,
      },
      {
        listenHost: '127.0.0.1',
        listenPort: 9443,
        publicHost: 'vpn.host.test',
        enabled: false,
      },
    );
    assert.equal(settings.listenHost, '127.0.0.1');
    assert.equal(settings.listenPort, 9443);
    assert.equal(settings.enabled, false);
    assert.equal(settings.publicHost, 'vpn.host.test');
  });

  it('uses FILES TLS with clientInsecure for IP public hosts when cert paths exist', () => {
    const settings = buildDefaultInboundSettings('HYSTERIA2', {
      publicHost: '45.88.15.78',
      tlsCertificatePath: '/var/lib/sing-box-certs/vpn-fullchain.pem',
      tlsKeyPath: '/var/lib/sing-box-certs/vpn-privkey.pem',
    }) as Hysteria2InboundSettings;
    assert.equal(settings.tls.mode, 'FILES');
    assert.equal(settings.tls.clientInsecure, true);
    assert.equal(settings.tls.sni, '45.88.15.78');
    if (settings.tls.mode === 'FILES') {
      assert.equal(settings.tls.certificatePath, '/var/lib/sing-box-certs/vpn-fullchain.pem');
    }
  });

  it('refuses ACME defaults for an IP public host without certificate files', () => {
    assert.throws(
      () =>
        buildDefaultInboundSettings('TROJAN', {
          publicHost: '45.88.15.78',
        }),
      /IP public hosts cannot use/,
    );
  });

  it("sets a default Let's Encrypt contact email from the public host", () => {
    const settings = buildDefaultInboundSettings('HYSTERIA2', {
      publicHost: 'vpn.example.org',
    }) as Hysteria2InboundSettings;
    assert.equal(settings.tls.mode, 'ACME');
    if (settings.tls.mode === 'ACME') {
      assert.equal(settings.tls.email, 'admin@vpn.example.org');
      assert.equal(settings.tls.provider, 'letsencrypt');
    }
  });
  it('defaults each protocol to its own install published port', () => {
    const context = {
      publicHost: 'vpn.example.org',
      singBoxUdpPort: 443,
      singBoxTcpPort: 4443,
      singBoxTrojanPort: 8444,
      singBoxSsPort: 8445,
      xrayListenPort: 9443,
      xrayGrpcPort: 9446,
      xrayTcpTlsPort: 9447,
      mtproxyPortMin: 10001,
      mtproxyPortMax: 10016,
      amneziawgPort: 51822,
      tlsCertificatePath: '/certs/fullchain.pem',
      tlsKeyPath: '/certs/privkey.pem',
    };
    const hy2 = buildDefaultInboundSettings('HYSTERIA2', context);
    assert.equal(hy2.listenPort, 443);
    assert.equal(hy2.publicPort, 443);

    const reality = buildDefaultInboundSettings(
      'VLESS_REALITY',
      context,
    ) as VlessRealityInboundSettings;
    assert.equal(reality.listenPort, 4443);
    assert.equal(reality.publicPort, 4443);
    assert.equal(reality.handshakePort, 443);
    assert.equal(reality.fingerprint, 'firefox');

    const trojan = buildDefaultInboundSettings('TROJAN', context);
    assert.equal(trojan.listenPort, 8444);
    assert.equal(trojan.publicPort, 8444);

    const xhttp = buildDefaultInboundSettings(
      'VLESS_XHTTP_TLS',
      context,
    ) as VlessXhttpTlsInboundSettings;
    assert.equal(xhttp.listenPort, 9443);
    assert.equal(xhttp.publicPort, 9443);

    const grpc = buildDefaultInboundSettings('VLESS_GRPC_TLS', context);
    assert.equal(grpc.listenPort, 9446);
    assert.equal(grpc.publicPort, 9446);

    const tcpTls = buildDefaultInboundSettings('VLESS_TCP_TLS', context);
    assert.equal(tcpTls.listenPort, 9447);
    assert.equal(tcpTls.publicPort, 9447);

    const ss = buildDefaultInboundSettings('SHADOWSOCKS', context);
    assert.equal(ss.listenPort, 8445);

    const mtproxy = buildDefaultInboundSettings('MTPROXY', context);
    assert.equal(mtproxy.listenPort, 10001);
    assert.equal(mtproxy.publicPort, 10001);
    assert.equal(mtproxy.secretMode, 'SECURE');

    const amneziawg = buildDefaultInboundSettings('AMNEZIAWG', context);
    assert.equal(amneziawg.listenPort, 51822);
    assert.equal(amneziawg.publicPort, 51822);
    assert.equal(amneziawg.address, '10.67.0.1/24');
  });
});

describe('applyVpnPublicHostFallback', () => {
  it('fills missing publicHost and ACME TLS fields from VPN_PUBLIC_HOST', () => {
    const patched = applyVpnPublicHostFallback(
      {
        tag: 'hy2-main',
        protocol: 'HYSTERIA2',
        settings: {
          listenHost: '0.0.0.0',
          listenPort: 443,
          publicHost: '',
          enabled: true,
          tls: {
            mode: 'ACME',
            sni: '',
            domains: [],
            dataDirectory: '/var/lib/sing-box-state/acme',
            provider: 'letsencrypt',
          },
        },
      },
      'vpn.overl1te-private.online',
    ) as {
      settings: {
        publicHost: string;
        tls: { sni: string; domains: string[] };
      };
    };

    assert.equal(patched.settings.publicHost, 'vpn.overl1te-private.online');
    assert.equal(patched.settings.tls.sni, 'vpn.overl1te-private.online');
    assert.deepEqual(patched.settings.tls.domains, ['vpn.overl1te-private.online']);
  });

  it('does not override an explicit publicHost', () => {
    const body = {
      tag: 'hy2-main',
      protocol: 'HYSTERIA2',
      settings: {
        publicHost: 'vpn.custom.test',
      },
    };
    const patched = applyVpnPublicHostFallback(body, 'vpn.overl1te-private.online');
    assert.deepEqual(patched, body);
  });
});

describe('applyVpnTlsPathsFallback', () => {
  it('fills missing VLESS_XHTTP_TLS certificate paths from install defaults', () => {
    const patched = applyVpnTlsPathsFallback(
      {
        tag: 'xhttps',
        protocol: 'VLESS_XHTTP_TLS',
        settings: {
          listenHost: '0.0.0.0',
          listenPort: 9443,
          publicHost: 'vpn.overl1te-private.online',
          enabled: true,
          path: '/',
          host: 'vpn.overl1te-private.online',
          mode: 'auto',
          tls: {
            mode: 'FILES',
            sni: 'vpn.overl1te-private.online',
          },
        },
      },
      '/var/lib/sing-box-certs/vpn-fullchain.pem',
      '/var/lib/sing-box-certs/vpn-privkey.pem',
    ) as {
      settings: {
        tls: { certificatePath: string; keyPath: string };
      };
    };

    assert.equal(patched.settings.tls.certificatePath, '/var/lib/sing-box-certs/vpn-fullchain.pem');
    assert.equal(patched.settings.tls.keyPath, '/var/lib/sing-box-certs/vpn-privkey.pem');
  });

  it('fills missing VLESS_GRPC_TLS certificate paths from install defaults', () => {
    const patched = applyVpnTlsPathsFallback(
      {
        tag: 'grpc',
        protocol: 'VLESS_GRPC_TLS',
        settings: {
          listenHost: '0.0.0.0',
          listenPort: 8446,
          publicHost: 'vpn.example.org',
          enabled: true,
          serviceName: 'GunService',
          tls: {
            mode: 'FILES',
            sni: 'vpn.example.org',
          },
        },
      },
      '/certs/fullchain.pem',
      '/certs/privkey.pem',
    ) as {
      settings: {
        tls: { certificatePath: string; keyPath: string };
      };
    };

    assert.equal(patched.settings.tls.certificatePath, '/certs/fullchain.pem');
    assert.equal(patched.settings.tls.keyPath, '/certs/privkey.pem');
  });

  it('does not override inline PEM', () => {
    const body = {
      tag: 'xhttps',
      protocol: 'VLESS_XHTTP_TLS',
      settings: {
        tls: {
          mode: 'FILES',
          sni: 'vpn.test',
          certificatePem: 'CERT',
          privateKeyPem: 'KEY',
        },
      },
    };
    const patched = applyVpnTlsPathsFallback(
      body,
      '/var/lib/sing-box-certs/vpn-fullchain.pem',
      '/var/lib/sing-box-certs/vpn-privkey.pem',
    );
    assert.deepEqual(patched, body);
  });

  it('converts sing-box ACME on an IP host to FILES when cert paths exist', () => {
    const patched = applyVpnTlsPathsFallback(
      {
        tag: 'hy2-ip',
        protocol: 'HYSTERIA2',
        settings: {
          listenHost: '0.0.0.0',
          listenPort: 443,
          publicHost: '45.88.15.78',
          enabled: true,
          tls: {
            mode: 'ACME',
            sni: '45.88.15.78',
            domains: ['45.88.15.78'],
            dataDirectory: '/var/lib/sing-box-state/acme',
            provider: 'letsencrypt',
          },
        },
      },
      '/var/lib/sing-box-certs/vpn-fullchain.pem',
      '/var/lib/sing-box-certs/vpn-privkey.pem',
    ) as {
      settings: {
        tls: { mode: string; clientInsecure: boolean; certificatePath: string };
      };
    };

    assert.equal(patched.settings.tls.mode, 'FILES');
    assert.equal(patched.settings.tls.clientInsecure, true);
    assert.equal(patched.settings.tls.certificatePath, '/var/lib/sing-box-certs/vpn-fullchain.pem');
  });
});

describe('VLESS REALITY fingerprint settings', () => {
  it('defaults to Firefox without overwriting an explicit Chrome fingerprint', () => {
    const settings = {
      listenHost: '0.0.0.0',
      listenPort: 4443,
      publicHost: 'vpn.example.com',
      handshakeServer: 'www.cloudflare.com',
      serverNames: ['www.cloudflare.com'],
      shortIds: [''],
    };
    assert.equal(vlessRealityInboundSettingsSchema.parse(settings).fingerprint, 'firefox');
    assert.equal(
      vlessRealityInboundSettingsSchema.parse({ ...settings, fingerprint: 'chrome' }).fingerprint,
      'chrome',
    );
  });
});
