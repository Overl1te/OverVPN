export function buildHappRoutingHeader(entries: string[]): string {
  const sites = entries.filter(
    (entry) =>
      /^geosite:/i.test(entry) ||
      (!entry.includes(':') && !/^\d+\.\d+\.\d+\.\d+(?:\/\d+)?$/.test(entry)),
  );
  const profile = {
    Name: 'OverVPN',
    GlobalProxy: true,
    DomainStrategy: 'IPIfNonMatch',
    DirectSites: sites.map((site) =>
      /^geosite:/i.test(site) ? site : `domain:${site}`,
    ),
    DirectIp: entries.filter((entry) => !sites.includes(entry)),
  };
  return `happ://routing/onadd/${Buffer.from(JSON.stringify(profile)).toString('base64')}`;
}
