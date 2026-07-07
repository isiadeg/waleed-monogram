#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import process from 'node:process';
import { createWriteStream } from 'node:fs';
import JSZip from 'jszip';
import admin from 'firebase-admin';
import { google } from 'googleapis';
import readXlsxFile from 'read-excel-file/node';

const DEFAULT_PROJECT_ID = 'monogram-shop-9f2a1';
const DEFAULT_STORAGE_BUCKET = 'monogram-shop-9f2a1.firebasestorage.app';
const EMBROIDERY_EXTENSIONS = new Set(['DST', 'PES', 'EXP', 'JEF', 'HUS', 'VP3', 'XXX', 'VIP', 'EMB', 'EMX']);

const args = parseArgs(process.argv.slice(2));

main().catch((error) => {
  console.error(error?.stack || error?.message || error);
  process.exit(1);
});

async function main() {
  if (args.help || args.h) {
    printHelp();
    return;
  }

  const source = args.source || (args.driveFolderId ? 'drive' : 'local');
  const dryRun = Boolean(args.dryRun);

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'monogram-bulk-upload-'));
  try {
    const files = await resolveSourceFiles(source, tempDir);
    const groups = groupFilesByProductCode(files);
    const metadataByCode = await loadMetadataByCode(tempDir);

    if (!groups.size) {
      console.log('No uploadable embroidery files were found.');
      return;
    }

    console.log(`Found ${files.length} uploadable file(s) in ${groups.size} product group(s).`);
    for (const [productCode, groupFiles] of groups) {
      const formats = detectFormats(groupFiles);
      const metadata = buildProductMetadata(productCode, groupFiles, formats, metadataByCode.get(productCode));
      console.log(`\n${productCode}: ${groupFiles.length} file(s), formats: ${formats.join(', ') || 'unknown'}`);

      if (dryRun) {
        console.log(`  Dry run: would upload "${metadata.name}" at ${metadata.price}.`);
        continue;
      }
    }

    if (dryRun) return;

    const serviceAccountPath = requireArg('serviceAccount', 'Path to Firebase service account JSON is required.');
    const logoPath = await resolveLogoPath(tempDir);
    const serviceAccount = JSON.parse(await fs.readFile(path.resolve(serviceAccountPath), 'utf8'));
    const app = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: args.projectId || serviceAccount.project_id || DEFAULT_PROJECT_ID,
      storageBucket: args.storageBucket || DEFAULT_STORAGE_BUCKET
    });

    const db = admin.firestore(app);
    const bucket = admin.storage(app).bucket();

    for (const [productCode, groupFiles] of groups) {
      const formats = detectFormats(groupFiles);
      const metadata = buildProductMetadata(productCode, groupFiles, formats, metadataByCode.get(productCode));
      const docRef = db.collection('monograms').doc();
      const monogramId = docRef.id;
      const zipPath = await createProductZip(productCode, groupFiles, tempDir);
      const originalFileName = `${productCode}_files.zip`;
      const originalStoragePath = `monograms/${monogramId}/original/${originalFileName}`;
      const thumbnailFileName = path.basename(logoPath);
      const thumbnailStoragePath = `monograms/${monogramId}/thumbnail_${thumbnailFileName}`;

      await bucket.upload(logoPath, {
        destination: thumbnailStoragePath,
        metadata: {
          contentType: contentTypeForPath(logoPath),
          cacheControl: 'public,max-age=3600'
        }
      });
      const [thumbnailUrl] = await bucket.file(thumbnailStoragePath).getSignedUrl({
        action: 'read',
        expires: '01-01-2500'
      });

      await bucket.upload(zipPath, {
        destination: originalStoragePath,
        metadata: {
          contentType: 'application/zip',
          cacheControl: 'private,max-age=3600'
        }
      });

      await docRef.set({
        ...metadata,
        thumbnailUrl,
        originalFilePath: originalStoragePath,
        originalFileName,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await docRef.collection('files').doc('original').set({
        fileName: originalFileName,
        storagePath: originalStoragePath,
        sourceFileNames: groupFiles.map(file => file.name),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      console.log(`  Uploaded as monogram ${monogramId}`);
    }
  } finally {
    if (!args.keepTemp) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  }
}

async function resolveLogoPath(tempDir) {
  if (args.logoDriveFileId) {
    return downloadDriveFile(normalizeDriveId(args.logoDriveFileId), tempDir);
  }

  const logoInput = requireArg('logo', 'Path to logo image is required. Use --logo ./path/to/logo.png or --logoDriveFileId FILE_ID');
  return path.resolve(logoInput);
}

async function loadMetadataByCode(tempDir) {
  const metadataPath = await resolveMetadataPath(tempDir);
  if (!metadataPath) return new Map();

  const ext = path.extname(metadataPath).toLowerCase();
  if (!['.xlsx', '.csv', '.tsv'].includes(ext)) {
    throw new Error(`Unsupported metadata sheet "${metadataPath}". Use .xlsx, .csv, or .tsv.`);
  }

  const rows = ext === '.xlsx'
    ? await readXlsxRows(metadataPath)
    : await readDelimitedRows(metadataPath, ext === '.tsv' ? '\t' : ',');

  const metadataByCode = new Map();
  for (const row of rows) {
    const rawCode = pick(row, ['code', 'productCode', 'product_code', 'product', 'sku', 'id']);
    const productCode = rawCode ? extractProductCode(String(rawCode)) : null;
    if (!productCode) continue;

    metadataByCode.set(productCode, compactObject({
      name: pick(row, ['name', 'title', 'productName', 'product_name']),
      category: pick(row, ['category', 'type']),
      price: toNumber(pick(row, ['price', 'amount'])),
      description: pick(row, ['description', 'desc', 'details']),
      dimensions: pick(row, ['dimensions', 'size', 'optimalSize', 'optimal_size']),
      stitchCount: toNumber(pick(row, ['stitchCount', 'stitch_count', 'stitches'])),
      stitchDensity: pick(row, ['stitchDensity', 'stitch_density', 'density']),
      optimalFabric: splitListValue(pick(row, ['optimalFabric', 'optimal_fabric', 'fabrics', 'fabric'])),
      tags: splitListValue(pick(row, ['tags', 'placements', 'placement', 'recommendedFor', 'recommended_for'])),
      availableFormats: splitListValue(pick(row, ['availableFormats', 'available_formats', 'formats'])),
      colorCount: toNumber(pick(row, ['colorCount', 'color_count', 'colors', 'threadColors', 'thread_colors'])),
      hoopSize: pick(row, ['hoopSize', 'hoop_size', 'hoop'])
    }));
  }

  console.log(`Loaded metadata for ${metadataByCode.size} product code(s) from ${path.basename(metadataPath)}.`);
  return metadataByCode;
}

async function resolveMetadataPath(tempDir) {
  if (args.metadataDriveFileId) {
    return downloadDriveFile(normalizeDriveId(args.metadataDriveFileId), tempDir);
  }

  if (args.metadataSheet) {
    return path.resolve(args.metadataSheet);
  }

  return null;
}

async function readXlsxRows(filePath) {
  const rows = await readXlsxFile(filePath, args.sheet ? { sheet: args.sheet } : undefined);
  return rowsToObjects(rows);
}

async function readDelimitedRows(filePath, delimiter) {
  const text = await fs.readFile(filePath, 'utf8');
  const rows = text
    .split(/\r?\n/)
    .filter(line => line.trim())
    .map(line => parseDelimitedLine(line, delimiter));
  return rowsToObjects(rows);
}

function rowsToObjects(rows) {
  if (!rows.length) return [];

  const headers = rows[0].map(header => normalizeHeader(header));
  return rows.slice(1).map(row => {
    const item = {};
    headers.forEach((header, index) => {
      if (!header) return;
      item[header] = row[index];
    });
    return item;
  });
}

function parseDelimitedLine(line, delimiter) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"' && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  cells.push(current);
  return cells.map(cell => cell.trim());
}

function normalizeHeader(value) {
  return String(value || '')
    .trim()
    .replace(/^\uFEFF/, '')
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, char) => char.toUpperCase())
    .replace(/^[A-Z]/, char => char.toLowerCase());
}

