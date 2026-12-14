import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

if (process.env.EXPO_PUBLIC_RBC_TECHNICAL_ROUTES === "1") {
  console.log("PWA worker omitted from the technical test export.");
  process.exit(0);
}

const dist = path.resolve("dist");
const indexPath = path.join(dist, "index.html");
const original = await readFile(indexPath, "utf8");
if (!original.includes("</head>") || !original.includes('<div id="root"></div>'))
  throw new Error("Unexpected Expo HTML shell. Refresh the PWA export integration.");

const head = `
    <meta name="rbc-pwa" content="production">
    <meta name="theme-color" content="#9D009D">
    <link rel="manifest" href="/manifest.json">
    <link rel="icon" href="/icons/rbc-192.png" type="image/png">
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
    <style>
      #rbc-first-load { position: fixed; inset: 0; display: grid; place-content: center; padding: 24px; text-align: center; font: 16px system-ui, sans-serif; color: white; background: #590b69; }
      #root:not(:empty) + #rbc-first-load { display: none; }
      #rbc-first-load a { justify-self: center; color: inherit; text-decoration: underline; padding: 12px; }
    </style>`;
const waiting = `<div id="rbc-first-load" role="status"><strong>Opening RBC</strong>
      <p>If RBC stays here, reconnect and retry.</p><a href="">Retry</a></div>`;
const index = original.replace("</head>", `${head}\n</head>`)
  .replace('<div id="root"></div>', `<div id="root"></div>\n    ${waiting}`);
await writeFile(indexPath, index);

async function tree(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? tree(file) : [file];
  }))).flat();
}

const exported = await tree(dist);
const paths = exported.map((file) => path.relative(dist, file).split(path.sep).join("/"))
  .filter((file) => file === "index.html" || file === "manifest.json" ||
    file.startsWith("_expo/static/") || file.startsWith("assets/") || file.startsWith("icons/"))
  .sort();
const files = await Promise.all(paths.map(async (file) => ({
  url: "/" + file.split("/").map(encodeURIComponent).join("/"),
  integrity: "sha256-" + createHash("sha256").update(await readFile(path.join(dist, file))).digest("base64"),
})));
const worker = await readFile(new URL("sw.js", import.meta.url), "utf8");
const version = createHash("sha256").update(JSON.stringify(files)).update(worker).digest("hex").slice(0, 20);
await writeFile(path.join(dist, "sw.js"), `const RELEASE = ${JSON.stringify(version)};\nconst FILES = ${JSON.stringify(files)};\n${worker}`);
console.log(`RBC offline release ${version} includes ${files.length} files.`);
