import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

function parseArgs(argv) {
  const args = { width: null, height: null, dir: null, scale: 1 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dir' && argv[i + 1]) args.dir = argv[++i];
    else if (arg === '--width' && argv[i + 1]) args.width = Number(argv[++i]);
    else if (arg === '--height' && argv[i + 1]) args.height = Number(argv[++i]);
    else if (arg === '--scale' && argv[i + 1]) args.scale = Number(argv[++i]);
  }
  return args;
}

function findBrowserExecutable() {
  const envPath = process.env.CHROME_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;

  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];

  return candidates.find((p) => fs.existsSync(p)) || null;
}

function resolveBrandDefaultSize(versionDir) {
  let current = path.resolve(versionDir);
  for (let depth = 0; depth < 6; depth++) {
    const brandJson = path.join(current, 'brand.json');
    if (fs.existsSync(brandJson)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(brandJson, 'utf8'));
        if (parsed?.defaultSize?.width && parsed?.defaultSize?.height) {
          return {
            width: Number(parsed.defaultSize.width),
            height: Number(parsed.defaultSize.height),
          };
        }
      } catch {
        // Ignore malformed brand.json and fall back to default
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return { width: 1080, height: 1350 };
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir) {
    console.error('Usage: node scripts/render.mjs --dir <version-folder> [--width 1080] [--height 1350]');
    process.exit(1);
  }

  const targetDir = path.resolve(args.dir);
  if (!fs.existsSync(targetDir)) {
    console.error(`Directory not found: ${targetDir}`);
    process.exit(1);
  }

  const htmlFiles = fs
    .readdirSync(targetDir)
    .filter((file) => /^slide-.*\.html$/i.test(file) || (file.endsWith('.html') && !file.startsWith('_')))
    .sort(naturalSort);

  if (htmlFiles.length === 0) {
    console.error(`No HTML slide files found in: ${targetDir}`);
    process.exit(1);
  }

  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    console.error('Could not find Chrome or Edge executable. Set CHROME_PATH env variable.');
    process.exit(1);
  }

  const brandSize = resolveBrandDefaultSize(targetDir);
  const defaultWidth = args.width || brandSize.width;
  const defaultHeight = args.height || brandSize.height;

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--allow-file-access-from-files', '--disable-gpu'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: defaultWidth, height: defaultHeight },
      deviceScaleFactor: args.scale,
    });
    const page = await context.newPage();

    for (const file of htmlFiles) {
      const htmlPath = path.join(targetDir, file);
      const pngName = file.replace(/\.html$/i, '.png');
      const pngPath = path.join(targetDir, pngName);

      await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });

      // Check optional per-slide size override via <meta name="vesainer-size" content="1080x1080">
      const slideSize = await page.evaluate(() => {
        const meta = document.querySelector('meta[name="vesainer-size"]');
        if (!meta) return null;
        const match = /^(\d+)x(\d+)$/i.exec(meta.getAttribute('content') || '');
        return match ? { width: Number(match[1]), height: Number(match[2]) } : null;
      });

      const width = args.width || slideSize?.width || defaultWidth;
      const height = args.height || slideSize?.height || defaultHeight;
      await page.setViewportSize({ width, height });

      await page.evaluate(async () => {
        await document.fonts.ready;
        const images = Array.from(document.images);
        await Promise.all(
          images.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  img.addEventListener('load', resolve, { once: true });
                  img.addEventListener('error', resolve, { once: true });
                })
          )
        );
      });

      await page.screenshot({
        path: pngPath,
        type: 'png',
        clip: { x: 0, y: 0, width, height },
      });

      console.log(`Rendered ${pngName} (${width}x${height})`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
