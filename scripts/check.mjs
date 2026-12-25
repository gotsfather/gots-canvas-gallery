#!/usr/bin/env node
/**
 * The store's one gate, and the writer of its index.
 *
 *   node scripts/check.mjs                 check every canvas
 *   node scripts/check.mjs --base <ref>    also require a version bump where a package moved since <ref>
 *   node scripts/check.mjs --write         check, then write index.json pinned to HEAD
 *
 * A host installs only what the index pins, at the commit it names, by its SHA-256 (ADR 0180 in
 * hermesgots), and it re-checks the page with its own scan at install. This gate is what keeps the
 * index honest about the rest: the shape of a package, no data, no tools, and a version that moves
 * whenever the bytes do. A canvas's screenshots are pinned the same way, each by its own SHA-256.
 */
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const ROOT = new URL("..", import.meta.url).pathname
const CANVASES = join(ROOT, "canvases")
const PACKAGE = "package.gots-canvas.json"
const MAX_BYTES = 9 * 1024 * 1024
const IMAGE_CHARS = 96 * 1024
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const VERSION = /^\d+\.\d+\.\d+$/
// In the order the Marketplace shelves them.
const CATEGORIES = ["Journal", "Health", "Food", "Travel", "Reading", "Learning", "Play", "Work", "Money", "Tools"]
// Screenshots: canvases/<slug>/screens/<n>-light.webp, with an optional <n>-dark.webp beside it.
const SCREEN = /^([1-9])-(light|dark)\.webp$/
const MOST_SCREENS = 4
const SCREEN_BYTES = 300 * 1024

const args = process.argv.slice(2)
const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : null
const write = args.includes("--write")

const problems = []
const fail = (slug, words) => problems.push(`${slug}: ${words}`)

const git = (...rest) => execFileSync("git", rest, { cwd: ROOT, encoding: "utf8" }).trim()

/** The file at ``ref``, or null where it didn't exist there. */
function atBase(path) {
  try {
    return git("show", `${base}:${path}`)
  } catch {
    return null
  }
}

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number))
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}

function checkPage(slug, html) {
  if (typeof html !== "string" || !html.trim()) return fail(slug, "the package holds no page")
  if (!/^\s*<!doctype html>/i.test(html)) fail(slug, "the page doesn't start with <!doctype html>")
  if (!/<html[^>]*\slang=/i.test(html)) fail(slug, "the page's <html> names no lang")
  if (!/<title>[^<]+<\/title>/i.test(html)) fail(slug, "the page has no title")
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) fail(slug, "the page has no viewport meta")
  if (/<script[^>]+\ssrc=/i.test(html)) fail(slug, "the page loads a script from elsewhere")
  if (/<(iframe|object|embed|base)\b/i.test(html)) fail(slug, "the page embeds something from elsewhere")
  if (/\b(src|href)=["']https?:/i.test(html)) fail(slug, "the page loads a resource from the web")
}

/** A WebP by its own bytes, and its width and height from its first chunk. */
function webpSize(body) {
  if (body.length < 30 || body.toString("latin1", 0, 4) !== "RIFF" || body.toString("latin1", 8, 12) !== "WEBP") return null
  const chunk = body.toString("latin1", 12, 16)
  if (chunk === "VP8X") return [1 + body.readUIntLE(24, 3), 1 + body.readUIntLE(27, 3)]
  if (chunk === "VP8 ") return [body.readUInt16LE(26) & 0x3fff, body.readUInt16LE(28) & 0x3fff]
  if (chunk === "VP8L") {
    const bits = body.readUInt32LE(21)
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)]
  }
  return null
}

/** A canvas's screenshots in order, each light one with its dark one where there is one. */
function checkScreens(slug, dir) {
  const folder = join(dir, "screens")
  if (!existsSync(folder)) return []
  const found = {}
  for (const name of readdirSync(folder).sort()) {
    const match = SCREEN.exec(name)
    if (!match) {
      fail(slug, `screens/${name} isn't named <n>-light.webp or <n>-dark.webp`)
      continue
    }
    const body = readFileSync(join(folder, name))
    const size = webpSize(body)
    if (!size) fail(slug, `screens/${name} isn't a WebP`)
    else if (size[0] >= size[1]) fail(slug, `screens/${name} is a phone's screen, taller than it is wide`)
    if (body.length > SCREEN_BYTES) fail(slug, `screens/${name} is over ${SCREEN_BYTES / 1024} KB`)
    ;(found[match[1]] ||= {})[match[2]] = {
      path: `canvases/${slug}/screens/${name}`,
      sha256: createHash("sha256").update(body).digest("hex"),
      size: body.length,
    }
  }
  const numbers = Object.keys(found).sort()
  if (numbers.length > MOST_SCREENS) fail(slug, `a canvas has at most ${MOST_SCREENS} screenshots`)
  numbers.forEach((n, i) => {
    if (Number(n) !== i + 1) fail(slug, `screenshots are numbered from 1 with no gap, and ${n} isn't ${i + 1}`)
    if (!found[n].light) fail(slug, `screenshot ${n} has no light one`)
  })
  return numbers.map((n) => found[n])
}

