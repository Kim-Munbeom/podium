import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const sourceDir = path.join(repoRoot, "src");
const iconDir = path.join(sourceDir, "icons");
const screenshotDir = path.join(repoRoot, "store", "screenshots");
const storeDocDir = path.join(repoRoot, "docs", "store");

const SCREENSHOT_WIDTH = 1280;
const SCREENSHOT_HEIGHT = 800;
const MAX_SCREENSHOTS = 5;
const ICON_SIZES = [16, 32, 48, 128];
const STORE_ICON_SIZE = 128;
const STORE_ICON_PADDING = 16;
const SUMMARY_MAX_LENGTH = 132;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const COLOR_TYPE_RGB = 2;
const COLOR_TYPE_RGBA = 6;
const RGBA_BYTES_PER_PIXEL = 4;

const ALLOWED_PLACEHOLDERS = new Set(["연락처 이메일", "개발자 이름", "처리방침 URL", "시행일", "라이선스"]);
const UNFINISHED_MARKERS = [/\bTODO\b/, /\bTBD\b/, /lorem/i];
const FORBIDDEN_CLAIMS = ["최고", "공식", "1위", "100%"];
// Local part, "@", then a domain ending in an alphabetic TLD, so version pins such as name@1.2.3 are not mistaken for addresses.
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;

// Permissions Podium deliberately does not declare (design D5, D10). permissions.md may name them only to say they are not used.
const UNDECLARED_PERMISSIONS = [
  "storage",
  "unlimitedStorage",
  "tabs",
  "host_permissions",
  "optional_host_permissions",
  "optional_permissions",
  "webNavigation",
  "declarativeNetRequest",
  "downloads",
  "debugger",
  "contextMenus",
  "sidePanel",
  "notifications",
  "cookies",
  "history",
  "<all_urls>",
  "file:///*",
];
const NEGATION_MARKERS = ["않", "없", "not ", "Not ", "No ", "no "];

interface PngHeader {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlace: number;
}

interface PngChunk {
  type: string;
  data: Buffer;
}

const readChunks = (bytes: Buffer): PngChunk[] => {
  assert.ok(bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE), "PNG 서명이 아니다");
  const chunks: PngChunk[] = [];
  let offset = PNG_SIGNATURE.length;
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("latin1", offset + 4, offset + 8);
    chunks.push({ type, data: bytes.subarray(offset + 8, offset + 8 + length) });
    offset += 12 + length;
  }
  return chunks;
};

const readHeader = (bytes: Buffer): PngHeader => {
  const [first] = readChunks(bytes);
  assert.equal(first?.type, "IHDR", "첫 청크가 IHDR이 아니다");
  const data = first.data;
  return { width: data.readUInt32BE(0), height: data.readUInt32BE(4), bitDepth: data[8]!, colorType: data[9]!, interlace: data[12]! };
};

const paeth = (left: number, up: number, upLeft: number) => {
  const estimate = left + up - upLeft;
  const toLeft = Math.abs(estimate - left);
  const toUp = Math.abs(estimate - up);
  const toUpLeft = Math.abs(estimate - upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) return left;
  return toUp <= toUpLeft ? up : upLeft;
};

// Only 8-bit RGBA without interlacing is supported; anything else fails instead of being guessed at.
const decodeRgba = (bytes: Buffer) => {
  const header = readHeader(bytes);
  assert.equal(header.bitDepth, 8, "8비트 PNG만 디코드한다");
  assert.equal(header.colorType, COLOR_TYPE_RGBA, "RGBA(색 유형 6) PNG만 디코드한다");
  assert.equal(header.interlace, 0, "비인터레이스 PNG만 디코드한다");
  const compressed = Buffer.concat(readChunks(bytes).filter((chunk) => chunk.type === "IDAT").map((chunk) => chunk.data));
  const raw = inflateSync(compressed);
  const stride = header.width * RGBA_BYTES_PER_PIXEL;
  assert.equal(raw.length, header.height * (stride + 1), "압축을 푼 데이터 길이가 크기와 맞지 않는다");
  const pixels = Buffer.alloc(header.height * stride);
  for (let row = 0; row < header.height; row += 1) {
    const filter = raw[row * (stride + 1)]!;
    const source = raw.subarray(row * (stride + 1) + 1, (row + 1) * (stride + 1));
    for (let column = 0; column < stride; column += 1) {
      const left = column >= RGBA_BYTES_PER_PIXEL ? pixels[row * stride + column - RGBA_BYTES_PER_PIXEL]! : 0;
      const up = row > 0 ? pixels[(row - 1) * stride + column]! : 0;
      const upLeft = row > 0 && column >= RGBA_BYTES_PER_PIXEL ? pixels[(row - 1) * stride + column - RGBA_BYTES_PER_PIXEL]! : 0;
      const predictors = [0, left, up, Math.floor((left + up) / 2), paeth(left, up, upLeft)];
      assert.ok(filter < predictors.length, `알 수 없는 PNG 필터 ${filter}`);
      pixels[row * stride + column] = (source[column]! + predictors[filter]!) & 0xff;
    }
  }
  return { ...header, pixels };
};

