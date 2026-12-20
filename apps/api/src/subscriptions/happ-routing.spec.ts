import { buildHappRoutingHeader } from './happ-routing';

describe('Happ routing header', () => {
  it('sends domains and IP ranges as direct rules, including when cleared', () => {
    for (const entries of [
      [
        'example.com',
        'geosite:category-ru',
        'geosite:yandex',
        'geoip:ru',
        '192.0.2.0/24',
        '2001:db8::1',
      ],
      [],
    ]) {
      const header = buildHappRoutingHeader(entries);
      expect(header).toMatch(/^happ:\/\/routing\/onadd\//);
      const profile = JSON.parse(
        Buffer.from(
          header.slice('happ://routing/onadd/'.length),
          'base64',
        ).toString(),
      ) as { DirectSites: string[]; DirectIp: string[]; GlobalProxy: boolean };
      expect(profile.DirectSites).toEqual(
        entries.length
          ? ['domain:example.com', 'geosite:category-ru', 'geosite:yandex']
          : [],
      );
      expect(profile.DirectIp).toEqual(
        entries.length ? ['geoip:ru', '192.0.2.0/24', '2001:db8::1'] : [],
      );
      expect(profile.GlobalProxy).toBe(true);
    }
  });
});
