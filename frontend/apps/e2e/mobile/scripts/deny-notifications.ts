import { execFileSync } from "node:child_process";

// As if the user had refused for good: Android then answers the app without showing its dialog.
const permission = ["com.pkka.app", "android.permission.POST_NOTIFICATIONS", "user-fixed"];
const device = ["-s", process.env.ARGENT_DEVICE_ID!, "shell"];

execFileSync("adb", [...device, "pm", "set-permission-flags", ...permission]);
