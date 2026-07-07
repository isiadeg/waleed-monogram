import fs from 'node:fs/promises';
import path from 'node:path';
import { SpreadsheetFile, Workbook } from '@oai/artifact-tool';

const extractedRoot = process.argv[2];
const outputPath = process.argv[3];

if (!extractedRoot || !outputPath) {
  throw new Error('Usage: node build-emb-metadata-workbook.mjs <extractedRoot> <outputPath>');
}

const embroideryExtensions = new Set(['DST', 'PES', 'EXP', 'JEF', 'HUS', 'VP3', 'XXX', 'VIP', 'EMB', 'EMX']);

const files = [];
await walk(extractedRoot, files);

const groups = new Map();
for (const file of files) {
  const code = extractProductCode(file.name);
  if (!code) continue;
  if (!groups.has(code)) groups.set(code, []);
  groups.get(code).push(file);
}

const sortedGroups = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
const rows = sortedGroups.map(([code, groupFiles]) => {
  const formats = [...new Set(groupFiles.map(file => path.extname(file.name).slice(1).toUpperCase()))].sort();
  const variantTags = inferTags(groupFiles);
  return [
    code,
    code,
    'Alphabets',
    5000,
    `Machine embroidery files for ${code}. Includes ${describeVariants(groupFiles)} in one grouped download.`,
    'logo.png',
    'Varies by included file',
    null,
    'Standard',
    'Agbada, Senator/Kaftan, Shirts',
    variantTags.join(', '),
    formats.join(', '),
    null,
    'Varies by included file',
    groupFiles.length,
    groupFiles.map(file => file.name).join(', ')
  ];
});

const workbook = Workbook.create();
const sheet = workbook.worksheets.add('Bulk Import');
sheet.showGridLines = false;

const headers = [
  'code',
  'name',
  'category',
  'price',
  'description',
  'preview_image',
  'dimensions',
  'stitch_count',
  'stitch_density',
  'fabrics',
  'tags',
  'formats',
  'color_count',
  'hoop_size',
  'file_count',
  'matched_files'
];

sheet.getRangeByIndexes(0, 0, 1, headers.length).values = [headers];
if (rows.length) {
  sheet.getRangeByIndexes(1, 0, rows.length, headers.length).values = rows;
}

const usedRange = sheet.getRangeByIndexes(0, 0, Math.max(rows.length + 1, 2), headers.length);
usedRange.format = {
  font: { name: 'Aptos', size: 10 },
  borders: { preset: 'inside', style: 'thin', color: '#E5E7EB' }
};

const headerRange = sheet.getRangeByIndexes(0, 0, 1, headers.length);
headerRange.format = {
  fill: '#1F2937',
  font: { bold: true, color: '#FFFFFF', name: 'Aptos', size: 10 },
  wrapText: true,
  horizontalAlignment: 'center',
  verticalAlignment: 'center',
  borders: { preset: 'all', style: 'thin', color: '#111827' }
};

sheet.freezePanes.freezeRows(1);
sheet.getRange('D:D').format.numberFormat = '#,##0';
sheet.getRange('H:H').format.numberFormat = '#,##0';
sheet.getRange('M:M').format.numberFormat = '#,##0';
sheet.getRange('O:O').format.numberFormat = '#,##0';
sheet.getRange('A:A').format.columnWidth = 12;
sheet.getRange('B:B').format.columnWidth = 16;
sheet.getRange('C:C').format.columnWidth = 14;
sheet.getRange('D:D').format.columnWidth = 12;
sheet.getRange('E:E').format.columnWidth = 52;
sheet.getRange('F:F').format.columnWidth = 16;
sheet.getRange('G:G').format.columnWidth = 18;
sheet.getRange('I:I').format.columnWidth = 16;
sheet.getRange('J:J').format.columnWidth = 28;
sheet.getRange('K:K').format.columnWidth = 26;
sheet.getRange('L:L').format.columnWidth = 14;
sheet.getRange('N:N').format.columnWidth = 18;
sheet.getRange('P:P').format.columnWidth = 70;
sheet.getRangeByIndexes(1, 4, Math.max(rows.length, 1), 1).format.wrapText = true;
sheet.getRangeByIndexes(1, 15, Math.max(rows.length, 1), 1).format.wrapText = true;

const notes = workbook.worksheets.add('Notes');
notes.showGridLines = false;
notes.getRange('A1').values = [['Bulk Import Notes']];
notes.getRange('A1').format = {
  fill: '#1F2937',
  font: { bold: true, color: '#FFFFFF', size: 14 }
};
notes.getRange('A3:B9').values = [
  ['Rows generated', rows.length],
  ['Source files found', files.length],
  ['Preview image used', 'logo.png'],
  ['Action needed', 'Upload one image named logo.png in the Bulk Import Preview Images picker.'],
  ['Embroidery formats found', [...new Set(files.map(file => path.extname(file.name).slice(1).toUpperCase()))].sort().join(', ')],
  ['Import rule', 'The app matches code values like PF_023 to embroidery filenames beginning with the same code.'],
  ['Generated from', extractedRoot]
];
notes.getRange('A3:A9').format = { font: { bold: true }, fill: '#F3F4F6' };
notes.getRange('A:B').format.autofitColumns();

await fs.mkdir(path.dirname(outputPath), { recursive: true });
const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(outputPath);

async function walk(dir, result) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(fullPath, result);
      continue;
    }

    const ext = path.extname(entry.name).slice(1).toUpperCase();
    if (entry.isFile() && embroideryExtensions.has(ext)) {
      const stat = await fs.stat(fullPath);
      result.push({ name: entry.name, path: fullPath, size: stat.size });
    }
  }
}

function extractProductCode(value) {
  const baseName = path.basename(value, path.extname(value));
  const match = baseName.match(/(?:^|[^a-z0-9])([a-z]{1,5})[\s_-]?(\d{2,5})(?=$|[^0-9])/i);
  if (!match) return '';
  return `${match[1].toUpperCase()}_${match[2].padStart(3, '0')}`;
}

function inferTags(groupFiles) {
  const tags = new Set(['Agbada (Chest)', 'Pocket/Cuff']);
  const names = groupFiles.map(file => file.name.toLowerCase()).join(' ');
  if (names.includes('kid')) tags.add('Kids');
  if (names.includes('_sp') || names.includes(' sp') || names.includes('sleeve')) tags.add('Sleeve');
  if (names.includes('flap')) tags.add('Flap');
  if (names.includes('_f') || names.includes(' f')) tags.add('Front');
  if (names.includes('_p') || names.includes(' p')) tags.add('Pocket');
  return [...tags];
}

function describeVariants(groupFiles) {
  const names = groupFiles.map(file => file.name.toLowerCase()).join(' ');
  const parts = [];
  if (names.includes('_f') || names.includes(' f')) parts.push('front');
  if (names.includes('_p') || names.includes(' p')) parts.push('pocket');
  if (names.includes('_sp') || names.includes(' sp') || names.includes('sleeve')) parts.push('sleeve');
  if (names.includes('kid')) parts.push('kids sizing');
  return parts.length ? `${parts.join(', ')} variant files` : `${groupFiles.length} variant file(s)`;
}
