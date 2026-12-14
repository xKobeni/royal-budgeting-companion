import base from "./playwright.config.mjs";
const url = "http://127.0.0.1:4174";
export default {
  ...base,
  use: { ...base.use, baseURL: url },
  webServer: {
    command: 'node --input-type=module -e "const preview = new URL(\'./scripts/preview.mjs\', import.meta.url); process.chdir(process.env.RBC_TECH_07G); await import(preview)"',
    url,
    env: { PORT: "4174" },
  },
};
