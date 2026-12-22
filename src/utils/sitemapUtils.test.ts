import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SITEMAP_ROUTES,
  buildRobotsTxt,
  buildSitemapIndexXml,
  buildSitemapXml,
  escapeXml,
  filterSitemapRoutes,
  getPathForView,
  groupSitemapRoutes,
  normalizeBaseUrl,
  resolveRouteFromPath,
} from './sitemapUtils.ts';

describe('sitemapUtils', () => {
  it('escapes XML special characters safely', () => {
    assert.equal(
      escapeXml('https://example.com/?a=1&b="2"<\'>'),
      'https://example.com/?a=1&amp;b=&quot;2&quot;&lt;&apos;&gt;'
    );
  });

  it('normalizes valid base URLs to origin and rejects invalid schemes', () => {
    assert.equal(
      normalizeBaseUrl('https://voicepress.example.com/dialogue?foo=bar'),
      'https://voicepress.example.com'
    );
    assert.equal(normalizeBaseUrl('javascript:alert(1)'), 'http://localhost:3000');
    assert.equal(normalizeBaseUrl(''), 'http://localhost:3000');
  });

  it('resolves known routes with trailing slashes, queries, or hashes', () => {
    assert.equal(resolveRouteFromPath('/').view, 'studio');
    assert.equal(resolveRouteFromPath('/').mode, 'narrator');
    assert.equal(resolveRouteFromPath('/dialogue/?tab=source#top').mode, 'podcast');
    assert.equal(resolveRouteFromPath('/saved').view, 'library');
    assert.equal(resolveRouteFromPath('/voices/').view, 'voices');
    assert.equal(resolveRouteFromPath('/sitemap').view, 'sitemap');
    assert.equal(resolveRouteFromPath('/unknown-path').path, '/');
  });

  it('maps views and modes back to canonical paths', () => {
    assert.equal(getPathForView('studio', 'narrator'), '/');
    assert.equal(getPathForView('studio', 'podcast'), '/dialogue');
    assert.equal(getPathForView('library', 'narrator'), '/saved');
    assert.equal(getPathForView('voices', 'narrator'), '/voices');
    assert.equal(getPathForView('sitemap', 'narrator'), '/sitemap');
  });

  it('filters and groups routes cleanly for scalable directories', () => {
    assert.equal(filterSitemapRoutes(SITEMAP_ROUTES, '', 'All').length, SITEMAP_ROUTES.length);
    assert.deepEqual(
      filterSitemapRoutes(SITEMAP_ROUTES, '', 'Studio').map((r) => r.path),
      ['/', '/dialogue']
    );
    assert.deepEqual(
      filterSitemapRoutes(SITEMAP_ROUTES, 'charon', 'All').map((r) => r.path),
      ['/voices']
    );
    assert.equal(filterSitemapRoutes(SITEMAP_ROUTES, 'nonexistent-xyz', 'All').length, 0);

    const grouped = groupSitemapRoutes(filterSitemapRoutes(SITEMAP_ROUTES, '', 'Library'));
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].group, 'Library');
    assert.equal(grouped[0].routes[0].path, '/saved');
  });

  it('builds valid Sitemap 0.9 XML containing every route', () => {
    const xml = buildSitemapXml('https://voicepress.app/extra', '2026-12-21');
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    for (const route of SITEMAP_ROUTES) {
      assert.ok(xml.includes(`<loc>https://voicepress.app${route.path}</loc>`));
      assert.ok(xml.includes(`<priority>${route.priority}</priority>`));
    }
    assert.ok(xml.includes('<lastmod>2026-12-21</lastmod>'));
    assert.ok(xml.trim().endsWith('</urlset>'));
  });

  it('builds valid sitemapindex XML for multi-sitemap scaling', () => {
    const indexXml = buildSitemapIndexXml(
      'https://voicepress.app',
      ['/sitemap.xml', 'sitemap-voices.xml'],
      '2026-12-21'
    );
    assert.ok(indexXml.includes('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(indexXml.includes('<loc>https://voicepress.app/sitemap.xml</loc>'));
    assert.ok(indexXml.includes('<loc>https://voicepress.app/sitemap-voices.xml</loc>'));
    assert.ok(indexXml.trim().endsWith('</sitemapindex>'));
  });

  it('builds robots.txt pointing to sitemap.xml and disallowing /api/', () => {
    const robots = buildRobotsTxt('https://voicepress.app');
    assert.ok(robots.includes('User-agent: *'));
    assert.ok(robots.includes('Allow: /'));
    assert.ok(robots.includes('Disallow: /api/'));
    assert.ok(robots.includes('Sitemap: https://voicepress.app/sitemap.xml'));
  });

  it('avoids user-facing podcast wording in sitemap metadata', () => {
    for (const route of SITEMAP_ROUTES) {
      assert.ok(!/podcast/i.test(route.title));
      assert.ok(!/podcast/i.test(route.pageTitle));
      assert.ok(!/podcast/i.test(route.description));
      assert.ok(!/podcast/i.test(route.path));
    }
  });
});
