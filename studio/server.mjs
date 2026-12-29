import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BRANDS_DIR = path.join(ROOT_DIR, 'brands');
const PUBLIC_DIR = path.join(__dirname, 'public');

function parseArgs(argv) {
  const args = { brand: '', post: '', version: '', port: 4173, open: false, wait: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--brand' && argv[i + 1]) args.brand = argv[++i];
    else if (a === '--post' && argv[i + 1]) args.post = argv[++i];
    else if (a === '--version' && argv[i + 1]) args.version = argv[++i];
    else if (a === '--port' && argv[i + 1]) args.port = Number(argv[++i]);
    else if (a === '--open') args.open = true;
    else if (a === '--wait') args.wait = true;
  }
  return args;
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function isSafeSlug(value) {
  return Boolean(value) && !value.includes('..') && !value.includes('/') && !value.includes('\\');
}

function listBrands() {
  if (!fs.existsSync(BRANDS_DIR)) return [];
  const entries = fs.readdirSync(BRANDS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  return entries.map((d) => {
    const slug = d.name;
    const brandDir = path.join(BRANDS_DIR, slug);
    let meta = { name: slug, slug };
    const brandJsonPath = path.join(brandDir, 'brand.json');
    if (fs.existsSync(brandJsonPath)) {
      try {
        meta = { ...meta, ...JSON.parse(fs.readFileSync(brandJsonPath, 'utf8')) };
      } catch {
        // Ignore malformed JSON
      }
    }
    const postsDir = path.join(brandDir, 'posts');
    const posts = fs.existsSync(postsDir)
      ? fs
          .readdirSync(postsDir, { withFileTypes: true })
          .filter((p) => p.isDirectory())
          .map((p) => p.name)
          .sort(naturalSort)
      : [];
    return { slug, name: meta.name || slug, posts };
  });
}

function getPostData(brand, post) {
  if (!isSafeSlug(brand) || !isSafeSlug(post)) return null;
  const postDir = path.join(BRANDS_DIR, brand, 'posts', post);
  if (!fs.existsSync(postDir)) return null;

  const versions = fs
    .readdirSync(postDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^v\d+$/i.test(d.name))
    .map((d) => d.name)
    .sort(naturalSort);

  const versionData = {};
  for (const ver of versions) {
    const verDir = path.join(postDir, ver);
    const slides = fs
      .readdirSync(verDir)
      .filter((f) => /\.png$/i.test(f) && !f.startsWith('_'))
      .sort(naturalSort);
    const captionPath = path.join(verDir, 'caption.md');
    const caption = fs.existsSync(captionPath) ? fs.readFileSync(captionPath, 'utf8') : '';
    versionData[ver] = { slides, caption };
  }

  const briefPath = path.join(postDir, 'brief.md');
  const brief = fs.existsSync(briefPath) ? fs.readFileSync(briefPath, 'utf8') : '';

  let brandMeta = { name: brand, slug: brand };
  const brandJsonPath = path.join(BRANDS_DIR, brand, 'brand.json');
  if (fs.existsSync(brandJsonPath)) {
    try {
      brandMeta = { ...brandMeta, ...JSON.parse(fs.readFileSync(brandJsonPath, 'utf8')) };
    } catch {
      // ignore
    }
  }

  return {
    brand,
    post,
    brandMeta,
    brief,
    versions,
    latestVersion: versions[versions.length - 1] || '',
    versionData,
  };
}

function openBrowser(url) {
  if (process.platform === 'win32') {
    execFile('cmd.exe', ['/c', 'start', '', url], { windowsHide: true }, () => {});
  } else if (process.platform === 'darwin') {
    execFile('open', [url], () => {});
  } else {
    execFile('xdg-open', [url], () => {});
  }
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    const MAX_BYTES = 50 * 1024 * 1024;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

const args = parseArgs(process.argv.slice(2));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === 'GET' && pathname === '/api/config') {
    return sendJson(res, 200, {
      initialBrand: args.brand,
      initialPost: args.post,
      initialVersion: args.version,
      waitMode: args.wait,
      brands: listBrands(),
    });
  }

  if (req.method === 'GET' && pathname === '/api/post') {
    const brand = url.searchParams.get('brand') || '';
    const post = url.searchParams.get('post') || '';
    const data = getPostData(brand, post);
    if (!data) return sendJson(res, 404, { error: 'Post not found' });
    return sendJson(res, 200, data);
  }

  if (req.method === 'POST' && pathname === '/api/submit') {
    try {
      const payload = await readJsonBody(req);
      const { brand, post, version, action, caption, annotations = [], annotatedImages = {} } = payload;

      if (!isSafeSlug(brand) || !isSafeSlug(post) || !isSafeSlug(version)) {
        return sendJson(res, 400, { error: 'Invalid brand, post, or version' });
      }

      const postDir = path.join(BRANDS_DIR, brand, 'posts', post);
      if (!fs.existsSync(postDir)) {
        return sendJson(res, 404, { error: 'Post directory does not exist' });
      }

      const feedbackDir = path.join(postDir, 'feedback');
      fs.mkdirSync(feedbackDir, { recursive: true });

      const savedAnnotatedFiles = [];
      for (const [slideName, dataUrl] of Object.entries(annotatedImages)) {
        if (!isSafeSlug(slideName) || typeof dataUrl !== 'string') continue;
        const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
        const outName = `annotated_${version}_${slideName}`;
        const outPath = path.join(feedbackDir, outName);
        fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
        savedAnnotatedFiles.push(path.relative(ROOT_DIR, outPath).replace(/\\/g, '/'));
      }

      const feedbackFile = path.join(feedbackDir, `feedback_${version}.json`);
      const feedbackRecord = {
        submittedAt: new Date().toISOString(),
        brand,
        post,
        version,
        action: action === 'approve' ? 'approve' : 'revise',
        updatedCaption: typeof caption === 'string' ? caption : null,
        annotations,
        annotatedImages: savedAnnotatedFiles,
      };
      fs.writeFileSync(feedbackFile, JSON.stringify(feedbackRecord, null, 2), 'utf8');

      // If approved and caption was edited, also sync caption directly into the approved version
      if (feedbackRecord.action === 'approve' && typeof caption === 'string') {
        const capPath = path.join(postDir, version, 'caption.md');
        if (fs.existsSync(path.dirname(capPath))) {
          fs.writeFileSync(capPath, caption, 'utf8');
        }
      }

      const relFeedback = path.relative(ROOT_DIR, feedbackFile).replace(/\\/g, '/');
      console.log('');
      console.log(`STATUS: ${feedbackRecord.action === 'approve' ? 'APPROVED' : 'REVISION_REQUESTED'}`);
      console.log(`BRAND: ${brand}`);
      console.log(`POST: ${post}`);
      console.log(`VERSION: ${version}`);
      console.log(`ANNOTATIONS_COUNT: ${annotations.length}`);
      console.log(`FEEDBACK_FILE: ${relFeedback}`);
      if (savedAnnotatedFiles.length > 0) {
        console.log(`ANNOTATED_IMAGES: ${savedAnnotatedFiles.join(', ')}`);
      }

      sendJson(res, 200, { ok: true, feedbackFile: relFeedback, waitMode: args.wait });

      if (args.wait) {
        setTimeout(() => {
          server.close(() => process.exit(0));
        }, 350);
      }
      return;
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // Serve rendered post slide images: /media/<brand>/<post>/<version>/<file>
  if (req.method === 'GET' && pathname.startsWith('/media/')) {
    const parts = pathname.slice('/media/'.length).split('/');
    if (parts.length !== 4 || !parts.every(isSafeSlug)) {
      res.writeHead(400);
      return res.end('Bad media path');
    }
    const [brand, post, version, file] = parts;
    const filePath = path.join(BRANDS_DIR, brand, 'posts', post, version, file);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    return fs.createReadStream(filePath).pipe(res);
  }

  // Serve static files from studio/public
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const target = path.resolve(PUBLIC_DIR, '.' + safePath);
  if (!target.startsWith(PUBLIC_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  return fs.createReadStream(target).pipe(res);
});

function startListening(portToTry) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && portToTry !== 0) {
      startListening(0);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(portToTry, '127.0.0.1', () => {
    const addr = server.address();
    const params = new URLSearchParams();
    if (args.brand) params.set('brand', args.brand);
    if (args.post) params.set('post', args.post);
    if (args.version) params.set('version', args.version);
    const qs = params.toString();
    const url = `http://127.0.0.1:${addr.port}${qs ? '?' + qs : ''}`;
    console.log(`Vesainer Studio running at ${url}`);
    if (args.wait) {
      console.log('Waiting for user review submission in browser...');
    }
    if (args.open) {
      openBrowser(url);
    }
  });
}

startListening(args.port);
