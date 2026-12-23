import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = process.execPath;
const run = (command, args, label) => {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    env: process.env,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} failed with exit code ${result.status}`);
};

run(node, [path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit'], 'TYPECHECK');
run(node, [path.join(repoRoot, 'scripts', 'smoke-calculator.mjs')], 'CALCULATOR SMOKE');
run(node, [path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], 'VITE BUILD');
run(node, [path.join(repoRoot, 'scripts', 'finish-dist.mjs')], 'GUIDES, SITEMAP AND LINK CHECKS');

const dist = path.join(repoRoot, 'dist');
const redirects = path.join(dist, '_redirects');
const headers = path.join(dist, '_headers');
const robots = path.join(dist, 'robots.txt');
if (fs.existsSync(redirects)) throw new Error('dist contains _redirects; refusing to package the rejected layout.');
if (!fs.existsSync(headers)) throw new Error('dist is missing _headers.');
const headerText = fs.readFileSync(headers, 'utf8');
if (headerText.includes('/*.html')) throw new Error('dist contains the rejected /*.html header glob.');
const headerBlocks = Object.fromEntries(headerText.trim().split(/\r?\n(?=\/)/).map(block => {
  const [route, ...lines] = block.split(/\r?\n/);
  return [route.trim(), lines.join('\n')];
}));
if (/X-Robots-Tag/i.test(headerBlocks['/*'] || '')) throw new Error('dist applies X-Robots-Tag globally.');
for (const route of ['/discover', '/discover.html']) {
  if (!/X-Robots-Tag:\s*noindex, nofollow, noarchive/i.test(headerBlocks[route] || '')) {
    throw new Error(`dist is missing the scoped discover noindex header for ${route}.`);
  }
}
const robotsText = fs.readFileSync(robots, 'utf8');
if (/^\s*Disallow:/mi.test(robotsText) || !/^Allow:\s*\/$/mi.test(robotsText) || !/^Sitemap:\s*https:\/\/profitcalc\.tech\/sitemap\.xml$/mi.test(robotsText)) {
  throw new Error('dist crawler policy is not open and sitemap-scoped.');
}
for (const file of ['discover.html', '404.html']) {
  if (!/<meta name="robots" content="[^"]*noindex/i.test(fs.readFileSync(path.join(dist, file), 'utf8'))) throw new Error(`dist noindex page lost directive: ${file}`);
}

const releaseZip = path.resolve(repoRoot, 'releases', 'profitcalc-restored.zip');
const packager = path.join(repoRoot, 'scripts', 'package-cloudflare.ps1');
const shell = process.platform === 'win32' ? 'pwsh.exe' : 'pwsh';
run(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', packager, '-DistPath', dist, '-ZipPath', releaseZip], 'CLOUDFLARE PACKAGE');

console.log('\nCloudflare build completed with checked sitemap URLs, self-canonical pages, scoped discover noindex headers, and the 404 HTML meta safeguard.');