const listScreenshots = () =>
  existsSync(screenshotDir) ? readdirSync(screenshotDir).filter((name) => name.endsWith(".png")).sort() : [];

const readText = (filePath: string) => readFileSync(filePath, "utf8");
const relative = (filePath: string) => path.relative(repoRoot, filePath);
const manifest = () => JSON.parse(readText(path.join(sourceDir, "manifest.json")));

const storeDocs = () =>
  existsSync(storeDocDir)
    ? readdirSync(storeDocDir)
        .filter((name) => name.endsWith(".md"))
        .map((name) => path.join(storeDocDir, name))
    : [];

const listingDocuments = () => [...storeDocs(), path.join(repoRoot, "README.md"), path.join(repoRoot, "store", "icon-notes.md")];

const ownTextFiles = () => [
  ...listingDocuments(),
  path.join(repoRoot, "store", "icon.svg"),
  path.join(repoRoot, "store", "make-icons.mjs"),
  path.join(repoRoot, "scripts", "screenshots.mjs"),
  fileURLToPath(import.meta.url),
];

const sectionOf = (markdown: string, heading: string) => {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start === -1) return undefined;
  const level = heading.split(" ")[0]!.length;
  const isSibling = (line: string) => /^#+ /.test(line) && line.split(" ")[0]!.length <= level;
  const end = lines.findIndex((line, index) => index > start && isSibling(line));
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n");
};

test("store/screenshots에 1~5장의 PNG가 있고 모두 정확히 1280×800이다", () => {
  const names = listScreenshots();
  assert.ok(names.length >= 1 && names.length <= MAX_SCREENSHOTS, `스크린샷 수 ${names.length}는 1~${MAX_SCREENSHOTS}가 아니다`);
  for (const name of names) {
    const { width, height } = readHeader(readFileSync(path.join(screenshotDir, name)));
    assert.deepEqual({ name, width, height }, { name, width: SCREENSHOT_WIDTH, height: SCREENSHOT_HEIGHT });
  }
});

test("스크린샷은 알파 채널이 없는 8비트 RGB PNG다", () => {
  const names = listScreenshots();
  assert.ok(names.length > 0, "스크린샷이 없다");
  for (const name of names) {
    const { bitDepth, colorType } = readHeader(readFileSync(path.join(screenshotDir, name)));
    assert.deepEqual({ name, bitDepth, colorType }, { name, bitDepth: 8, colorType: COLOR_TYPE_RGB });
  }
});

test("src/icons의 네 아이콘은 이름에 맞는 크기의 정사각형 PNG다", () => {
  for (const size of ICON_SIZES) {
    const { width, height } = readHeader(readFileSync(path.join(iconDir, `icon-${size}.png`)));
    assert.deepEqual({ size, width, height }, { size, width: size, height: size });
  }
});

test("매니페스트가 가리키는 아이콘이 모두 있고 선언한 크기와 같다", () => {
  const { icons = {}, action = {} } = manifest();
  const declared = [...Object.entries<string>(icons), ...Object.entries<string>(action.default_icon ?? {})];
  assert.ok(declared.length > 0, "아이콘 선언이 없다");
  for (const [size, iconPath] of declared) {
    const filePath = path.join(sourceDir, iconPath);
    assert.ok(existsSync(filePath), `${iconPath} 파일이 없다`);
    const { width, height } = readHeader(readFileSync(filePath));
    assert.deepEqual({ iconPath, width, height }, { iconPath, width: Number(size), height: Number(size) });
  }
});

test("128 아이콘은 사방 16px의 알파가 모두 0이고 안쪽 96×96 그림이 비어 있지 않다", () => {
  const { width, height, pixels } = decodeRgba(readFileSync(path.join(iconDir, `icon-${STORE_ICON_SIZE}.png`)));
  assert.deepEqual({ width, height }, { width: STORE_ICON_SIZE, height: STORE_ICON_SIZE });
  const alphaAt = (x: number, y: number) => pixels[(y * width + x) * RGBA_BYTES_PER_PIXEL + 3]!;
  const isPadding = (x: number, y: number) =>
    x < STORE_ICON_PADDING || y < STORE_ICON_PADDING || x >= width - STORE_ICON_PADDING || y >= height - STORE_ICON_PADDING;
  let visibleInside = 0;
  const visiblePadding: string[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (alphaAt(x, y) === 0) continue;
      if (isPadding(x, y)) visiblePadding.push(`${x},${y}`);
      else visibleInside += 1;
    }
  }
  assert.deepEqual(visiblePadding.slice(0, 10), [], `여백에 알파가 0이 아닌 화소가 ${visiblePadding.length}개 있다`);
  assert.ok(visibleInside > 0, "그림 영역이 비어 있다");
});

