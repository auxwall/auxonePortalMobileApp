const { spawn } = require("node:child_process");
const path = require("node:path");
const child = spawn(
  process.execPath,
  [require.resolve("expo/bin/cli"), "start", "--web", ...process.argv.slice(2)],
  {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, EXPO_PUBLIC_DEMO: "1" },
    stdio: "inherit",
  },
);
child.on("exit", (code) => process.exit(code ?? 1));
