import { Router, type IRouter } from "express";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { logger } from "../lib/logger";

const AGENT_PORT = Number(process.env["AGENT_PORT"] ?? "8090");
const AGENT_URL = `http://127.0.0.1:${AGENT_PORT}`;

function findRepoRoot(): string {
  const candidates = [
    process.cwd(),
    path.resolve(process.cwd(), ".."),
    path.resolve(process.cwd(), "..", ".."),
    path.resolve(process.cwd(), "..", "..", ".."),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "agent_server.py"))) {
      return dir;
    }
  }
  return process.cwd();
}

const REPO_ROOT = findRepoRoot();
const VENV_DIR = path.join(REPO_ROOT, ".venv");
const VENV_PYTHON = path.join(VENV_DIR, "bin", "python");

let agentProcess: ChildProcess | null = null;
let bootstrapPromise: Promise<void> | null = null;
let bootstrapState: "idle" | "installing" | "starting" | "ready" | "error" = "idle";
let bootstrapError: string | null = null;

async function isAgentHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${AGENT_URL}/health`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

function runCommand(cmd: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr?.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with ${code}: ${stderr.slice(-400)}`));
    });
  });
}

async function resolvePythonBinary(): Promise<string> {
  const candidates = [VENV_PYTHON, "python3", "python"];
  for (const bin of candidates) {
    if (bin.startsWith("/") && !fs.existsSync(bin)) continue;
    try {
      await runCommand(bin, ["-c", "import fastapi, uvicorn, google.antigravity"], REPO_ROOT);
      return bin;
    } catch {
      // keep checking
    }
  }

  // Auto-bootstrap lightweight local venv on first boot (e.g., fresh GitHub import)
  bootstrapState = "installing";
  logger.info("Installing Python Antigravity SDK dependencies into .venv (one-time first boot)...");
  if (!fs.existsSync(VENV_PYTHON)) {
    await runCommand("python3", ["-m", "venv", VENV_DIR], REPO_ROOT);
  }
  await runCommand(
    VENV_PYTHON,
    ["-m", "pip", "install", "--quiet", "--disable-pip-version-check", "google-antigravity", "fastapi", "uvicorn", "pydantic"],
    REPO_ROOT,
  );
  return VENV_PYTHON;
}

async function ensureAgentRunning(): Promise<void> {
  if (await isAgentHealthy()) {
    bootstrapState = "ready";
    bootstrapError = null;
    return;
  }
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      const pythonBin = await resolvePythonBinary();
      bootstrapState = "starting";

      if (!agentProcess || agentProcess.exitCode !== null) {
        agentProcess = spawn(pythonBin, [path.join(REPO_ROOT, "agent_server.py")], {
          cwd: REPO_ROOT,
          env: { ...process.env, AGENT_PORT: String(AGENT_PORT) },
          stdio: ["ignore", "pipe", "pipe"],
        });

        agentProcess.stdout?.on("data", (d) => logger.info({ python: String(d).trim() }, "agent_server"));
        agentProcess.stderr?.on("data", (d) => logger.warn({ python: String(d).trim() }, "agent_server"));
        agentProcess.on("exit", (code) => {
          logger.warn({ code }, "agent_server exited");
          agentProcess = null;
          if (bootstrapState === "ready") bootstrapState = "idle";
        });
      }

      const deadline = Date.now() + 25_000;
      while (Date.now() < deadline) {
        if (await isAgentHealthy()) {
          bootstrapState = "ready";
          bootstrapError = null;
          return;
        }
        await new Promise((r) => setTimeout(r, 400));
      }
      throw new Error("Python agent_server did not become healthy within 25 seconds.");
    } catch (err) {
      bootstrapState = "error";
      bootstrapError = err instanceof Error ? err.message : String(err);
      logger.error({ err }, "Failed to start Python agent_server");
      throw err;
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

// Kick off background warm-up when the API server boots (non-blocking)
if (fs.existsSync(path.join(REPO_ROOT, "agent_server.py"))) {
  void ensureAgentRunning().catch(() => {});
}

const router: IRouter = Router();

router.get("/workspace/status", async (_req, res) => {
  const hasApiKey = Boolean((process.env["GEMINI_API_KEY"] ?? "").trim());
  const healthy = await isAgentHealthy();
  if (healthy) {
    try {
      const upstream = await fetch(`${AGENT_URL}/health`, { signal: AbortSignal.timeout(2000) });
      const data = (await upstream.json()) as Record<string, unknown>;
      res.json({ ...data, state: "ready", hasApiKey });
      return;
    } catch {
      // fall through
    }
  }
  res.json({
    status: "starting",
    connected: false,
    hasApiKey,
    state: bootstrapState,
    error: bootstrapError,
  });
});

router.post("/workspace/assemble", async (req, res) => {
  try {
    await ensureAgentRunning();
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Agent service is still starting up.";
    res.status(503).json({
      error: bootstrapState === "installing"
        ? "Installing Google Antigravity SDK for first boot — please try again in ~15 seconds."
        : detail,
    });
    return;
  }

  try {
    const upstream = await fetch(`${AGENT_URL}/assemble`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body ?? {}),
      signal: AbortSignal.timeout(60_000),
    });

    const text = await upstream.text();
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { detail: text.slice(0, 300) };
    }

    if (!upstream.ok) {
      const detail =
        typeof payload === "object" && payload !== null && "detail" in payload
          ? String((payload as { detail: unknown }).detail)
          : `Agent request failed (${upstream.status}).`;
      res.status(upstream.status).json({ error: detail });
      return;
    }

    res.json(payload);
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    res.status(isTimeout ? 504 : 502).json({
      error: isTimeout
        ? "Request timed out waiting for the Antigravity agent. Please click Ask again."
        : `Unable to reach Antigravity agent: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
});

router.post("/workspace/doc-chat", async (req, res) => {
  try {
    await ensureAgentRunning();
    const upstream = await fetch(`${AGENT_URL}/doc-chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body ?? {}),
      signal: AbortSignal.timeout(25_000),
    });
    if (!upstream.ok) {
      res.json({ connected: false });
      return;
    }
    const payload = await upstream.json();
    res.json(payload);
  } catch {
    // Gracefully signal frontend to use local excerpt fallback
    res.json({ connected: false });
  }
});

export default router;
