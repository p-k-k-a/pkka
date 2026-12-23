import { spawnSync } from "node:child_process";
import { cpSync } from "node:fs";
import { resolve } from "node:path";
import { BACKEND_URL, KEYCLOAK_URL, REALM } from "../env.ts";

// A release build, which runs without Metro and bakes the addresses in. Set here, they win over
// the app's own .env. The device reaches them through `pnpm mobile:device`.
const signInUrl = `${BACKEND_URL}/oauth2/authorization/keycloak-mobile`;
const env = {
  ...process.env,
  EXPO_PUBLIC_API_URL: BACKEND_URL,
  EXPO_PUBLIC_KEYCLOAK_URL: signInUrl,
  EXPO_PUBLIC_DISCORD_URL: `${signInUrl}?idp=discord`,
  EXPO_PUBLIC_KEYCLOAK_ACCOUNT_URL: `${KEYCLOAK_URL}/realms/${REALM}/account`,
};
const app = resolve(import.meta.dirname, "../../mobile");

function run(command: string, args: string[], cwd: string) {
  const { status } = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}

run("pnpm", ["exec", "expo", "prebuild", "--platform", "android", "--no-install"], app);
// The addresses are plain HTTP, which only the debug manifest allows.
const sources = resolve(app, "android/app/src");
cpSync(`${sources}/debug/AndroidManifest.xml`, `${sources}/release/AndroidManifest.xml`);

// An emulator has the architecture of its host. Gradle does not see the addresses change, so it is
// told to bundle the JavaScript again.
const abi = process.arch === "arm64" ? "arm64-v8a" : "x86_64";
run(
  "./gradlew",
  [
    "app:createBundleReleaseJsAndAssets",
    "--rerun",
    "app:assembleRelease",
    `-PreactNativeArchitectures=${abi}`,
    // Lint says nothing about a test build, and with the default memory it hangs a clean one.
    "--exclude-task=lintVitalRelease",
    "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g",
  ],
  resolve(app, "android"),
);