async function resolveSourceFiles(source, tempDir) {
  if (source === 'local') {
    const inputDir = requireArg('input', 'Local mode requires --input ./downloaded-drive-folder');
    return collectLocalFiles(path.resolve(inputDir));
  }

  if (source === 'drive') {
    const driveFolderId = requireArg('driveFolderId', 'Drive mode requires --driveFolderId FOLDER_ID');
    return downloadDriveFolder(normalizeDriveId(driveFolderId), tempDir);
  }

  throw new Error(`Unknown source "${source}". Use --source local or --source drive.`);
}

async function collectLocalFiles(inputDir) {
  const entries = await fs.readdir(inputDir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(inputDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectLocalFiles(fullPath));
      continue;
    }

    if (entry.isFile() && isUploadableEmbroideryFile(entry.name)) {
      files.push({ name: entry.name, path: fullPath });
    }
  }

  return files;
}

async function downloadDriveFolder(folderId, tempDir) {
  const auth = await getGoogleAuth();
  const drive = google.drive({ version: 'v3', auth });
  const files = [];

  await walkDriveFolder(drive, folderId, tempDir, files);
  return files;
}

async function walkDriveFolder(drive, folderId, tempDir, files) {
  let pageToken;
  do {
    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken, files(id, name, mimeType)',
      pageToken,
      pageSize: 1000,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true
    });

    for (const file of response.data.files || []) {
      if (file.mimeType === 'application/vnd.google-apps.folder') {
        await walkDriveFolder(drive, file.id, tempDir, files);
        continue;
      }

      if (!isUploadableEmbroideryFile(file.name)) continue;

      const localPath = path.join(tempDir, `${file.id}_${file.name}`);
      await downloadDriveFileByClient(drive, file.id, localPath);
      files.push({ name: file.name, path: localPath });
    }

    pageToken = response.data.nextPageToken;
  } while (pageToken);
}

