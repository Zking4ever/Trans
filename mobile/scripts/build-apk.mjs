// Builds Redeemed.apk, which can be copied to any Android phone and installed.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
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
// Phones use the two arm types. Emulators also need x86, which makes the file much bigger.
const forEmulator = process.argv.includes("--emulator");
const types = `arm64-v8a,armeabi-v7a${forEmulator ? ",x86" : ""}`;
run(
  `${windows ? ".\\gradlew.bat" : "./gradlew"} app:assembleRelease ` +
    `-PreactNativeArchitectures=${types} --max-workers=3 --console=plain`,
  android
);

const apk = path.join(root, forEmulator ? "Redeemed-emulator.apk" : "Redeemed.apk");
copyFileSync(path.join(android, "app/build/outputs/apk/release/app-release.apk"), apk);
const megabytes = Math.round(statSync(apk).size / 1024 / 1024);
console.log(`\nDone: ${apk} (${megabytes} MB)`);

// The website offers this file on its landing page, with its version and size.
const website = path.join(path.dirname(root), "frontend");
if (!forEmulator && existsSync(website)) {
  const { version } = JSON.parse(readFileSync(path.join(root, "app.json"), "utf8")).expo;
  mkdirSync(path.join(website, "public/download"), { recursive: true });
  copyFileSync(apk, path.join(website, "public/download/Redeemed.apk"));
  writeFileSync(
    path.join(website, "lib/appRelease.json"),
    `${JSON.stringify({ version, megabytes }, null, 2)}\n`
  );
  console.log("The website's download is updated too. Deploy the website to publish it.");
}
