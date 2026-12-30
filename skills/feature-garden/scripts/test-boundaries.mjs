import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

function findProjectRoot(startDir) {
  let dir = startDir;
  while (dir !== dirname(dir)) {
    if (existsSync(join(dir, "package.json"))) return dir;
    dir = dirname(dir);
  }
  throw new Error("Could not find project root (no package.json found)");
}

const ROOT = findProjectRoot(dirname(fileURLToPath(import.meta.url)));
process.chdir(ROOT);

const SRC = process.argv[2] ?? "src";
const APP_DIR = process.argv[3] ?? join(SRC, "pages");
const LIBS_DIR = join(SRC, "libs");
const FEATURES_DIR = join(SRC, "features");
const libName = readdirSync(LIBS_DIR).find((entry) => {
  const full = join(LIBS_DIR, entry);
  return existsSync(full) && !entry.startsWith(".") && statSync(full).isDirectory();
});
if (!libName) throw new Error(`No library found in ${LIBS_DIR}`);

const probe = `fgBoundary${randomUUID().replaceAll("-", "")}`;
const LIB_DIR = join(LIBS_DIR, libName);
const LIB_FILE = join(LIB_DIR, `${probe}.ts`);
const LIB_B_FILE = join(LIB_DIR, `${probe}B.ts`);
const LIB_PRIVATE_FILE = join(LIB_DIR, `_${probe}Private.ts`);
const FEATURE_DIR = join(FEATURES_DIR, probe);
const FEATURE_FILE = join(FEATURE_DIR, "feature.ts");
const NESTED_DIR = join(FEATURE_DIR, "child");
const NESTED_FILE = join(NESTED_DIR, "child.ts");
const SIBLING_DIR = join(FEATURES_DIR, `${probe}Sibling`);
const APP_FILE = join(APP_DIR, `${probe}.ts`);
const UNKNOWN_LIB_DIR = join(LIBS_DIR, `${probe}Unknown`);
const appAlias = `@/${relative(SRC, APP_FILE).replaceAll("\\", "/").replace(/\.ts$/, "")}`;

let passed = 0;
let testNumber = 0;
const failures = [];
const featuresDirExisted = existsSync(FEATURES_DIR);
const appDirExisted = existsSync(APP_DIR);

