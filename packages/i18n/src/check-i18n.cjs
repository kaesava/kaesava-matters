const fs = require('fs');
const path = require('path');
const Module = require('module');

const ts = require('typescript');
const { scanHardcodedClientStrings } = require('./check-i18n-ast.cjs');

const origResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, isMain, options) {
  try {
    return origResolve.call(this, request, parent, isMain, options);
  } catch (err) {
    if (request.endsWith('.js') && parent?.filename) {
      const tsCandidate = request.slice(0, -3) + '.ts';
      try {
        return origResolve.call(this, tsCandidate, parent, isMain, options);
      } catch {
        const tsxCandidate = request.slice(0, -3) + '.tsx';
        return origResolve.call(this, tsxCandidate, parent, isMain, options);
      }
    }
    throw err;
  }
};

require.extensions['.ts'] = function(module, filename) {
  const content = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  module._compile(compiled, filename);
};

// 1. Read and parse platform en dictionary + all Ring 3 capability & app i18n dictionaries dynamically
const { en: platformEn } = require('./dictionaries/en.ts');
const capabilitiesRoot = path.resolve(__dirname, '../../capabilities');
const appsRoot = path.resolve(__dirname, '../../../apps');
const ring3En = {};
function loadI18nFolders(rootDir) {
  if (!fs.existsSync(rootDir)) return;
  for (const dirName of fs.readdirSync(rootDir)) {
    const candidates = [
      path.join(rootDir, dirName, 'src', 'i18n'),
      path.join(rootDir, dirName, 'web', 'src', 'i18n'),
      path.join(rootDir, dirName, 'mobile', 'src', 'i18n'),
    ];
    for (const i18nDir of candidates) {
      if (!fs.existsSync(i18nDir) || !fs.statSync(i18nDir).isDirectory()) continue;
      for (const file of fs.readdirSync(i18nDir)) {
        if (!file.endsWith('.ts') || file === 'index.ts' || file.endsWith('.test.ts')) continue;
        const base = file.slice(0, -3);
        const mod = require(path.join(i18nDir, file));
        Object.assign(ring3En, mod[base] || {});
      }
    }
  }
}
loadI18nFolders(capabilitiesRoot);
loadI18nFolders(appsRoot);
const en = { ...platformEn, ...ring3En };

