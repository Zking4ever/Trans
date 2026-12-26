const {
  withDangerousMod,
  withGradleProperties,
  withProjectBuildGradle,
} = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const NDK = "28.2.13676358";
const BUILD_TOOLS = "36.1.0";
const GRADLE = "gradle-9.5.0-all.zip";

// Windows allows 260 characters in a path. CMake shortens names beyond this number.
const PATH_MAX = { type: "property", key: "expo.android.cmakeObjectPathMax", value: "220" };

const withVersions = (config) =>
  withProjectBuildGradle(config, (gradle) => {
    const plugin = 'apply plugin: "expo-root-project"';
    const versions = `ext.ndkVersion = "${NDK}"\next.buildToolsVersion = "${BUILD_TOOLS}"\n`;
    if (!gradle.modResults.contents.includes(versions)) {
      gradle.modResults.contents = gradle.modResults.contents.replace(plugin, versions + plugin);
    }
    return gradle;
  });

const withShortPaths = (config) =>
  withGradleProperties(config, (gradle) => {
    gradle.modResults = gradle.modResults.filter((item) => item.key !== PATH_MAX.key);
    gradle.modResults.push(PATH_MAX);
    return gradle;
  });

const withGradleVersion = (config) =>
  withDangerousMod(config, [
    "android",
    (gradle) => {
      const file = path.join(
        gradle.modRequest.platformProjectRoot,
        "gradle/wrapper/gradle-wrapper.properties"
      );
      const settings = fs.readFileSync(file, "utf8");
      fs.writeFileSync(file, settings.replace(/gradle-[\w.]+-(bin|all)\.zip/, GRADLE));
      return gradle;
    },
  ]);

/** Pins the Android build tools, so every build uses the same versions. */
module.exports = (config) => withGradleVersion(withShortPaths(withVersions(config)));
