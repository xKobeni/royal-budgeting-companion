const { withAndroidManifest, withDangerousMod } = require("@expo/config-plugins");
const fs = require("node:fs/promises");
const path = require("node:path");
const domains = [
  "root",
  "file",
  "database",
  "sharedpref",
  "external",
  "device_root",
  "device_file",
  "device_database",
  "device_sharedpref",
];
const excludes = domains.map((domain) => `    <exclude domain="${domain}" path="." />`).join("\n");
const legacy = `<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n${excludes}\n</full-backup-content>\n`;
const modern = `<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n  <cloud-backup>\n${excludes}\n  </cloud-backup>\n  <device-transfer>\n${excludes}\n  </device-transfer>\n</data-extraction-rules>\n`;
module.exports = function withLocalDataOnly(config) {
  config = withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application[0].$;
    app["android:allowBackup"] = "false";
    app["android:fullBackupContent"] = "@xml/rbc_backup_rules";
    app["android:dataExtractionRules"] = "@xml/rbc_data_extraction_rules";
    return mod;
  });
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      const directory = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res/xml");
      await fs.mkdir(directory, { recursive: true });
      await fs.writeFile(path.join(directory, "rbc_backup_rules.xml"), legacy);
      await fs.writeFile(path.join(directory, "rbc_data_extraction_rules.xml"), modern);
      return mod;
    },
  ]);
};
