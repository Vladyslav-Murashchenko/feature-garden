import { spawnSync } from "node:child_process";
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

function diagnostics(paths) {
  const result = spawnSync("node_modules/.bin/eslint", ["--no-cache", "--format", "json", ...paths], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error || ![0, 1].includes(result.status)) {
    throw new Error(`ESLint failed for ${paths.join(", ")}: ${result.stderr || result.error || `exit ${result.status}`}`);
  }

  let results;
  try {
    results = JSON.parse(result.stdout);
  } catch {
    throw new Error(`ESLint did not return JSON for ${paths.join(", ")}: ${result.stderr || result.stdout}`);
  }
  if (!Array.isArray(results) || results.some((entry) => !entry || !Array.isArray(entry.messages))) {
    throw new Error(`ESLint returned invalid diagnostics for ${paths.join(", ")}`);
  }
  return results.flatMap(({ filePath, messages }) =>
    messages.filter(({ severity }) => severity === 2).map((message) => ({ ...message, filePath })),
  );
}

function formatDiagnostics(messages) {
  return messages.map(({ filePath, line, ruleId, message }) =>
    `${filePath}${line ? `:${line}` : ""}: ${ruleId ?? "error"}: ${message}`,
  ).join(" | ") || "no errors";
}

function checkAllowed(label, paths) {
  console.log(`Test ${++testNumber}: ${label}`);
  const messages = diagnostics(paths);
  if (messages.length === 0) {
    console.log(`PASS ${label}`);
    passed++;
  } else {
    console.log(`FAIL ${label}`);
    console.log(`  Expected: no errors`);
    console.log(`  Actual: ${formatDiagnostics(messages)}`);
    failures.push(label);
  }
}

