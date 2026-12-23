import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import {
  extractArticleFromHtml,
  extractFromMarkdown,
  extractFromSubtitles,
  parseImportedFileBytes,
  validatePublicImportUrl,
} from './importUtils';

test('extractFromMarkdown extracts H1 title and strips formatting cleanly', () => {
  const md = '# Quiet Streets\n\nCities are **rethinking** [curb space](https://example.com) for people.\n\n## Transit\nBuses move faster.';
  const res = extractFromMarkdown(md);
  assert.equal(res.title, 'Quiet Streets');
  assert.ok(res.text.includes('Cities are rethinking curb space for people.'));
  assert.ok(res.text.includes('## Transit'));

  const parsed = parseImportedFileBytes('random-name.md', strToU8(md));
  assert.equal(parsed.title, 'Quiet Streets');
  assert.ok(!parsed.text.includes('# Quiet Streets'));
});

test('extractFromSubtitles removes timecodes and cue indexes', () => {
  const srt = '1\n00:00:00,000 --> 00:00:02,000\nHello world.\n\n2\n00:00:02,100 --> 00:00:04,000\n<i>Welcome back.</i>\n';
  const res = extractFromSubtitles(srt, 'Demo');
  assert.equal(res.text, 'Hello world. Welcome back.');
});

test('extractArticleFromHtml strips boilerplate and reads article body', () => {
  const html = `
    <html>
      <head><title>Ocean Currents - Science Daily</title></head>
      <body>
        <nav>Home | About | Subscribe</nav>
        <article>
          <h1>Ocean Currents</h1>
          <p>Warm water shapes coastal weather&nbsp;every year.</p>
          <script>alert("x")</script>
          <p>Scientists track drifting buoys across five basins.</p>
        </article>
        <footer>Copyright 2026</footer>
      </body>
    </html>
  `;
  const res = extractArticleFromHtml(html);
  assert.equal(res.title, 'Ocean Currents');
  assert.ok(!res.text.includes('Subscribe'));
  assert.ok(!res.text.includes('alert'));
  assert.ok(!res.text.includes('Copyright'));
  assert.ok(res.text.includes('Warm water shapes coastal weather every year.'));
  assert.ok(res.text.includes('Scientists track drifting buoys across five basins.'));
});

test('parseImportedFileBytes extracts text from a real DOCX zip archive', () => {
  const xml = `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Audio Essay</w:t></w:r></w:p><w:p><w:r><w:t>First paragraph here.</w:t></w:r></w:p></w:body></w:document>`;
  const zipped = zipSync({ 'word/document.xml': strToU8(xml) });
  const doc = parseImportedFileBytes('sample.docx', zipped);
  assert.equal(doc.title, 'Audio Essay');
  assert.ok(doc.text.includes('First paragraph here.'));
});

test('validatePublicImportUrl blocks private, loopback, and non-http URLs', () => {
  assert.equal(validatePublicImportUrl('https://example.com/article').hostname, 'example.com');
  assert.throws(() => validatePublicImportUrl('http://localhost:3000/secret'));
  assert.throws(() => validatePublicImportUrl('http://127.0.0.1/admin'));
  assert.throws(() => validatePublicImportUrl('http://169.254.169.254/latest/meta-data'));
  assert.throws(() => validatePublicImportUrl('http://192.168.1.10/router'));
  assert.throws(() => validatePublicImportUrl('http://10.0.0.5/internal'));
  assert.throws(() => validatePublicImportUrl('file:///etc/passwd'));
});