function getKeys(obj, prefix = '') {
  let keys = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys = keys.concat(getKeys(value, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

const enKeys = getKeys(en);
const enKeySet = new Set(enKeys);

// 1.5 Strict Banned Terminology & Tone Audit
const BANNED_PATTERNS = [
  { pattern: /\bLedger\b/i, reason: "Use 'History' or 'Transactions' instead of accounting jargon 'Ledger'." },
  { pattern: /\bMatrix\b/i, reason: "Use 'Payday Plan' instead of technical jargon 'Matrix'." },
  { pattern: /\bAllocation Grid\b/i, reason: "Use 'Payday Plan' instead of technical jargon 'Allocation Grid'." },
  { pattern: /\bWaterfall\b/i, reason: "Use 'Payday Plan' instead of technical jargon 'Waterfall'." },
  { pattern: /\bIncome Splits?\b/i, reason: "Use 'Payday Plan(s)' instead of 'Income Split(s)'." },
  { pattern: /\bPayday Splits?\b/i, reason: "Use 'Payday Plan(s)' instead of 'Payday Split(s)'." },
  { pattern: /\bIncome Allocations?\b/i, reason: "Use 'Payday Plan(s)' instead of 'Income Allocation(s)'." },
  { pattern: /\bPayday Allocations?\b/i, reason: "Use 'Payday Plan(s)' instead of 'Payday Allocation(s)'." },
  { pattern: /\bIncome Stream\b/i, reason: "Use 'Income Source' or 'Pay' instead of corporate speak 'Income Stream'." },
  { pattern: /\bObligations\b/i, reason: "Use 'Bills' or 'Commitments' instead of 'Obligations'." },
  { pattern: /\bDeficit Repair\b/i, reason: "Use 'Cover Shortfalls' or 'Fix Balances' instead of 'Deficit Repair'." },
  { pattern: /\bSinking (Goals|Funds)\b/i, reason: "Use 'Savings Goals' or 'Future Goals' instead of 'Sinking Goals'." },
  { pattern: /\bProrates\b/i, reason: "Use 'Calculates' or 'Works out' instead of math jargon 'Prorates'." },
  { pattern: /\bDiscretionary\b/i, reason: "Use 'Everyday' or 'Spending Money' instead of 'Discretionary'." },
  { pattern: /\bLumpy Expenses\b/i, reason: "Use 'Upcoming Bills' or 'Big Expenses' instead of 'Lumpy Expenses'." },
  { pattern: /\bAccumulator\b/i, reason: "Use 'Savings' or 'Goal' instead of 'Accumulator'." },
  { pattern: /\bToggle\b/i, reason: "Use 'Turn on/off' or 'Switch' instead of dev speak 'Toggle'." },
  { pattern: /\bPrimary Auth\b/i, reason: "Use 'Login Email' instead of dev speak 'Primary Auth'." },
  { pattern: /\b(Partner|Housemate)s?\b/i, reason: "Use 'Household member(s)' instead of 'Partner/Housemate'." },
  { pattern: /\bReconcile\b/i, reason: "Use 'Check Balances' or 'Match Bank' instead of accounting jargon 'Reconcile'." },
  { pattern: /\(\$\s*AUD\)/i, reason: "Hardcoded '($ AUD)' in i18n label. Money Matters is 100% globally parameterized; use dynamic currency." },
  { pattern: /\(\$\s*USD\)/i, reason: "Hardcoded '($ USD)' in i18n label. Money Matters is 100% globally parameterized; use dynamic currency." },
  { pattern: /\bAUD\s*\/\s*(mo|yr|week|month|year)\b/i, reason: "Hardcoded 'AUD' in frequency pricing. Use dynamic currency format." },
  { pattern: />\s*\$0/i, reason: "Hardcoded '$0' in comparison label. Use zero currency format or dynamic currency." },
  { pattern: /(?<!\{)\bPools?\b(?!\})/i, reason: "Use 'Envelope(s)' instead of 'Pool(s)'." },
  { pattern: /(?<!\{)\bBuckets?\b(?!\})/i, reason: "Use 'Envelope(s)' instead of 'Bucket(s)'." },
];

const terminologyErrors = [];
for (const key of enKeys) {
  const value = getKeyValue(en, key);
  if (typeof value === "string") {
    for (const rule of BANNED_PATTERNS) {
      if (rule.pattern.test(value)) {
        terminologyErrors.push({ key, value, reason: rule.reason });
      }
    }
  }
}

function getKeyValue(obj, pathStr) {
  return pathStr.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

if (terminologyErrors.length > 0) {
  console.error(`\x1b[31m[Terminology Audit Failure] Found ${terminologyErrors.length} banned term(s) in en.ts:\x1b[0m\n`);
  for (const err of terminologyErrors) {
    console.error(`  \x1b[33mKey: "${err.key}"\x1b[0m -> \x1b[36m"${err.value}"\x1b[0m`);
    console.error(`  \x1b[31mError:\x1b[0m ${err.reason}\n`);
  }
  process.exit(1);
}

// [i18n Scope Note] Japanese (ja.ts) dictionary is archived in ./dictionaries/archive/ja.ts; full multi-language parity is deferred to Release 2 (V2_SCOPE.md).

// 2. Scan codebase for missing t('key') references
const monorepoRoot = path.resolve(__dirname, '../../../');
const errors = [];
const jsxWarnings = [];
const astClientStringErrors = [];

function findJsTsFiles(dir, files = []) {
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      if (
        file !== 'node_modules' &&
        file !== '.next' &&
        file !== '.open-next' &&
        file !== '.wrangler' &&
        file !== '.turbo' &&
        file !== '.expo' &&
        file !== 'dist' &&
        file !== '.gemini' &&
        file !== 'build' &&
        file !== 'coverage'
      ) {
        findJsTsFiles(fullPath, files);
      }
    } else if (/\.(ts|tsx|js|jsx)$/.test(file)) {
      files.push(fullPath);
    }
  }
  return files;
}

function getLineNumber(content, index) {
  const before = content.substring(0, index);
  return before.split('\n').length;
}

const files = [];
const appsDir = path.join(monorepoRoot, 'apps');
const packagesDir = path.join(monorepoRoot, 'packages');

if (fs.existsSync(appsDir)) findJsTsFiles(appsDir, files);
if (fs.existsSync(packagesDir)) findJsTsFiles(packagesDir, files);

const bannedKeyErrors = [];
const bannedKeyRegex = /(?:pool|matrix|partner|historyLedger|runSplit|splitIncome)/i;
for (const key of enKeys) {
  if (bannedKeyRegex.test(key)) {
    bannedKeyErrors.push(key);
  }
}

const tRegex = /\bt\(\s*(['"`])(.*?)\1/g;
const dynamicTErrors = [];
const dynamicTRegex = /(?<![a-zA-Z0-9_.])t\(\s*(?:`[^`]*\$\{[^)]*|(['"`])[^'"`]*\1\s*\+[^)]*)/g;
const nonTestContents = [];

for (const file of files) {
  if (
    file.includes('dictionaries/') || 
    file.includes('check-i18n.js') ||
    file.includes('check-i18n.cjs') ||
    file.includes('check-i18n-ast.cjs') ||
    /\.(test|spec)\.(ts|tsx|js|jsx)$/.test(file)
  ) {
    continue;
  }

  const content = fs.readFileSync(file, 'utf8');
  nonTestContents.push(content);

  for (const issue of scanHardcodedClientStrings(file, content)) {
    astClientStringErrors.push({
      file: path.relative(monorepoRoot, file),
      line: issue.line,
      text: issue.text,
    });
  }

  let dynMatch;
  while ((dynMatch = dynamicTRegex.exec(content)) !== null) {
    dynamicTErrors.push({
      file: path.relative(monorepoRoot, file),
      line: getLineNumber(content, dynMatch.index),
      expr: dynMatch[0].slice(0, 60),
    });
  }

  let match;
  while ((match = tRegex.exec(content)) !== null) {
    const key = match[2];
    if (key.includes('${') || key.includes('+')) continue;
    if (!enKeySet.has(key)) {
      errors.push({
        file: path.relative(monorepoRoot, file),
        key,
        line: getLineNumber(content, match.index),
      });
    }
  }

  // Strict Un-Externalized JSX String Literal Detector
  // Flags raw English user-facing text literals in TSX (>Text< or >"Text"<) that bypass t()
  if (file.endsWith('.tsx')) {
    const jsxTextRegex = />\s*([A-Za-z0-9\s,\.\?\!\'\-\$\:\;\&\%\#]{4,})\s*</g;
    let jsxMatch;
    while ((jsxMatch = jsxTextRegex.exec(content)) !== null) {
      const text = jsxMatch[1].trim();
      // Filter out technical symbols, CSS class names, single numbers, and code identifiers
      if (
        text.length >= 4 &&
        /[A-Za-z]/.test(text) &&
        !/^(true|false|undefined|null|submit|text|button|number|checkbox|email|password|date|hidden|radio)$/i.test(text) &&
        !/^[0-9\s$\.\,\-\+\/\*\%\#\@\:\;]+$/.test(text) &&
        !/^[A-Z0-9_\-\.\:\/]+$/.test(text) &&
        !/^flex|grid|hidden|block|inline|relative|absolute|sticky|fixed|w-|h-|p-|m-|text-|bg-|border-|rounded-|shadow-|cursor-|hover:/i.test(text)
      ) {
        const line = getLineNumber(content, jsxMatch.index);
        const lineContent = content.split('\n')[line - 1] || '';
        if (
          /^\s*(\*|\/\*|\/\/|interface|type|export interface|export type)\b/.test(lineContent) ||
          /(:\s*|=>\s*|<)(Record|Promise|Array|React|KeyboardEvent|StyleProp)\b|;\s*|\bprev\s*-\s*1\b|\bonKeyDown\b/.test(lineContent) ||
          /^(Money Matters|Tradie Matters|Neon DB|Cloudflare R2|Cloudflare Workers \/ OpenNext|Inngest Cloud|PostHog|Sentry|Stripe|Resend API)$/.test(text.trim()) ||
          /Record|Array|Promise|KeyboardEvent|onKeyDown|prev - 1|&amp;|&apos;|\.length\b|&&|\|\|/.test(text) ||
          /^\d+\s*(&&|\|\|)/.test(text)
        ) {
          continue;
        }
        jsxWarnings.push({
          file: path.relative(monorepoRoot, file),
          line,
          text,
        });
      }
    }
  }
}

const combinedSourceText = nonTestContents.join('\n');
const unusedKeys = enKeys.filter((k) => !combinedSourceText.includes(k));

if (bannedKeyErrors.length > 0) {
  console.error(`\x1b[31mFound ${bannedKeyErrors.length} banned legacy key name(s) in en.ts:\x1b[0m\n`);
  for (const k of bannedKeyErrors) console.error(`  \x1b[33m${k}\x1b[0m`);
  process.exit(1);
}

if (dynamicTErrors.length > 0) {
  console.error(`\x1b[31mFound ${dynamicTErrors.length} forbidden dynamic t() call(s):\x1b[0m\n`);
  for (const err of dynamicTErrors) {
    console.error(`  \x1b[33m${err.file}:${err.line}\x1b[0m - ${err.expr}`);
  }
  process.exit(1);
}

if (unusedKeys.length > 0) {
  console.error(`\x1b[31mFound ${unusedKeys.length} unused translation key(s) in en.ts:\x1b[0m\n`);
  for (const k of unusedKeys) console.error(`  \x1b[33m${k}\x1b[0m`);
  process.exit(1);
}

if (errors.length > 0) {
  console.error(`\x1b[31mFound ${errors.length} missing translation keys:\x1b[0m\n`);
  for (const err of errors) {
    console.error(`  \x1b[33m${err.file}:${err.line}\x1b[0m - Key \x1b[36m"${err.key}"\x1b[0m is missing in en.ts`);
  }
  process.exit(1);
}

if (astClientStringErrors.length > 0) {
  console.error(`\x1b[31mFound ${astClientStringErrors.length} hardcoded client toast/dialog violation(s):\x1b[0m\n`);
  for (const err of astClientStringErrors) {
    console.error(`  \x1b[33m[i18n AST Audit Failure] ${err.file}:${err.line}\x1b[0m - \x1b[36m${err.text}\x1b[0m`);
  }
  process.exit(1);
}

if (jsxWarnings.length > 0) {
  console.error(`\x1b[31mFound ${jsxWarnings.length} un-externalized text warnings in TSX components:\x1b[0m\n`);
  for (const warn of jsxWarnings) {
    console.error(`  \x1b[33m[i18n Audit Failure] ${warn.file}:${warn.line}\x1b[0m - Un-externalized text: \x1b[36m"${warn.text.slice(0, 40)}"\x1b[0m`);
  }
  process.exit(1);
}

// 6. Legal Snapshot Drift Guard (ensures /terms and /privacy edits bump version & snapshot)
const commandsSrc = fs.readFileSync(path.resolve(__dirname, '../../types/src/commands.types.ts'), 'utf8');
const termsVersionMatch = commandsSrc.match(/CURRENT_TERMS_VERSION\s*=\s*"([^"]+)"/);
const privacyVersionMatch = commandsSrc.match(/CURRENT_PRIVACY_VERSION\s*=\s*"([^"]+)"/);
if (!termsVersionMatch || !privacyVersionMatch) {
  console.error('\x1b[31mMissing CURRENT_TERMS_VERSION or CURRENT_PRIVACY_VERSION in packages/types/src/commands.types.ts\x1b[0m');
  process.exit(1);
}
const termsSnapPath = path.resolve(__dirname, `../legal-snapshots/${termsVersionMatch[1]}.json`);
const privacySnapPath = path.resolve(__dirname, `../legal-snapshots/${privacyVersionMatch[1]}.json`);
if (!fs.existsSync(termsSnapPath) || !fs.existsSync(privacySnapPath)) {
  console.error(`\x1b[31mMissing legal snapshot file for version ${termsVersionMatch[1]} / ${privacyVersionMatch[1]} in packages/i18n/legal-snapshots/\x1b[0m`);
  process.exit(1);
}
const termsSnap = JSON.parse(fs.readFileSync(termsSnapPath, 'utf8'));
const privacySnap = JSON.parse(fs.readFileSync(privacySnapPath, 'utf8'));
if (JSON.stringify(termsSnap.terms) !== JSON.stringify(en.terms) || JSON.stringify(privacySnap.privacy) !== JSON.stringify(en.privacy)) {
  console.error('\x1b[31m[Legal Snapshot Drift] packages/i18n/src/dictionaries/en/privacy.ts was modified without creating a new snapshot in packages/i18n/legal-snapshots/ and bumping CURRENT_TERMS_VERSION / CURRENT_PRIVACY_VERSION.\x1b[0m');
  process.exit(1);
}

console.log('\x1b[32m✔ All translation keys and JSX text externalization validated successfully!\x1b[0m');
process.exit(0);
