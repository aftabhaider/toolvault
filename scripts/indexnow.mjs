// Notify IndexNow search engines (Bing, Yandex, Seznam, Naver; Bing also
// feeds ChatGPT search and Copilot) that pages changed.
//
//   node scripts/indexnow.mjs                       # every URL in sitemap.xml
//   node scripts/indexnow.mjs /about /solar/        # only these paths
//   node scripts/indexnow.mjs --changed <git-ref>   # pages changed since <git-ref>,
//                                                   # after they are live (used by CI)
//
// Engines fetch the key file below to verify ownership, so it must already be
// served from the site root.

import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const HOST = "toolvault.aftabjordan1.workers.dev";
const KEY = "fe7d079fb00a97f7e051c835347fd49e";
const SITE = `https://${HOST}`;
const ROOT = new URL("../", import.meta.url);

const sitemapUrls = async () =>
  [...(await readFile(new URL("sitemap.xml", ROOT), "utf8")).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);

// Repo HTML file → public clean URL (html_handling: auto-trailing-slash).
export function fileToUrl(file) {
  if (!file.endsWith(".html")) return null;
  if (file === "index.html") return `${SITE}/`;
  if (file.endsWith("/index.html")) return `${SITE}/${file.slice(0, -"index.html".length)}`;
  return `${SITE}/${file.slice(0, -".html".length)}`;
}

// Pages whose HTML changed since `base` and that are listed in the sitemap.
async function changedSince(base) {
  const all = await sitemapUrls();
  if (!base || /^0+$/.test(base)) return { urls: all, files: [] };
  let files;
  try {
    files = execFileSync("git", ["diff", "--name-only", "--diff-filter=AMR", base, "HEAD"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      .split("\n").filter(Boolean);
  } catch {
    return { urls: all, files: ["index.html"] }; // unknown base (e.g. force-push): submit everything
  }
  const listed = new Set(all);
  const pairs = files.map(f => [f, fileToUrl(f)]).filter(([, u]) => u && listed.has(u));
  return { urls: pairs.map(([, u]) => u), files: pairs.map(([f]) => f) };
}

// Wait until the deployed copy of `file` matches the repo, so engines crawl
// the new version. Cloudflare serves static HTML byte for byte.
async function waitUntilLive(file, url, { timeoutMs = 15 * 60_000, everyMs = 20_000 } = {}) {
  const want = await readFile(new URL(file, ROOT), "utf8");
  const end = Date.now() + timeoutMs;
  for (;;) {
    try {
      const res = await fetch(url, { cache: "no-store", headers: { "Cache-Control": "no-cache" } });
      if (res.ok && (await res.text()) === want) return;
    } catch { /* retry */ }
    if (Date.now() > end) throw new Error(`Timed out waiting for ${url} to go live`);
    await new Promise(r => setTimeout(r, everyMs));
  }
}

async function submit(urlList) {
  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
  });
  console.log(`IndexNow: ${response.status} ${response.statusText} for ${urlList.length} URL(s)`);
  if (![200, 202].includes(response.status)) {
    console.log(await response.text());
    process.exitCode = 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  let urlList;
  if (args[0] === "--changed") {
    const { urls, files } = await changedSince(args[1]);
    if (!urls.length) { console.log("IndexNow: no listed pages changed; nothing to submit."); process.exit(0); }
    if (files.length) {
      const url = fileToUrl(files[0]);
      console.log(`Waiting for ${url} to go live…`);
      await waitUntilLive(files[0], url);
    }
    urlList = urls;
  } else {
    urlList = args.length ? args.map(p => new URL(p, SITE).href) : await sitemapUrls();
  }
  urlList.forEach(u => console.log("  " + u));
  // IndexNow accepts up to 10,000 URLs per request.
  for (let i = 0; i < urlList.length; i += 10000) await submit(urlList.slice(i, i + 10000));
}