const entries = []
for (const slug of existsSync(CANVASES) ? readdirSync(CANVASES).sort() : []) {
  const dir = join(CANVASES, slug)
  if (!SLUG.test(slug)) {
    fail(slug, "a canvas's folder is a kebab-case slug")
    continue
  }
  const packagePath = join(dir, PACKAGE)
  const storePath = join(dir, "store.json")
  if (!existsSync(packagePath)) {
    fail(slug, `no ${PACKAGE}`)
    continue
  }
  if (!existsSync(storePath)) {
    fail(slug, "no store.json")
    continue
  }
  const raw = readFileSync(packagePath)
  if (raw.length > MAX_BYTES) fail(slug, `the package is over ${MAX_BYTES / 1024 / 1024} MB`)
  let pkg, store
  try {
    pkg = JSON.parse(raw.toString("utf8"))
  } catch {
    fail(slug, "the package isn't JSON")
    continue
  }
  try {
    store = JSON.parse(readFileSync(storePath, "utf8"))
  } catch {
    fail(slug, "store.json isn't JSON")
    continue
  }
  if (pkg.kind !== "gots-canvas" || pkg.format !== 1) fail(slug, "the package isn't a format 1 Gots canvas")
  const title = pkg.canvas?.title
  if (typeof title !== "string" || !title.trim()) fail(slug, "the package's canvas has no title")
  checkPage(slug, pkg.page?.html)
  if (Array.isArray(pkg.page?.tools) && pkg.page.tools.length) fail(slug, "a store canvas declares no tools")
  if (Array.isArray(pkg.data) && pkg.data.length) fail(slug, "a store canvas carries no data")
  const image = pkg.canvas?.image
  if (image && (typeof image !== "string" || !image.startsWith("data:image/") || image.length > IMAGE_CHARS))
    fail(slug, "the canvas's image is an inline picture of at most 96 KB")

  if (typeof store.version !== "string" || !VERSION.test(store.version))
    fail(slug, "store.json's version is major.minor.patch")
  if (typeof store.summary !== "string" || !store.summary.trim() || store.summary.length > 400)
    fail(slug, "store.json's summary is one to 400 characters")
  if (!CATEGORIES.includes(store.category))
    fail(slug, `store.json's category is one of ${CATEGORIES.join(", ")}`)
  const screens = checkScreens(slug, dir)

  if (base) {
    const before = atBase(`canvases/${slug}/${PACKAGE}`)
    if (before !== null && before !== raw.toString("utf8").trim()) {
      const was = JSON.parse(atBase(`canvases/${slug}/store.json`) ?? "{}").version
      if (was && !newer(store.version, was))
        fail(slug, `the package changed, so store.json's version must move past ${was}`)
    }
  }

  entries.push({
    slug,
    path: `canvases/${slug}/${PACKAGE}`,
    sha256: createHash("sha256").update(raw).digest("hex"),
    size: raw.length,
    version: store.version,
    title: typeof title === "string" ? title.trim() : slug,
    summary: store.summary,
    category: store.category,
    ...(typeof pkg.canvas?.mark === "string" ? { mark: pkg.canvas.mark } : {}),
    ...(typeof image === "string" ? { image } : {}),
    ...(screens.length ? { screens } : {}),
    requires: { plugin: pkg.requires?.plugin ?? "0.129.0" },
  })
}

if (problems.length) {
  console.error(problems.map((one) => `✗ ${one}`).join("\n"))
  process.exit(1)
}
console.log(`✓ ${entries.length} canvas${entries.length === 1 ? "" : "es"}`)

if (write) {
  const index = { format: 1, commit: git("rev-parse", "HEAD"), categories: CATEGORIES, canvases: entries }
  writeFileSync(join(ROOT, "index.json"), `${JSON.stringify(index, null, 2)}\n`)
  console.log(`✓ index.json pinned to ${index.commit}`)
}