async function downloadDriveFile(fileId, tempDir) {
  const auth = await getGoogleAuth();
  const drive = google.drive({ version: 'v3', auth });
  const metadata = await drive.files.get({
    fileId,
    fields: 'id, name',
    supportsAllDrives: true
  });
  const localPath = path.join(tempDir, `${fileId}_${metadata.data.name || 'logo'}`);
  await downloadDriveFileByClient(drive, fileId, localPath);
  return localPath;
}

async function downloadDriveFileByClient(drive, fileId, localPath) {
  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream' }
  );

  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await new Promise((resolve, reject) => {
    const writable = createWriteStream(localPath);
    response.data
      .on('end', resolve)
      .on('error', reject)
      .pipe(writable)
      .on('error', reject);
  });
}

async function getGoogleAuth() {
  const keyFile = requireArg(
    'googleServiceAccount',
    'Drive mode requires --googleServiceAccount ./google-service-account.json'
  );
  return new google.auth.GoogleAuth({
    keyFile: path.resolve(keyFile),
    scopes: ['https://www.googleapis.com/auth/drive.readonly']
  });
}

function groupFilesByProductCode(files) {
  const groups = new Map();

  for (const file of files) {
    const productCode = extractProductCode(file.name);
    if (!productCode) {
      console.warn(`Skipping "${file.name}" because no product code like PF_023 was found.`);
      continue;
    }

    if (!groups.has(productCode)) groups.set(productCode, []);
    groups.get(productCode).push(file);
  }

  return new Map([...groups.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

function extractProductCode(fileName) {
  const baseName = path.basename(fileName, path.extname(fileName));
  const match = baseName.match(/(?:^|[^a-z0-9])([a-z]{1,5})[\s_-]?(\d{2,5})(?=$|[^0-9])/i);
  if (!match) return null;
  return `${match[1].toUpperCase()}_${match[2].padStart(3, '0')}`;
}

function detectFormats(files) {
  return [...new Set(files
    .map(file => path.extname(file.name).replace('.', '').toUpperCase())
    .filter(ext => EMBROIDERY_EXTENSIONS.has(ext))
  )].sort();
}

function buildProductMetadata(productCode, files, formats, sheetMetadata = {}) {
  const mergedFormats = sheetMetadata.availableFormats?.length ? sheetMetadata.availableFormats : formats;

  return {
    name: sheetMetadata.name || (args.namePrefix ? `${args.namePrefix} ${productCode}` : productCode),
    productCode,
    description: sheetMetadata.description || args.description || `Machine embroidery files for ${productCode}. Includes all available grouped files for this product code in one ZIP download.`,
    price: sheetMetadata.price ?? Number(args.price || 0),
    category: sheetMetadata.category || args.category || 'Alphabets',
    availableFormats: mergedFormats,
    stitchCount: sheetMetadata.stitchCount ?? (args.stitchCount ? Number(args.stitchCount) : null),
    dimensions: sheetMetadata.dimensions || args.dimensions || 'See included files',
    stitchDensity: sheetMetadata.stitchDensity || args.stitchDensity || 'Standard',
    optimalFabric: sheetMetadata.optimalFabric?.length ? sheetMetadata.optimalFabric : splitCsv(args.fabrics || 'Agbada, Senator/Kaftan, Shirts'),
    colorCount: sheetMetadata.colorCount ?? (args.colorCount ? Number(args.colorCount) : null),
    hoopSize: sheetMetadata.hoopSize || args.hoopSize || '',
    tags: sheetMetadata.tags?.length ? sheetMetadata.tags : splitCsv(args.tags || inferTags(files))
  };
}

function inferTags(files) {
  const names = files.map(file => file.name.toLowerCase()).join(' ');
  const tags = [];
  if (names.includes('sleeve')) tags.push('Sleeve');
  if (names.includes('pocket')) tags.push('Pocket/Cuff');
  if (names.includes('hand')) tags.push('Hand');
  if (names.includes('cap') || names.includes('fila')) tags.push('Fila (Cap)');
  return tags.length ? tags.join(',') : 'Agbada (Chest),Senator/Kaftan (Placket)';
}

async function createProductZip(productCode, files, tempDir) {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.name, await fs.readFile(file.path));
  }

  const zipPath = path.join(tempDir, `${productCode}_files.zip`);
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  await fs.writeFile(zipPath, buffer);
  return zipPath;
}

function isUploadableEmbroideryFile(fileName) {
  const ext = path.extname(fileName).replace('.', '').toUpperCase();
  return EMBROIDERY_EXTENSIONS.has(ext) || ext === 'ZIP';
}

function contentTypeForPath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

function splitCsv(value) {
  if (!value) return [];
  return String(value).split(',').map(item => item.trim()).filter(Boolean);
}

function splitListValue(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  return String(value)
    .split(/[,\n;|]+/)
    .map(item => item.trim())
    .filter(Boolean);
}

function toNumber(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : undefined;
}

function pick(row, keys) {
  for (const key of keys) {
    const normalizedKey = normalizeHeader(key);
    const value = row[normalizedKey];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value;
    }
  }
  return undefined;
}

