import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const rootRequire = createRequire(path.join(root, 'package.json'));
const astroRequire = createRequire(rootRequire.resolve('astro/package.json'));
const viteRequire = createRequire(astroRequire.resolve('vite/package.json'));
const esbuild = viteRequire('esbuild');

export const GATE_HEAD_SNIPPET =
  '<!-- owner-auth-gate:start -->' +
  '<style id="owner-auth-gate-style">html.owner-gate-locked,html.owner-gate-locked body{overflow:hidden!important;background:#f6f2e8!important}html.owner-gate-locked body>*:not(#owner-auth-gate-overlay){display:none!important}</style>' +
  '<script id="owner-auth-gate-boot">document.documentElement.classList.add("owner-gate-locked");</script>' +
  '<noscript><style>body>*{display:none!important}</style></noscript>' +
  '<script src="/js/owner-auth-gate.js"></script>' +
  '<!-- owner-auth-gate:end -->';

const EXISTING_BLOCK_RE = /<!-- owner-auth-gate:start -->[\s\S]*?<!-- owner-auth-gate:end -->/;

export function injectOwnerGateHtml(html) {
  if (typeof html !== 'string' || !/<head[\s>]/i.test(html)) return html;
  if (EXISTING_BLOCK_RE.test(html)) {
    return html.replace(EXISTING_BLOCK_RE, GATE_HEAD_SNIPPET);
  }
  if (html.includes('/js/owner-auth-gate.js')) {
    return html;
  }
  return html.replace(/<head(\s[^>]*)?>/i, (match) => `${match}\n  ${GATE_HEAD_SNIPPET}`);
}

function injectDirectoryRecursive(dirPath) {
  if (!existsSync(dirPath)) return 0;
  let count = 0;
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      count += injectDirectoryRecursive(full);
    } else if (/\.html?$/i.test(entry.name)) {
      const orig = readFileSync(full, 'utf8');
      const next = injectOwnerGateHtml(orig);
      if (next !== orig) {
        writeFileSync(full, next, 'utf8');
      }
      count += 1;
    }
  }
  return count;
}

export async function buildAndInjectOwnerGate() {
  const outDir = path.join(root, 'public/js');
  mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'owner-auth-gate.js');

  await esbuild.build({
    entryPoints: [path.join(root, 'src/lib/ownerAuthGateClient.mjs')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    platform: 'browser',
    outfile: outFile,
  });

  const protectedDirs = [
    path.join(root, 'public/k1-k12'),
    path.join(root, 'public/world-history'),
    path.join(root, 'public/china-map'),
    path.join(root, 'public/jiangshan-map'),
    path.join(root, 'public/ai-quests'),
  ];

  let totalHtml = 0;
  for (const dir of protectedDirs) {
    totalHtml += injectDirectoryRecursive(dir);
  }
  console.log(`Built /js/owner-auth-gate.js and guarded ${totalHtml} static education HTML files.`);
  return totalHtml;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  buildAndInjectOwnerGate().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
