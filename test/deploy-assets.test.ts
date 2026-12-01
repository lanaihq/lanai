// The calculator deploys with apps/florida-calculator as its root, so links that climb out of it
// (../../vendor/...) must still resolve to a file the deploy serves. Browsers clamp ".." at the
// URL root, so each one has to land in /vendor/, which the build copies in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const APP = 'apps/florida-calculator';
const pages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (['test', 'vendor'].includes(e.name) ? [] : pages(join(dir, e.name))) : e.name === 'index.html' ? [join(dir, e.name)] : []);

test('every parent-relative asset in the calculator is served by its deploy', () => {
  const build = JSON.parse(readFileSync(join(APP, 'vercel.json'), 'utf8')).buildCommand;
  const copiesVendor = /cp -R \.\.\/\.\.\/vendor vendor\b/.test(build);
  const missing = [];
  for (const file of pages(APP)) {
    const served = '/' + relative(APP, file).replace(/index\.html$/, '');
    for (const [, href] of readFileSync(file, 'utf8').matchAll(/(?:href|src)="(\.\.\/[^"]+)"/g)) {
      const path = new URL(href, `https://x${served}`).pathname;
      const inApp = existsSync(join(APP, path));
      const inVendor = path.startsWith('/vendor/') && copiesVendor && existsSync('.' + path);
      if (!inApp && !inVendor) missing.push(`${relative(APP, file)}: ${href} -> ${path}`);
    }
  }
  assert.deepEqual(missing, []);
});
