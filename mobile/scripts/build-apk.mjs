// Builds Redeemed.apk, which can be copied to any Android phone and installed.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const android = path.join(root, "android");
const windows = process.platform === "win32";

const fail = (message) => {
  console.error(`\n${message}`);
  process.exit(1);
};

const run = (command, cwd) => {
  const { status } = spawnSync(command, { cwd, stdio: "inherit", shell: true });
  if (status !== 0) fail("The build stopped. The reason is in the messages above.");
};

const envFile = path.join(root, ".env");
const settings = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
const server =
  process.env.EXPO_PUBLIC_SERVER_URL ?? /^EXPO_PUBLIC_SERVER_URL=(\S+)/m.exec(settings)?.[1];
if (!server?.startsWith("https://")) {
  fail("Set EXPO_PUBLIC_SERVER_URL in mobile/.env to your website's https:// address first.");
}

process.env.NODE_ENV = "production";
process.env.ANDROID_HOME ??= windows
  ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk")
  : path.join(homedir(), process.platform === "darwin" ? "Library/Android/sdk" : "Android/Sdk");
if (!existsSync(process.env.ANDROID_HOME)) fail("Install Android Studio first.");

console.log(`Building the app for ${server}`);
run("npx expo prebuild --platform android --no-install", root);
// Phones use the two arm types. x86 is for emulators.
run(
  `${windows ? ".\\gradlew.bat" : "./gradlew"} app:assembleRelease ` +
    "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86 --max-workers=3 --console=plain",
  android
);

const apk = path.join(root, "Redeemed.apk");
copyFileSync(path.join(android, "app/build/outputs/apk/release/app-release.apk"), apk);
console.log(`\nDone: ${apk} (${Math.round(statSync(apk).size / 1024 / 1024)} MB)`);
