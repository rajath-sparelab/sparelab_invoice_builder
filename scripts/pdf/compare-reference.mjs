#!/usr/bin/env node
/**
 * Generates a reference-matched PDF via the running API, renders both reference
 * and generated PDFs to PNG at 300 DPI, and produces overlay/diff images + a
 * JSON report. Requires: pdftocairo, ImageMagick compare/convert, running API.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const repo = process.cwd();
const refPdf = path.join(repo, 'docs/reference/GST-DO-Proforma-Invoice-84.pdf');
const outDir = path.join(repo, '.tmp/pdf-compare');
const api = process.env.API_URL || 'http://localhost:3001';
const templateId = process.env.TEMPLATE_ID || '11111111-1111-1111-1111-111111111006';
const dpi = Number(process.env.DPI || 300);

const data = JSON.parse(fs.readFileSync(path.join(repo, 'tests/fixtures/pdf/precision-reference.fixture.json'), 'utf8'));

fs.mkdirSync(outDir, { recursive: true });
const body = JSON.stringify({ data, filename: 'precision-reference.pdf' });
const res = await fetch(`${api}/api/templates/${templateId}/pdf`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
if (!res.ok) {
  const t = await res.text();
  throw new Error(`PDF endpoint failed ${res.status}: ${t.slice(0, 500)}`);
}
const buf = Buffer.from(await res.arrayBuffer());
const genPdf = path.join(outDir, 'generated.pdf');
fs.writeFileSync(genPdf, buf);

const refPrefix = path.join(outDir, 'ref');
const genPrefix = path.join(outDir, 'gen');
execSync(`pdftocairo -png -r ${dpi} -singlefile "${refPdf}" "${refPrefix}"`);
execSync(`pdftocairo -png -r ${dpi} -singlefile "${genPdf}" "${genPrefix}"`);
execSync(`convert "${genPrefix}.png" "${refPrefix}.png" -compose multiply -composite "${outDir}/overlay-gen-ref.png"`);
execSync(`convert "${refPrefix}.png" "${genPrefix}.png" -compose multiply -composite "${outDir}/overlay-ref-gen.png"`);
let diffMetric = 'n/a';
try {
  diffMetric = execSync(`compare -metric AE "${refPrefix}.png" "${genPrefix}.png" "${outDir}/difference.png" 2>&1 || true`).toString().trim();
} catch (e) { diffMetric = String(e?.stdout || e?.message || e); }

// basic dimension check via pdfinfo
const refInfo = execSync(`pdfinfo "${refPdf}"`).toString();
const genInfo = execSync(`pdfinfo "${genPdf}"`).toString();
const pick = (s,k)=> (s.match(new RegExp(`^${k}:\\s*(.+)$`,'m'))||[])[1]?.trim();
const report = {
  referencePdf: refPdf,
  generatedPdf: genPdf,
  api,
  templateId,
  dpi,
  reference: { pageSize: pick(refInfo,'Page size'), pages: pick(refInfo,'Pages') },
  generated: { pageSize: pick(genInfo,'Page size'), pages: pick(genInfo,'Pages'), bytes: buf.length },
  diffMetricPixels: diffMetric,
  outputs: {
    referencePng: `${refPrefix}.png`,
    generatedPng: `${genPrefix}.png`,
    overlayGenRef: `${outDir}/overlay-gen-ref.png`,
    overlayRefGen: `${outDir}/overlay-ref-gen.png`,
    difference: `${outDir}/difference.png`,
  },
};
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
