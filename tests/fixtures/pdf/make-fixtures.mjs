// Regenerates the static PDF viewer fixtures in this directory: `node tests/fixtures/pdf/make-fixtures.mjs`.
// qpdf is not installed, so the encrypted fixture follows the PDF 1.7 Standard security handler (R2, 40-bit RC4)
// using Node's MD5 and a local RC4 (OpenSSL 3 no longer ships RC4 in the default provider).
// Fixtures that makePdf (Chrome page.pdf) cannot produce live here: Chrome always embeds fonts and never encrypts.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const fixtureDir = new URL("./", import.meta.url);

const USER_PASSWORD = "podium";
const OWNER_PASSWORD = "podium-owner";
const PERMISSIONS = -44;
const RC4_KEY_BYTES = 5;
// Algorithm 2 padding string from the PDF specification (7.6.3.3).
const PASSWORD_PADDING = Buffer.from(
  "28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A",
  "hex",
);

const rc4 = (key, data) => {
  const state = Array.from({ length: 256 }, (_, index) => index);
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + state[i] + key[i % key.length]) & 0xff;
    [state[i], state[j]] = [state[j], state[i]];
  }
  const output = Buffer.alloc(data.length);
  let i = 0;
  j = 0;
  for (let index = 0; index < data.length; index += 1) {
    i = (i + 1) & 0xff;
    j = (j + state[i]) & 0xff;
    [state[i], state[j]] = [state[j], state[i]];
    output[index] = data[index] ^ state[(state[i] + state[j]) & 0xff];
  }
  return output;
};

const md5 = (...parts) => createHash("md5").update(Buffer.concat(parts)).digest();

const padPassword = (password) => Buffer.concat([Buffer.from(password, "latin1"), PASSWORD_PADDING]).subarray(0, 32);

const toBuffer = (part) => (Buffer.isBuffer(part) ? part : Buffer.from(part, "latin1"));

const stream = (dictionary, data) =>
  Buffer.concat([toBuffer(`<< ${dictionary} /Length ${data.length} >>\nstream\n`), toBuffer(data), toBuffer("\nendstream")]);

