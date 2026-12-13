import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { spawn } from "node:child_process";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const model =
  process.env.LOCAL_AI_MODEL_PATH ||
  "data/models/Qwen3-4B-Instruct-2507-Q4_K_M.gguf";
if (!process.env.LOCAL_AI_KEY)
  throw new Error("Set LOCAL_AI_KEY locally before starting the model.");
const hash = createHash("sha256");
for await (const chunk of createReadStream(model)) hash.update(chunk);
if (
  hash.digest("hex") !==
  "8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc"
)
  throw new Error("The pinned Qwen model checksum does not match.");
const url = new URL(process.env.LOCAL_AI_URL || "http://127.0.0.1:8089");
if (url.hostname !== "127.0.0.1" || url.protocol !== "http:")
  throw new Error("Bind the local model to 127.0.0.1 only.");
const child = spawn(
  "llama-server",
  [
    "-m",
    model,
    "--host",
    "127.0.0.1",
    "--port",
    url.port,
    "--alias",
    "playtalk-local",
    "-c",
    "4096",
    "-np",
    "1",
    "--no-webui",
    "--log-disable",
  ],
  {
    stdio: "inherit",
    env: { ...process.env, LLAMA_API_KEY: process.env.LOCAL_AI_KEY },
  },
);
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.on(signal, () => child.kill(signal));
child.on("error", () => {
  console.error(
    "Install llama.cpp from its official distribution, then retry.",
  );
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code || 0;
});
