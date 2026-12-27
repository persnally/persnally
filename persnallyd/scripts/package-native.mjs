/**
 * Builds the self-contained downloads that web/public/install.sh installs:
 * the compiled app, its production dependencies and an official Node binary,
 * so a user needs neither Node nor npm.
 *
 *   node scripts/package-native.mjs            every platform
 *   node scripts/package-native.mjs linux-x64  just these
 *
 * Any machine can package every platform: better-sqlite3 ships one Node-API
 * build per platform in the same package, and nothing else is native. The Node
 * binaries are copied unmodified, so their own code signatures still hold.
 * Run `npm run build` first. Output: native/persnally-<platform>.tar.gz and SHA256SUMS.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const NODE = "v22.24.0";
const PLATFORMS = ["darwin-arm64", "darwin-x64", "linux-arm64", "linux-x64", "win32-arm64", "win32-x64"];

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "native");
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : PLATFORMS;
const unknown = wanted.filter((p) => !PLATFORMS.includes(p));
if (unknown.length) throw new Error(`unknown platform ${unknown.join(", ")} — one of ${PLATFORMS.join(", ")}`);

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

async function download(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

const dist = `https://nodejs.org/dist/${NODE}`;
const nodeSums = new Map((await download(`${dist}/SHASUMS256.txt`)).toString("utf-8").trim().split("\n")
  .map((l) => l.split(/\s+/)).map(([sum, name]) => [name, sum]));

async function nodeFile(name) {
  const buf = await download(`${dist}/${name}`);
  if (sha256(buf) !== nodeSums.get(name)) throw new Error(`${name} does not match nodejs.org's checksum`);
  return buf;
}

const work = mkdtempSync(join(tmpdir(), "persnally-native-"));
try {
  // One dependency tree for all platforms, from the lockfile.
  const app = join(work, "app");
  mkdirSync(app);
  for (const f of ["package.json", "package-lock.json"]) cpSync(join(root, f), join(app, f));
  execFileSync("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"],
    { cwd: app, stdio: "inherit", shell: process.platform === "win32" });
  rmSync(join(app, "node_modules", ".bin"), { recursive: true, force: true }); // symlinks; nothing here uses them
  for (const d of ["deps", "src"]) rmSync(join(app, "node_modules", "better-sqlite3", d), { recursive: true, force: true });
  cpSync(join(root, "build", "src"), join(app, "build", "src"), { recursive: true });
  for (const f of ["README.md", "LICENSE", "CHANGELOG.md"]) cpSync(join(root, "..", f), join(app, f));
  const nodeLicense = await download(`https://raw.githubusercontent.com/nodejs/node/${NODE}/LICENSE`);

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  const sums = [];
  for (const platform of wanted) {
    const stage = join(work, platform, "persnally");
    cpSync(app, stage, { recursive: true });
    const prebuilds = join(stage, "node_modules", "better-sqlite3", "prebuilds");
    for (const f of readdirSync(prebuilds)) if (f !== `${platform}.node`) rmSync(join(prebuilds, f));
    if (!readdirSync(prebuilds).length) throw new Error(`better-sqlite3 has no ${platform} build`);

    const runtime = join(stage, "runtime");
    mkdirSync(runtime);
    writeFileSync(join(runtime, "LICENSE"), nodeLicense);
    if (platform.startsWith("win32")) {
      writeFileSync(join(runtime, "node.exe"), await nodeFile(`${platform.replace("win32", "win")}/node.exe`));
    } else {
      const name = `node-${NODE}-${platform}`;
      const tgz = join(work, `${name}.tar.gz`);
      writeFileSync(tgz, await nodeFile(`${name}.tar.gz`));
      execFileSync("tar", ["-xzf", tgz, "-C", runtime, "--strip-components=2", `${name}/bin/node`]);
      chmodSync(join(runtime, "node"), 0o755);
    }

    const file = `persnally-${platform}.tar.gz`;
    // Relative paths and cwd: GNU tar reads "C:\…" as a remote host.
    execFileSync("tar", ["--no-xattrs", "-czf", file, "persnally"], { cwd: join(work, platform), env: { ...process.env, COPYFILE_DISABLE: "1" } });
    cpSync(join(work, platform, file), join(out, file));
    const buf = readFileSync(join(out, file));
    sums.push(`${sha256(buf)}  ${file}`);
    console.log(`${file}  ${(buf.length / 1e6).toFixed(1)} MB`);
    rmSync(join(work, platform), { recursive: true, force: true });
  }
  writeFileSync(join(out, "SHA256SUMS"), sums.join("\n") + "\n");
} finally {
  rmSync(work, { recursive: true, force: true });
}
