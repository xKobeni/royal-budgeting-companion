import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const plugin = require("../../../../plugins-with-local-data-only.cjs");

test("native configuration excludes app data from cloud backup and device transfers without changing identity", async () => {
  const root = mkdtempSync(join(tmpdir(), "rbc-native-config-"));
  try {
    const config = plugin({
      name: "RBC",
      slug: "royal-budgeting-companion",
      android: { package: "com.rbc.royalbudgetingcompanion" },
      extra: { eas: { projectId: "synthetic-project" } },
    });
    const result = await config.mods.android.manifest({
      ...config,
      modResults: { manifest: { application: [{ $: { "android:label": "RBC" } }] } },
      modRequest: {},
    });
    const app = result.modResults.manifest.application[0].$;
    assert.equal(app["android:allowBackup"], "false");
    assert.equal(app["android:fullBackupContent"], "@xml/rbc_backup_rules");
    assert.equal(app["android:dataExtractionRules"], "@xml/rbc_data_extraction_rules");
    assert.equal(result.android.package, "com.rbc.royalbudgetingcompanion");
    assert.equal(result.extra.eas.projectId, "synthetic-project");
    await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot: root } });
    const legacy = readFileSync(join(root, "app/src/main/res/xml/rbc_backup_rules.xml"), "utf8");
    const modern = readFileSync(
      join(root, "app/src/main/res/xml/rbc_data_extraction_rules.xml"),
      "utf8"
    );
    assert.match(legacy, /<full-backup-content>/);
    for (const section of ["cloud-backup", "device-transfer"]) {
      const rules = modern.split(`<${section}>`)[1].split(`</${section}>`)[0];
      for (const domain of [
        "root",
        "file",
        "database",
        "sharedpref",
        "external",
        "device_root",
        "device_file",
        "device_database",
        "device_sharedpref",
      ]) {
        assert.ok(rules.includes(`<exclude domain="${domain}" path="." />`));
        assert.ok(legacy.includes(`<exclude domain="${domain}" path="." />`));
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
