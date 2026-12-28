import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { expect } from "@playwright/test";

// The app registers for pushes in the background, and neither the screen nor the API tells when it
// is done, so this asks the database.
const query = `select count(*) from device_tokens join users on users.id = user_id
  where keycloak_id = '${process.env.USER_ID}'`;
const psql = ["compose", "exec", "-T", "postgres", "psql", "-U", "pkka", "-tAc", query];
const cwd = resolve(import.meta.dirname, "../..");

await expect(() => {
  expect(execFileSync("docker", psql, { cwd, encoding: "utf8" }).trim()).toBe("1");
}).toPass({ timeout: 25_000 });
