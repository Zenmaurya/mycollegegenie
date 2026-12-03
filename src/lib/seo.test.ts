import { test } from 'node:test';
import assert from 'node:assert';
import { canonicalUrl } from './seo';

test('canonicalUrl gives each page its own URL', () => {
  assert.strictEqual(canonicalUrl('/'), 'https://mycollegegenie.in/');
  assert.strictEqual(canonicalUrl(''), 'https://mycollegegenie.in/');
  assert.strictEqual(canonicalUrl('/post/abc'), 'https://mycollegegenie.in/post/abc');
  assert.strictEqual(canonicalUrl('/notes/'), 'https://mycollegegenie.in/notes');
  assert.strictEqual(canonicalUrl('/blog/my-post//'), 'https://mycollegegenie.in/blog/my-post');
});
