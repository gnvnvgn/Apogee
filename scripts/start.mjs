// Runs the site on any computer: installs what is missing, starts it, opens the browser.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(dirname(dirname(fileURLToPath(import.meta.url))));

const needed = JSON.parse(readFileSync("package.json", "utf8")).engines.node.slice(2);
const [major, minor] = process.versions.node.split(".").map(Number);
const [needMajor, needMinor] = needed.split(".").map(Number);
if (major < needMajor || (major === needMajor && minor < needMinor)) {
  console.error(
    `Apogee needs Node.js ${needed} or later. You have ${process.versions.node}.`,
  );
  console.error("Get the newest version from https://nodejs.org and try again.");
  process.exit(1);
}

// Install again only when the list of packages has changed since last time.
const stamp = "node_modules/.apogee-install";
const wanted = createHash("sha256")
  .update(readFileSync("package-lock.json"))
  .digest("hex");
if (!existsSync(stamp) || readFileSync(stamp, "utf8") !== wanted) {
  console.log("Installing packages. This happens once and can take a few minutes.");
  const install = spawnSync("npm ci --loglevel=error --no-audit --no-fund", {
    shell: true,
    stdio: "inherit",
  });
  if (install.status !== 0) {
    console.error(
      "The installation failed. Check your internet connection and try again.",
    );
    process.exit(1);
  }
  writeFileSync(stamp, wanted);
}

console.log("Starting Apogee. Keep this window open. Press Ctrl+C to stop.");
// Only this computer can open it, so Windows does not ask about the firewall.
const next = ["node_modules/next/dist/bin/next", "dev", "--hostname", "localhost"];
const site = spawn(process.execPath, next, {
  stdio: ["inherit", "pipe", "inherit"],
});

// Next.js picks another port when 3000 is taken, so read the address it prints.
let printed = "";
let opened = false;
site.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  if (opened) return;
  printed += chunk;
  const address = /http:\/\/localhost:\d+(?=\s)/.exec(printed)?.[0];
  if (!address) return;
  opened = true;
  if (!process.env.NO_OPEN) openBrowser(address);
});
site.on("exit", (code) => process.exit(code ?? 0));

function openBrowser(address) {
  const [command, args] =
    process.platform === "win32"
      ? ["cmd", ["/c", "start", "", address]]
      : [process.platform === "darwin" ? "open" : "xdg-open", [address]];
  spawn(command, args, { stdio: "ignore" }).on("error", () =>
    console.log(`Open ${address} in your browser.`),
  );
}
