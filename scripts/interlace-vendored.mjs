// Every Interlace file Lanai vendors must be byte for byte what ofri-peretz/interlace `main` ships.
//
// Each vendored file is one banner line, `/* @interlace/ui <version> <path> */`, then the upstream file untouched.
// Lanai has no build step, so only CSS is vendored (spec 07, R1-R2). Lanai-specific styling lives in
// apps/florida-calculator/app.css and reads Interlace tokens only.
//
// Usage:
//   node scripts/interlace-vendored.mjs [--write] [<interlace clone>]
//
// Source of truth: `git show origin/main:<path>` in the clone (argument or INTERLACE_CLONE) when given,
// else raw.githubusercontent.com. Run `git fetch origin` in the clone first so origin/main is current.
// --write refreshes the vendored files from the source instead of checking them.
//
// A file Lanai needs that main does not have yet is listed in AHEAD with its pull request. The local copy is then
// compared with that pull request's head, and the entry fails the check once main has the file and the bytes
// differ, or notes that it can be deleted once they match.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VENDOR = join(ROOT, "vendor", "interlace");
const UPSTREAM = "packages/ui/styles/";
const REPO = "ofri-peretz/interlace";

// base.css and everything it imports, plus the page preflight (R1).
export const FILES = [
  "base.css",
  "brand/interlace.css",
  "brand/harbor.css",
  "semantics.css",
  "structure/type.css",
  "structure/layout.css",
  "structure/radius.css",
  "structure/layer.css",
  "structure/motion.css",
  "structure/scheme.css",
  "structure/focus.css",
  "structure/reading.css",
  "page/preflight.css",
  "page/plain.css",
];

// File -> { pr, ref }: taken from an open Interlace pull request before it merged. Delete the entry once main has it.
export const AHEAD = {
  "page/plain.css": {
    pr: "https://github.com/ofri-peretz/interlace/pull/342",
    ref: "feat/ui-plain-html-baseline",
  },
};

const args = process.argv.slice(2);
const write = args.includes("--write");
const clone =
  args.find((a) => !a.startsWith("--")) ?? process.env.INTERLACE_CLONE;

const banner = (version, path) => `/* @interlace/ui ${version} ${path} */\n`;

async function raw(ref, path) {
  if (clone) {
    return execFileSync("git", ["-C", clone, "show", `origin/${ref}:${path}`], {
      encoding: "utf8",
      maxBuffer: 1 << 26,
    });
  }
  const headers = process.env.GITHUB_TOKEN
    ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};
  const res = await fetch(
    `https://raw.githubusercontent.com/${REPO}/${ref}/${path}`,
    { headers, signal: AbortSignal.timeout(10000) },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path}@${ref}: HTTP ${res.status}`);
  return res.text();
}

async function fetchOrNull(ref, path) {
  try {
    return await raw(ref, path);
  } catch (e) {
    if (clone) return null; // git show fails when the path is absent
    throw e;
  }
}

export function splitBanner(text) {
  const nl = text.indexOf("\n");
  const first = nl < 0 ? text : text.slice(0, nl);
  const m = /^\/\* @interlace\/ui (\S+) (\S+) \*\/$/.exec(first);
  return m
    ? { version: m[1], path: m[2], body: text.slice(nl + 1) }
    : { version: null, path: null, body: text };
}

async function main() {
  const pkg = await raw("main", "packages/ui/package.json");
  const version = JSON.parse(pkg).version;
  const failures = [];
  const notes = [];

  for (const file of FILES) {
    const path = UPSTREAM + file;
    const local = join(VENDOR, file);
    const ahead = AHEAD[file];
    const main = await fetchOrNull("main", path);
    const source = main ?? (ahead ? await fetchOrNull(ahead.ref, path) : null);
    if (source === null) {
      failures.push(
        `${file}: not on Interlace main${ahead ? ` or ${ahead.ref}` : ""}`,
      );
      continue;
    }
    if (write) {
      mkdirSync(dirname(local), { recursive: true });
      writeFileSync(local, banner(version, path) + source);
      continue;
    }
    if (!existsSync(local)) {
      failures.push(`${file}: missing, run with --write`);
      continue;
    }
    const {
      path: bannerPath,
      version: bannerVersion,
      body,
    } = splitBanner(readFileSync(local, "utf8"));
    if (bannerPath !== path || bannerVersion !== version)
      failures.push(
        `${file}: banner must read @interlace/ui ${version} ${path}`,
      );
    if (body === main) {
      if (ahead)
        notes.push(
          `${file} now matches main (${ahead.pr}); delete it from AHEAD`,
        );
    } else if (ahead && main === null && body === source) {
      notes.push(`${file} is ahead of main (${ahead.pr})`);
    } else {
      failures.push(
        `${file}: differs from ${main === null ? ahead?.ref : "origin/main"}`,
      );
    }
  }

  console.log(
    `interlace-vendored: ${FILES.length} files, @interlace/ui ${version}${write ? " (written)" : ""}`,
  );
  for (const n of notes) console.log(`note: ${n}`);
  if (failures.length) {
    console.error(
      "\nThese files do not match Interlace main. Never edit them here; a change belongs in Interlace.\n" +
        "Refresh with `node scripts/interlace-vendored.mjs --write`.\n\n" +
        failures.map((f) => `  vendor/interlace/${f}`).join("\n"),
    );
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(2);
});
