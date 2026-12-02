/**
 * Resumable parallel download for Android NDK (side-by-side layout).
 * Usage: node tool/download_ndk.js
 */
const https = require('https');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const URL =
  'https://dl.google.com/android/repository/android-ndk-r28c-windows.zip';
const EXPECTED_SIZE = 748118221;
const PARTS = 4;
const MAX_RETRIES = 12;
const SDK =
  process.env.ANDROID_HOME ||
  path.join(process.env.LOCALAPPDATA, 'Android', 'sdk');
const TARGET_DIR = path.join(SDK, 'ndk', '28.2.13676358');
const ZIP = path.join(process.env.TEMP, 'android-ndk-r28c-windows.zip');
const EXTRACT = path.join(process.env.TEMP, 'ndk-extract-r28c');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function requestHead() {
  return new Promise((resolve, reject) => {
    const req = https.request(
      URL,
      { method: 'HEAD', timeout: 60000 },
      (res) => {
        resolve({
          status: res.statusCode,
          length: Number(res.headers['content-length'] || 0),
          acceptRanges: res.headers['accept-ranges'],
        });
      },
    );
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('HEAD timeout')));
    req.end();
  });
}

function downloadRangeOnce(start, end, outFile) {
  return new Promise((resolve, reject) => {
    const expected = end - start + 1;
    const file = fs.createWriteStream(outFile);
    const req = https.get(
      URL,
      {
        headers: { Range: `bytes=${start}-${end}` },
        timeout: 120000,
      },
      (res) => {
        if (res.statusCode !== 206 && res.statusCode !== 200) {
          file.close();
          reject(new Error(`HTTP ${res.statusCode} for range ${start}-${end}`));
          return;
        }
        let received = 0;
        res.on('data', (chunk) => {
          received += chunk.length;
        });
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => {
            if (received < expected * 0.98) {
              reject(
                new Error(
                  `short part ${start}-${end}: got ${received}, want ${expected}`,
                ),
              );
              return;
            }
            resolve(received);
          });
        });
      },
    );
    req.on('error', (err) => {
      try {
        file.close();
      } catch (_) {}
      reject(err);
    });
    req.on('timeout', () => {
      req.destroy(new Error(`timeout ${start}-${end}`));
    });
  });
}

async function downloadRange(start, end, outFile, label) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
      const bytes = await downloadRangeOnce(start, end, outFile);
      console.log(`${label} ok (${bytes} bytes) attempt=${attempt}`);
      return;
    } catch (err) {
      console.warn(`${label} failed attempt=${attempt}: ${err.message}`);
      if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
      if (attempt === MAX_RETRIES) throw err;
      await sleep(1500 * attempt);
    }
  }
}

async function downloadParallel(total) {
  const partSize = Math.ceil(total / PARTS);
  const partFiles = [];
  const jobs = [];
  for (let i = 0; i < PARTS; i++) {
    const start = i * partSize;
    if (start >= total) break;
    const end = Math.min(total - 1, start + partSize - 1);
    const part = `${ZIP}.part${i}`;
    partFiles.push(part);
    console.log(`part ${i}: bytes ${start}-${end}`);
    jobs.push(downloadRange(start, end, part, `part${i}`));
  }
  await Promise.all(jobs);

  if (fs.existsSync(ZIP)) fs.unlinkSync(ZIP);
  const out = fs.createWriteStream(ZIP);
  for (const part of partFiles) {
    await new Promise((resolve, reject) => {
      const rs = fs.createReadStream(part);
      rs.on('error', reject);
      rs.on('end', resolve);
      rs.pipe(out, { end: false });
    });
    fs.unlinkSync(part);
  }
  await new Promise((resolve, reject) => {
    out.end();
    out.on('finish', resolve);
    out.on('error', reject);
  });
}

function extractWithPowershell() {
  if (fs.existsSync(EXTRACT)) {
    fs.rmSync(EXTRACT, { recursive: true, force: true });
  }
  fs.mkdirSync(EXTRACT, { recursive: true });
  execSync(
    `powershell -NoProfile -Command "Expand-Archive -Path '${ZIP.replace(/'/g, "''")}' -DestinationPath '${EXTRACT.replace(/'/g, "''")}' -Force"`,
    { stdio: 'inherit' },
  );
  const entries = fs.readdirSync(EXTRACT);
  if (!entries.length) throw new Error('Empty extract');
  const inner = path.join(EXTRACT, entries[0]);
  fs.mkdirSync(path.dirname(TARGET_DIR), { recursive: true });
  if (fs.existsSync(TARGET_DIR)) {
    fs.rmSync(TARGET_DIR, { recursive: true, force: true });
  }
  fs.renameSync(inner, TARGET_DIR);
}

(async () => {
  console.log('Checking remote NDK zip...');
  const head = await requestHead();
  const total = head.length || EXPECTED_SIZE;
  console.log(`size=${total} accept-ranges=${head.acceptRanges}`);

  if (fs.existsSync(path.join(TARGET_DIR, 'source.properties'))) {
    console.log('NDK already installed at', TARGET_DIR);
    process.exit(0);
  }

  console.log(`Downloading with ${PARTS} parallel parts (retries=${MAX_RETRIES})...`);
  await downloadParallel(total);

  const size = fs.statSync(ZIP).size;
  console.log(`Downloaded ${size} bytes`);
  if (size < EXPECTED_SIZE * 0.95) {
    throw new Error(`Download incomplete: ${size} < ${EXPECTED_SIZE}`);
  }
  console.log('Extracting to', TARGET_DIR);
  extractWithPowershell();
  const marker = path.join(TARGET_DIR, 'source.properties');
  if (!fs.existsSync(marker)) {
    throw new Error('NDK extract missing source.properties');
  }
  console.log('NDK_INSTALL_OK');
  console.log(fs.readFileSync(marker, 'utf8'));
})().catch((err) => {
  console.error('NDK_INSTALL_FAILED', err);
  process.exit(1);
});
