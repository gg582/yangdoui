import { chromium } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'public', 'media');
const temporary = path.join(root, '.demo-render');
const port = 5190;
await mkdir(output, { recursive: true });
await mkdir(temporary, { recursive: true });
const server = spawn('npm', ['run', 'dev', '--', '--port', String(port), '--strictPort'], {
  cwd: root,
  detached: true,
  stdio: 'ignore',
});

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/yangdoui/`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Vite server did not start');
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  for (const angle of [30, 60, 90]) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      recordVideo: { dir: temporary, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => console.error(error));
    await page.goto(`http://127.0.0.1:${port}/yangdoui/demo.html?angle=${angle}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.demoReady, { timeout: 30000 });
    await page.waitForFunction(() => window.posterReady, { timeout: 30000 });
    await page.waitForFunction(() => window.demoComplete, { timeout: 90000 });
    const video = page.video();
    await context.close();
    const webm = await video.path();
    const destination = path.join(output, `tpu_arc_${angle}.mp4`);
    const converted = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', webm,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '21',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', destination,
    ], { stdio: 'inherit' });
    if (converted.status !== 0) throw new Error(`ffmpeg failed for ${angle} degrees`);
    spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-ss', '8', '-i', destination,
      '-frames:v', '1', '-q:v', '2', path.join(output, `tpu_arc_${angle}.jpg`),
    ], { stdio: 'inherit' });
    console.log(`Rendered ${angle} degree demonstration`);
  }
} finally {
  if (browser) await browser.close();
  try { process.kill(-server.pid, 'SIGTERM'); } catch {}
  await rm(temporary, { recursive: true, force: true });
}
