import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bypassEntriesSchema } from '../dist/schemas.js';

test('validates domain, IP, CIDR and input limits', () => {
  assert.equal(
    bypassEntriesSchema.safeParse([
      'example.com',
      '192.0.2.1',
      '2001:db8::/32',
      'geosite:category-ru',
      'geosite:yandex',
      'geoip:ru',
    ]).success,
    true,
  );
  for (const invalid of [
    'https://example.com',
    'bad domain',
    '999.999.999.999',
    '10.0.0.1/33',
    'geosite:',
    'geosite:../bad',
    'geoip:ru\nother',
  ]) {
    assert.equal(bypassEntriesSchema.safeParse([invalid]).success, false);
  }
  assert.equal(bypassEntriesSchema.safeParse(Array(26).fill('example.com')).success, false);
});