// objects[i] is the body of object i + 1. Offsets are computed so the xref table is exact.
const buildPdf = (objects, trailerExtra = "") => {
  const chunks = [toBuffer("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n")];
  let offset = chunks[0].length;
  const offsets = objects.map((body, index) => {
    const chunk = Buffer.concat([toBuffer(`${index + 1} 0 obj\n`), toBuffer(body), toBuffer("\nendobj\n")]);
    chunks.push(chunk);
    const start = offset;
    offset += chunk.length;
    return start;
  });
  const xrefRows = offsets.map((start) => `${String(start).padStart(10, "0")} 00000 n \n`).join("");
  chunks.push(
    toBuffer(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${xrefRows}` +
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${trailerExtra} >>\nstartxref\n${offset}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(chunks);
};

const makeEncryptedPdf = () => {
  const fileId = md5(toBuffer("podium encrypted fixture"));
  const ownerKey = md5(padPassword(OWNER_PASSWORD)).subarray(0, RC4_KEY_BYTES);
  const ownerEntry = rc4(ownerKey, padPassword(USER_PASSWORD));
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(PERMISSIONS);
  const fileKey = md5(padPassword(USER_PASSWORD), ownerEntry, permissions, fileId).subarray(0, RC4_KEY_BYTES);
  const userEntry = rc4(fileKey, PASSWORD_PADDING);
  const objectKey = (objectNumber) => {
    const suffix = Buffer.from([objectNumber & 0xff, (objectNumber >> 8) & 0xff, (objectNumber >> 16) & 0xff, 0, 0]);
    return md5(fileKey, suffix).subarray(0, RC4_KEY_BYTES + 5);
  };
  const content = rc4(objectKey(4), toBuffer("BT /F1 36 Tf 40 140 Td (Secret) Tj ET"));
  return buildPdf(
    [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 300] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      stream("", content),
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      `<< /Filter /Standard /V 1 /R 2 /O <${ownerEntry.toString("hex")}> /U <${userEntry.toString("hex")}> /P ${PERMISSIONS} >>`,
    ],
    `/Encrypt 6 0 R /ID [<${fileId.toString("hex")}> <${fileId.toString("hex")}>]`,
  );
};

// Korean text in a non-embedded CID font (needs the UniKS-UCS2-H cMap), Latin text in non-embedded Helvetica
// (drawn with a system font), ZapfDingbats check marks (the only standard fonts pdf.js fetches from
// standard_fonts when system fonts are on), an ICCBased red square with a placeholder profile and a DeviceCMYK cyan square
// (both resolved without qcms because useWasm is false).
const makeFontsAndColorsPdf = () => {
  const korean = Buffer.from("안녕하세요", "utf16le").swap16().toString("hex").toUpperCase();
  const content = [
    "1 0 0 rg 40 40 160 160 re f",
    "/CSicc cs 1 0 0 sc 40 40 160 160 re f",
    "1 0 0 0 k 600 40 160 160 re f",
    "0 0 0 rg BT /F1 72 Tf 40 420 Td <" + korean + "> Tj ET",
    "BT /F2 72 Tf 40 300 Td (Hello Podium) Tj ET",
    "BT /F3 72 Tf 300 100 Td (4444) Tj ET",
  ].join("\n");
  const placeholderProfile = Buffer.alloc(128);
  return buildPdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 600] /Contents 4 0 R " +
      "/Resources << /Font << /F1 5 0 R /F2 8 0 R /F3 10 0 R >> /ColorSpace << /CSicc [/ICCBased 9 0 R] >> >> >>",
    stream("", content),
    "<< /Type /Font /Subtype /Type0 /BaseFont /HYSMyeongJo-Medium /Encoding /UniKS-UCS2-H /DescendantFonts [6 0 R] >>",
    "<< /Type /Font /Subtype /CIDFontType0 /BaseFont /HYSMyeongJo-Medium " +
      "/CIDSystemInfo << /Registry (Adobe) /Ordering (Korea1) /Supplement 1 >> /FontDescriptor 7 0 R /DW 1000 >>",
    "<< /Type /FontDescriptor /FontName /HYSMyeongJo-Medium /Flags 6 /FontBBox [0 -148 1001 880] " +
      "/ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 880 /StemV 93 >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    stream("/N 3 /Alternate /DeviceRGB", placeholderProfile),
    "<< /Type /Font /Subtype /Type1 /BaseFont /ZapfDingbats >>",
  ]);
};

// split.jp2 is a 64x64 image, left half red and right half blue, converted from PNG with macOS `sips -s format jp2`.
// It is kept as an input so this script runs anywhere; JPX needs the openjpeg nowasm fallback under useWasm:false.
const makeJpxPdf = async () => {
  const jp2 = await readFile(new URL("split.jp2", fixtureDir));
  const content = "q 200 0 0 200 20 20 cm /Im0 Do Q";
  return buildPdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 240] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>",
    stream("", content),
    stream("/Type /XObject /Subtype /Image /Width 64 /Height 64 /Filter /JPXDecode", jp2),
  ]);
};

// Starts like a PDF so it passes the header check, then has no usable structure.
const makeCorruptPdf = () => toBuffer("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n" + "this file was cut short and has no objects\n".repeat(8));

const fixtures = {
  "empty.pdf": Buffer.alloc(0),
  "not-a-pdf.pdf": Buffer.from("이 파일은 확장자만 .pdf인 일반 텍스트입니다.\n", "utf8"),
  "corrupt.pdf": makeCorruptPdf(),
  "encrypted.pdf": makeEncryptedPdf(),
  "fonts-and-colors.pdf": makeFontsAndColorsPdf(),
  "jpx.pdf": await makeJpxPdf(),
};

for (const [name, bytes] of Object.entries(fixtures)) {
  await writeFile(new URL(name, fixtureDir), bytes);
  console.log(`${name}: ${bytes.length} bytes`);
}
