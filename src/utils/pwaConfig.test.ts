import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = process.cwd();
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.subarray(0, 8).equals(PNG_MAGIC), `${filePath} must be a valid PNG`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe('PWA configuration & assets', () => {
  it('validates public/manifest.json required PWABuilder & Lighthouse fields', () => {
    const manifestPath = path.join(ROOT, 'public/manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    assert.equal(manifest.id, '/');
    assert.equal(manifest.name, 'BrainDump — Voice-to-Action Organizer');
    assert.equal(manifest.short_name, 'BrainDump');
    assert.ok(manifest.short_name.length <= 12);
    assert.equal(
      manifest.description,
      'Turn messy spoken or typed thoughts into a calm action plan, checklists, and ready-to-send replies in 3 seconds.'
    );
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.orientation, 'portrait');
    assert.equal(manifest.background_color, '#0f172a');
    assert.equal(manifest.theme_color, '#0f172a');

    assert.ok(Array.isArray(manifest.icons));
    const icon192Any = manifest.icons.find(
      (i: { sizes: string; purpose: string }) =>
        i.sizes === '192x192' && i.purpose === 'any'
    );
    const icon512Any = manifest.icons.find(
      (i: { sizes: string; purpose: string }) =>
        i.sizes === '512x512' && i.purpose === 'any'
    );
    const icon512Maskable = manifest.icons.find(
      (i: { sizes: string; purpose: string }) =>
        i.sizes === '512x512' && i.purpose === 'maskable'
    );

    assert.ok(icon192Any, 'Missing 192x192 any icon');
    assert.ok(icon512Any, 'Missing 512x512 any icon');
    assert.ok(icon512Maskable, 'Missing 512x512 maskable icon');
  });

  it('verifies all manifest PNG icons exist with exact dimensions', () => {
    assert.deepEqual(
      readPngDimensions(path.join(ROOT, 'public/icon-192.png')),
      { width: 192, height: 192 }
    );
    assert.deepEqual(
      readPngDimensions(path.join(ROOT, 'public/icon-512.png')),
      { width: 512, height: 512 }
    );
    assert.deepEqual(
      readPngDimensions(path.join(ROOT, 'public/icon-maskable-512.png')),
      { width: 512, height: 512 }
    );
  });

  it('verifies index.html links manifest, theme-color, and apple-touch-icon', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.match(html, /<link\s+rel="manifest"\s+href="\/manifest\.json"\s*\/?>/);
    assert.match(html, /<meta\s+name="theme-color"\s+content="#0f172a"\s*\/?>/);
    assert.match(
      html,
      /<link\s+rel="apple-touch-icon"\s+href="\/icon-192\.png"\s*\/?>/
    );
  });

  it('verifies public/sw.js implements install, activate, and fetch handlers for core shell', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    assert.match(sw, /addEventListener\(['"]install['"]/);
    assert.match(sw, /addEventListener\(['"]activate['"]/);
    assert.match(sw, /addEventListener\(['"]fetch['"]/);
    assert.match(sw, /['"]\/['"]/);
    assert.match(sw, /['"]\/index\.html['"]/);
    assert.match(sw, /['"]\/manifest\.json['"]/);
    assert.match(sw, /\/api\//);
  });

  it('verifies src/main.tsx registers /sw.js safely inside try/catch', () => {
    const mainTsx = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf8');
    assert.match(mainTsx, /'serviceWorker'\s+in\s+navigator/);
    assert.match(mainTsx, /register\(['"]\/sw\.js['"]/);
    assert.match(mainTsx, /try\s*\{[\s\S]*register/);
    assert.match(mainTsx, /catch/);
  });
});
