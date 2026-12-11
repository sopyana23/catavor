import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeHtmlEntities } from './htmlEntities.ts';

test('decodeHtmlEntities decodes bluemonday common named and numeric entities', () => {
  assert.equal(
    decodeHtmlEntities('Senja Supply adalah curated daily wear &amp; essentials dari Bandung.'),
    'Senja Supply adalah curated daily wear & essentials dari Bandung.'
  );
  assert.equal(
    decodeHtmlEntities('It&#39;s &quot;ready&quot; &lt;24h&gt; &apos;now&apos; &amp; fast&#x21;'),
    'It\'s "ready" <24h> \'now\' & fast!'
  );
  assert.equal(
    decodeHtmlEntities('https://example.com/item?a=1&amp;b=2'),
    'https://example.com/item?a=1&b=2'
  );
});

test('decodeHtmlEntities performs a single pass and never double-unescapes', () => {
  assert.equal(decodeHtmlEntities('&amp;lt;script&amp;gt;'), '&lt;script&gt;');
  assert.equal(decodeHtmlEntities('&amp;amp;'), '&amp;');
});

test('decodeHtmlEntities preserves unknown or invalid entities safely', () => {
  assert.equal(decodeHtmlEntities('foo &unknown; &#99999999; &#xD800; &#0; bar'), 'foo &unknown; &#99999999; &#xD800; &#0; bar');
  assert.equal(decodeHtmlEntities(''), '');
  assert.equal(decodeHtmlEntities(null), '');
  assert.equal(decodeHtmlEntities(undefined), '');
});