function writeFile(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function removeFile(path) {
  if (existsSync(path)) rmSync(path);
}

function removeDir(path) {
  if (existsSync(path)) rmSync(path, { recursive: true });
}

function removeEmptyNewDir(path, existed) {
  if (!existed && existsSync(path) && readdirSync(path).length === 0) rmdirSync(path);
}

function diagnostics(path) {
  let output;
  try {
    output = execFileSync("node_modules/.bin/eslint", ["--no-cache", "--format", "json", path], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    output = error.stdout?.toString();
    if (!output) throw new Error(`ESLint did not return JSON for ${path}: ${error.stderr?.toString() ?? error}`);
  }
  const results = JSON.parse(output);
  return results.flatMap((result) => result.messages);
}

function check(label, path, expectedRule) {
  console.log(`Test ${++testNumber}: ${label}`);
  const messages = diagnostics(path).filter(({ severity }) => severity === 2);
  const matched = expectedRule
    ? messages.some(({ ruleId }) =>
        expectedRule.endsWith("/") ? ruleId?.startsWith(expectedRule) : ruleId === expectedRule,
      )
    : messages.length === 0;
  if (matched) {
    console.log(`PASS ${label}`);
    passed++;
  } else {
    console.log(`FAIL ${label}`);
    console.log(`  Expected: ${expectedRule ?? "no diagnostics"}`);
    console.log(`  Actual: ${messages.map(({ ruleId, message }) => `${ruleId}: ${message}`).join(" | ") || "no diagnostics"}`);
    failures.push(label);
  }
}

function resetFeature() {
  writeFile(FEATURE_FILE, 'export const feature = "feature";\n');
}

function resetLib() {
  writeFile(LIB_FILE, 'export const lib = "lib";\n');
}

try {
  resetLib();
  writeFile(LIB_PRIVATE_FILE, 'export const privateLib = "private";\n');
  resetFeature();
  writeFile(join(FEATURE_DIR, "index.ts"), 'export { feature } from "./feature";\n');
  writeFile(NESTED_FILE, 'export const child = "child";\n');
  writeFile(join(NESTED_DIR, "index.ts"), 'export { child } from "./child";\n');
  writeFile(join(SIBLING_DIR, "index.ts"), 'export const sibling = "sibling";\n');
  writeFile(APP_FILE, 'export const app = "app";\n');

  writeFile(FEATURE_FILE, `import { lib } from "@/libs/${libName}/${probe}";\nexport const feature = lib;\n`);
  check("feature -> library", FEATURE_FILE);
  resetFeature();

  writeFile(LIB_FILE, `import { feature } from "@/features/${probe}";\nexport const lib = feature;\n`);
  check("library -> feature", LIB_FILE, "boundaries/dependencies");
  resetLib();

  writeFile(FEATURE_FILE, 'import { child } from "./child";\nexport const feature = child;\n');
  check("parent -> child public API", FEATURE_FILE);
  resetFeature();

  writeFile(FEATURE_FILE, 'import { child } from "./child/child";\nexport const feature = child;\n');
  check("parent -> child private module", FEATURE_FILE, "no-restricted-imports");
  resetFeature();

  writeFile(FEATURE_FILE, `import { sibling } from "@/features/${probe}Sibling";\nexport const feature = sibling;\n`);
  check("feature -> independent root feature", FEATURE_FILE, "no-restricted-imports");
  resetFeature();

  writeFile(APP_FILE, `import { feature } from "@/features/${probe}";\nimport { lib } from "@/libs/${libName}/${probe}";\nexport const app = [feature, lib];\n`);
  check("app -> root feature and library", APP_FILE);

  writeFile(APP_FILE, `import { feature } from "@/features/${probe}/feature";\nexport const app = feature;\n`);
  check("app -> feature private module", APP_FILE, "boundaries/dependencies");

  writeFile(APP_FILE, `import { child } from "@/features/${probe}/child";\nexport const app = child;\n`);
  check("app -> nested feature public API", APP_FILE, "boundaries/dependencies");
  writeFile(APP_FILE, 'export const app = "app";\n');

  writeFile(FEATURE_FILE, `import { app } from "${appAlias}";\nexport const feature = app;\n`);
  check("feature -> app", FEATURE_FILE, "boundaries/dependencies");
  resetFeature();

  writeFile(LIB_FILE, `import { app } from "${appAlias}";\nexport const lib = app;\n`);
  check("library -> app", LIB_FILE, "boundaries/dependencies");
  resetLib();

  writeFile(NESTED_FILE, 'import { feature } from "..";\nexport const child = feature;\n');
  check("child -> parent", NESTED_FILE, "no-restricted-imports");
  writeFile(NESTED_FILE, 'export const child = "child";\n');

  writeFile(FEATURE_FILE, `import { privateLib } from "@/libs/${libName}/_${probe}Private";\nexport const feature = privateLib;\n`);
  check("feature -> private library module", FEATURE_FILE, "boundaries/dependencies");
  resetFeature();

  writeFile(join(UNKNOWN_LIB_DIR, "module.ts"), 'export const unknown = "unknown";\n');
  writeFile(FEATURE_FILE, `import { unknown } from "@/libs/${probe}Unknown/module";\nexport const feature = unknown;\n`);
  check("feature -> undeclared library", FEATURE_FILE, "boundaries/");
  resetFeature();

  for (const [label, firstImport, secondImport] of [
    ["relative", `./${probe}B`, `./${probe}`],
    ["absolute", `@/libs/${libName}/${probe}B`, `@/libs/${libName}/${probe}`],
    ["mixed", `./${probe}B`, `@/libs/${libName}/${probe}`],
  ]) {
    writeFile(LIB_FILE, `import { libB } from "${firstImport}";\nexport const lib = libB;\n`);
    writeFile(LIB_B_FILE, `import { lib } from "${secondImport}";\nexport const libB = lib;\n`);
    check(`cycle via ${label} imports`, LIB_FILE, "import-x/no-cycle");
  }
} finally {
  removeDir(FEATURE_DIR);
  removeDir(SIBLING_DIR);
  removeDir(UNKNOWN_LIB_DIR);
  removeFile(LIB_FILE);
  removeFile(LIB_B_FILE);
  removeFile(LIB_PRIVATE_FILE);
  removeFile(APP_FILE);
  removeEmptyNewDir(APP_DIR, appDirExisted);
  removeEmptyNewDir(FEATURES_DIR, featuresDirExisted);
}

console.log(`\n=== Results: ${passed} passed, ${failures.length} failed ===`);
if (failures.length > 0) process.exitCode = 1;