test("listing.md의 요약은 매니페스트 description과 글자 그대로 같고 132자 이하다", () => {
  const section = sectionOf(readText(path.join(storeDocDir, "listing.md")), "## 요약");
  assert.ok(section !== undefined, "listing.md에 '## 요약' 절이 없다");
  const summary = /```text\n([^\n]*)\n```/.exec(section)?.[1];
  assert.ok(summary !== undefined, "'## 요약' 절에 한 줄짜리 ```text 블록이 없다");
  const { description } = manifest();
  assert.equal(summary, description);
  assert.ok([...summary].length <= SUMMARY_MAX_LENGTH, `요약이 ${[...summary].length}자다`);
});

test("permissions.md는 매니페스트의 모든 권한에 한국어와 영어 사유를 담고, 그 밖의 권한에는 사유 절이 없다", () => {
  const markdown = readText(path.join(storeDocDir, "permissions.md"));
  const reasons = sectionOf(markdown, "## 권한별 사유");
  assert.ok(reasons !== undefined, "permissions.md에 '## 권한별 사유' 절이 없다");
  const headings = [...reasons.matchAll(/^### `([^`]+)`$/gm)].map((match) => match[1]);
  const { permissions = [] } = manifest();
  assert.deepEqual([...headings].sort(), [...permissions].sort(), "사유 절의 권한 목록이 매니페스트 permissions와 다르다");
  for (const permission of permissions) {
    const body = sectionOf(reasons, `### \`${permission}\``) ?? "";
    assert.match(body, /^- 한국어: \S.{20,}$/m, `${permission}의 한국어 사유가 없다`);
    assert.match(body, /^- English: \S.{20,}$/m, `${permission}의 영어 사유가 없다`);
  }
});

test("permissions.md는 매니페스트에 없는 권한을 부정문으로만 언급한다", () => {
  const { permissions = [] } = manifest();
  const lines = readText(path.join(storeDocDir, "permissions.md")).split("\n");
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const offending: string[] = [];
  for (const name of UNDECLARED_PERMISSIONS.filter((candidate) => !permissions.includes(candidate))) {
    // A name followed by "." is an API (e.g. tabs.connect), not the permission itself.
    const mention = new RegExp(`(^|[^A-Za-z_.])${escape(name)}(?![A-Za-z_.])`);
    for (const line of lines) {
      if (!mention.test(line)) continue;
      if (/^#+ /.test(line) || !NEGATION_MARKERS.some((marker) => line.includes(marker))) offending.push(`${name}: ${line}`);
    }
  }
  assert.deepEqual(offending, []);
});

test("자리표시자는 허용 목록 안에 있고 모두 open-items.md에 나오며, 미완성 표시가 없다", () => {
  const documents = listingDocuments();
  for (const filePath of documents) assert.ok(existsSync(filePath), `${relative(filePath)}가 없다`);
  const openItems = readText(path.join(storeDocDir, "open-items.md"));
  const problems: string[] = [];
  for (const filePath of documents) {
    const text = readText(filePath);
    const placeholders = [...text.matchAll(/\{\{([^{}]*)\}\}/g)].map((match) => match[1]!);
    const openBraces = text.split("{{").length - 1;
    const closeBraces = text.split("}}").length - 1;
    if (openBraces !== placeholders.length || closeBraces !== placeholders.length) problems.push(`${relative(filePath)}: 짝이 맞지 않는 {{ }}`);
    for (const name of placeholders) {
      if (!ALLOWED_PLACEHOLDERS.has(name)) problems.push(`${relative(filePath)}: 허용되지 않은 자리표시자 {{${name}}}`);
      else if (!openItems.includes(`{{${name}}}`)) problems.push(`${relative(filePath)}: {{${name}}}가 open-items.md에 없다`);
    }
    for (const marker of UNFINISHED_MARKERS) if (marker.test(text)) problems.push(`${relative(filePath)}: 미완성 표시 ${marker}`);
  }
  assert.deepEqual(problems, []);
});

test("문서에 금지 표현이 없다", () => {
  const found = listingDocuments().flatMap((filePath) =>
    FORBIDDEN_CLAIMS.filter((claim) => readText(filePath).includes(claim)).map((claim) => `${relative(filePath)}: ${claim}`),
  );
  assert.deepEqual(found, []);
});

test("이 작업이 쓴 파일에 이메일 주소와 홈 디렉터리 경로가 없다", () => {
  const homeDirectory = os.homedir();
  const found: string[] = [];
  for (const filePath of ownTextFiles()) {
    assert.ok(existsSync(filePath), `${relative(filePath)}가 없다`);
    const text = readText(filePath);
    const address = EMAIL_PATTERN.exec(text)?.[0];
    if (address) found.push(`${relative(filePath)}: ${address}`);
    if (text.includes(homeDirectory)) found.push(`${relative(filePath)}: 홈 디렉터리 경로`);
  }
  assert.deepEqual(found, []);
});
