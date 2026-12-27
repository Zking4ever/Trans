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

// Windows allows 260 characters in a path. CMake shortens names beyond this number, and
// SHORT_FOLDER keeps its files out of the long paths inside node_modules.
const PATH_MAX = { type: "property", key: "expo.android.cmakeObjectPathMax", value: "250" };

// Compresses the native code and leaves out unused images and texts, for a smaller APK.
const SMALLER = [
  { type: "property", key: "expo.useLegacyPackaging", value: "true" },
  { type: "property", key: "android.enableMinifyInReleaseBuilds", value: "true" },
  { type: "property", key: "android.enableShrinkResourcesInReleaseBuilds", value: "true" },
];

const SHORT_FOLDER = `
if (System.getProperty("os.name").startsWith("Windows")) {
  subprojects { module ->
    ["com.android.application", "com.android.library"].each { type ->
      module.plugins.withId(type) {
        module.android.externalNativeBuild.cmake.buildStagingDirectory =
          new File(gradle.gradleUserHomeDir, "redeemed/\${module.name}")
      }
    }
  }
}

`;

const withVersions = (config) =>
  withProjectBuildGradle(config, (gradle) => {
    const plugin = 'apply plugin: "expo-root-project"';
    const versions = `ext.ndkVersion = "${NDK}"\next.buildToolsVersion = "${BUILD_TOOLS}"\n`;
    if (!gradle.modResults.contents.includes(versions)) {
      gradle.modResults.contents = gradle.modResults.contents.replace(
        plugin,
        () => versions + SHORT_FOLDER + plugin
      );
    }
    return gradle;
  });

const withBuildSettings = (config) =>
  withGradleProperties(config, (gradle) => {
    const settings = [PATH_MAX, ...SMALLER];
    const keys = settings.map(({ key }) => key);
    gradle.modResults = gradle.modResults.filter((item) => !keys.includes(item.key));
    gradle.modResults.push(...settings);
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

/** Pins the Android build tools, so every build uses the same versions, and keeps the APK small. */
module.exports = (config) => withGradleVersion(withBuildSettings(withVersions(config)));