function compactObject(value) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => {
      if (item === undefined || item === null || item === '') return false;
      if (Array.isArray(item) && item.length === 0) return false;
      return true;
    })
  );
}

function normalizeDriveId(value) {
  const rawValue = String(value).trim();
  const folderMatch = rawValue.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];

  const fileMatch = rawValue.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];

  const idParamMatch = rawValue.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch) return idParamMatch[1];

  return rawValue;
}

function requireArg(name, message) {
  const value = args[name];
  if (!value) {
    throw new Error(`${message}\n\nRun with --help for usage.`);
  }
  return value;
}

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;

    const [rawKey, inlineValue] = token.slice(2).split('=');
    const next = argv[i + 1];
    if (inlineValue !== undefined) {
      parsed[rawKey] = inlineValue;
    } else if (!next || next.startsWith('--')) {
      parsed[rawKey] = true;
    } else {
      parsed[rawKey] = next;
      i++;
    }
  }
  return parsed;
}

function printHelp() {
  console.log(`
Bulk upload monogram products from grouped embroidery files.

Local folder mode:
  node scripts/bulk-upload-monograms.mjs \\
    --source local \\
    --input "C:/path/to/downloaded/drive-folder" \\
    --logo "C:/path/to/logo.png" \\
    --serviceAccount "C:/path/to/firebase-service-account.json" \\
    --price 5000 \\
    --category Alphabets

Google Drive mode:
  node scripts/bulk-upload-monograms.mjs \\
    --source drive \\
    --driveFolderId 1Q1-1KC2pB5EHhIi1TYtvn-CSm6rLdYL5 \\
    --logo "C:/path/to/logo.png" \\
    --serviceAccount "C:/path/to/firebase-service-account.json" \\
    --googleServiceAccount "C:/path/to/google-service-account.json"

Drive logo:
  Replace --logo with --logoDriveFileId "https://drive.google.com/file/d/.../view"

Useful flags:
  --dryRun                 Show grouped products without uploading.
  --metadataSheet file.xlsx
                           Read product metadata from .xlsx, .csv, or .tsv.
  --metadataDriveFileId URL
                           Download metadata sheet from Drive in drive mode.
  --sheet Sheet1           Optional worksheet name for .xlsx files.
  --namePrefix "Product"   Produces names like "Product PF_023".
  --description "..."      Same description for each product.
  --fabrics "Agbada,Shirts"
  --tags "Sleeve,Pocket/Cuff"
  --dimensions "See included files"
  --stitchDensity Standard
  --hoopSize "See included files"
  --colorCount 1

Metadata columns:
  code, name, category, price, description, dimensions, stitch_count,
  stitch_density, fabrics, tags, formats, color_count, hoop_size
`);
}