function checkForbidden(label, paths, allowedFiles, forbiddenFiles) {
  console.log(`Test ${++testNumber}: ${label}`);
  for (const [path, content] of allowedFiles) writeFile(path, content);
  const allowedMessages = diagnostics(paths);
  for (const [path, content] of forbiddenFiles) writeFile(path, content);
  const forbiddenMessages = diagnostics(paths);
  if (allowedMessages.length === 0 && forbiddenMessages.length > 0) {
    console.log(`PASS ${label}`);
    passed++;
  } else {
    console.log(`FAIL ${label}`);
    console.log(`  Expected: allowed control has no errors; forbidden case has errors`);
    console.log(`  Allowed control: ${formatDiagnostics(allowedMessages)}`);
    console.log(`  Forbidden case: ${formatDiagnostics(forbiddenMessages)}`);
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
  writeFile(LIB_B_FILE, 'export const libB = "libB";\n');
  writeFile(LIB_PRIVATE_FILE, 'export const privateLib = "private";\n');
  resetFeature();
  writeFile(join(FEATURE_DIR, "index.ts"), 'export { feature } from "./feature";\n');
  writeFile(NESTED_FILE, 'export const child = "child";\n');
  writeFile(join(NESTED_DIR, "index.ts"), 'export { child } from "./child";\n');
  writeFile(join(SIBLING_DIR, "index.ts"), 'export const sibling = "sibling";\n');
  writeFile(APP_FILE, 'export const app = "app";\n');

  writeFile(FEATURE_FILE, `import { lib } from "@/libs/${libName}/${probe}";\nexport const feature = lib;\n`);
  checkAllowed("feature -> library", [FEATURE_FILE]);
  resetFeature();

  checkForbidden("library -> feature", [LIB_FILE],
    [[LIB_FILE, `import { libB } from "./${probe}B";\nexport const lib = libB;\n`]],
    [[LIB_FILE, `import { feature } from "@/features/${probe}";\nexport const lib = feature;\n`]],
  );
  resetLib();

  writeFile(FEATURE_FILE, 'import { child } from "./child";\nexport const feature = child;\n');
  checkAllowed("parent -> child public API", [FEATURE_FILE]);
  resetFeature();

  checkForbidden("parent -> child private module", [FEATURE_FILE],
    [[FEATURE_FILE, 'import { child } from "./child";\nexport const feature = child;\n']],
    [[FEATURE_FILE, 'import { child } from "./child/child";\nexport const feature = child;\n']],
  );
  resetFeature();

  checkForbidden("feature -> independent root feature", [FEATURE_FILE],
    [[FEATURE_FILE, 'import { child } from "./child";\nexport const feature = child;\n']],
    [[FEATURE_FILE, `import { sibling } from "@/features/${probe}Sibling";\nexport const feature = sibling;\n`]],
  );
  resetFeature();

  writeFile(APP_FILE, `import { feature } from "@/features/${probe}";\nimport { lib } from "@/libs/${libName}/${probe}";\nexport const app = [feature, lib];\n`);
  checkAllowed("app -> root feature and library", [APP_FILE]);

  checkForbidden("app -> feature private module", [APP_FILE],
    [[APP_FILE, `import { feature } from "@/features/${probe}";\nexport const app = feature;\n`]],
    [[APP_FILE, `import { feature } from "@/features/${probe}/feature";\nexport const app = feature;\n`]],
  );

  checkForbidden("app -> nested feature public API", [APP_FILE],
    [[APP_FILE, `import { feature } from "@/features/${probe}";\nexport const app = feature;\n`]],
    [[APP_FILE, `import { child } from "@/features/${probe}/child";\nexport const app = child;\n`]],
  );
  writeFile(APP_FILE, 'export const app = "app";\n');

  checkForbidden("feature -> app", [FEATURE_FILE],
    [[FEATURE_FILE, `import { lib } from "@/libs/${libName}/${probe}";\nexport const feature = lib;\n`]],
    [[FEATURE_FILE, `import { app } from "${appAlias}";\nexport const feature = app;\n`]],
  );
  resetFeature();

  checkForbidden("library -> app", [LIB_FILE],
    [[LIB_FILE, `import { libB } from "./${probe}B";\nexport const lib = libB;\n`]],
    [[LIB_FILE, `import { app } from "${appAlias}";\nexport const lib = app;\n`]],
  );
  resetLib();

  checkForbidden("child -> parent", [NESTED_FILE],
    [[NESTED_FILE, `import { lib } from "@/libs/${libName}/${probe}";\nexport const child = lib;\n`]],
    [[NESTED_FILE, 'import { feature } from "..";\nexport const child = feature;\n']],
  );
  writeFile(NESTED_FILE, 'export const child = "child";\n');

  checkForbidden("feature -> private library module", [FEATURE_FILE],
    [[FEATURE_FILE, `import { lib } from "@/libs/${libName}/${probe}";\nexport const feature = lib;\n`]],
    [[FEATURE_FILE, `import { privateLib } from "@/libs/${libName}/_${probe}Private";\nexport const feature = privateLib;\n`]],
  );
  resetFeature();

  writeFile(join(UNKNOWN_LIB_DIR, "module.ts"), 'export const unknown = "unknown";\n');
  checkForbidden("feature -> undeclared library", [FEATURE_FILE],
    [[FEATURE_FILE, `import { lib } from "@/libs/${libName}/${probe}";\nexport const feature = lib;\n`]],
    [[FEATURE_FILE, `import { unknown } from "@/libs/${probe}Unknown/module";\nexport const feature = unknown;\n`]],
  );
  resetFeature();

  for (const [label, firstImport, secondImport] of [
    ["relative", `./${probe}B`, `./${probe}`],
    ["absolute", `@/libs/${libName}/${probe}B`, `@/libs/${libName}/${probe}`],
    ["mixed", `./${probe}B`, `@/libs/${libName}/${probe}`],
  ]) {
    checkForbidden(`cycle via ${label} imports`, [LIB_FILE, LIB_B_FILE],
      [
        [LIB_FILE, `import { libB } from "${firstImport}";\nexport const lib = libB;\n`],
        [LIB_B_FILE, 'export const libB = "libB";\n'],
      ],
      [[LIB_B_FILE, `import { lib } from "${secondImport}";\nexport const libB = lib;\n`]],
    );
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
