const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const https = require("https");
const os = require("os");
const path = require("path");
const WebSocket = require("ws");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--")
    ? args[i + 1]
    : fallback;
};
const flag = (name) => args.includes("--" + name);

if (flag("help")) {
  console.log(`Usage: node server/host.js [options]

  --site <url>        Town Square page (default: homepage in package.json)
  --port <n>          Local relay port (default 8081)
  --tunnel <name>     localhost.run (default, uses ssh) or cloudflare
  --public-url <url>  Skip the tunnel and use your own public wss:// address
  --no-tunnel         Relay on this PC only (for testing alone)
  --no-stable-link    Put the tunnel address in the player link instead of a gist
  --no-open           Do not open the browser`);
  process.exit(0);
}

const SITE = new URL(
  option("site", require("../package.json").homepage),
).href.replace(/[?#].*$/, "");
const PORT = Number(option("port", process.env.PORT || 8081));
const PUBLIC_URL = option("public-url", "");
const TUNNEL =
  PUBLIC_URL || flag("no-tunnel") ? "" : option("tunnel", "localhost.run");
const BIN_DIR = path.join(__dirname, "bin");
const children = [];
let stopping = false;

const log = (msg) => console.log(`[${new Date().toLocaleTimeString()}] ${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function shutdown(code = 0) {
  stopping = true;
  children.forEach((child) => child.exitCode === null && child.kill());
  process.exit(code);
}
let goOffline = async () => {};
async function stop() {
  if (stopping) return;
  stopping = true;
  log("Stopping. The game is closed until you host again.");
  await Promise.race([goOffline().catch(() => {}), sleep(5000)]);
  shutdown(0);
}
process.on("SIGINT", stop);
process.on("SIGHUP", stop);
process.on("SIGTERM", stop);

function fail(msg) {
  console.error(`\n${msg}\n`);
  shutdown(1);
}

function watch(child, name, logFile) {
  const out = fs.createWriteStream(path.join(__dirname, logFile));
  child.stdout && child.stdout.pipe(out);
  child.stderr && child.stderr.pipe(out);
  child.on("exit", (code) => {
    if (!stopping)
      fail(`${name} stopped (exit code ${code}). See server/${logFile}.`);
  });
  children.push(child);
  return child;
}
function probe(url, origin) {
  return new Promise((resolve) => {
    const ws = new WebSocket(url + "host-check/" + Date.now(), { origin });
    const done = (ok) => {
      clearTimeout(timer);
      ws.terminate();
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), 5000);
    ws.on("open", () => done(true));
    ws.on("error", () => done(false));
  });
}

async function waitFor(url, origin, seconds) {
  for (let i = 0; i < seconds; i += 2) {
    if (await probe(url, origin)) return true;
    await sleep(2000);
  }
  return false;
}

function download(url, file) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "townsquare-host" } }, (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          res.resume();
          return download(res.headers.location, file).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const tmp = file + ".part";
        const out = fs.createWriteStream(tmp);
        res.pipe(out);
        out.on("finish", () =>
          out.close(() => {
            fs.renameSync(tmp, file);
            resolve(file);
          }),
        );
        out.on("error", reject);
      })
      .on("error", reject)
      .setTimeout(30000, function () {
        this.destroy(new Error(`Download timed out: ${url}`));
      });
  });
}

async function cloudflared() {
  if (spawnSync("cloudflared", ["--version"]).status === 0)
    return "cloudflared";
  const assets = {
    "win32-x64": "cloudflared-windows-amd64.exe",
    "win32-ia32": "cloudflared-windows-386.exe",
    "linux-x64": "cloudflared-linux-amd64",
    "linux-arm64": "cloudflared-linux-arm64",
  };
  const asset = assets[`${process.platform}-${process.arch}`];
  if (!asset) {
    fail(
      "Install cloudflared first: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
    );
  }
  const file = path.join(
    BIN_DIR,
    process.platform === "win32" ? "cloudflared.exe" : "cloudflared",
  );
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(BIN_DIR, { recursive: true });
  log("Downloading cloudflared (one time only)…");
  const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/${asset}`;
  await download(url, file).catch((err) =>
    fail(
      `Could not download cloudflared (${err.message}).\nDownload it yourself from ${url}\nand save it as ${file}`,
    ),
  );
  fs.chmodSync(file, 0o755);
  return file;
}

const providers = {
  "localhost.run": async () => ({
    cmd: "ssh",
    args: [
      "-T",
      "-o",
      "StrictHostKeyChecking=accept-new",
      "-o",
      "ServerAliveInterval=30",
      "-o",
      "ExitOnForwardFailure=yes",
      "-R",
      `80:localhost:${PORT}`,
      "nokey@localhost.run",
    ],
    pattern: /https:\/\/[a-z0-9.-]+\.lhr\.life/,
  }),
  cloudflare: async () => ({
    cmd: await cloudflared(),
    args: [
      "tunnel",
      "--no-autoupdate",
      "--protocol",
      "http2",
      "--url",
      `http://localhost:${PORT}`,
    ],
    pattern: /https:\/\/[a-z0-9-]+\.trycloudflare\.com/,
  }),
};

function runTunnel(provider, onUrl) {
  const out = fs.createWriteStream(path.join(__dirname, "tunnel.log"));
  const start = () => {
    const child = spawn(provider.cmd, provider.args, {
      stdio: ["ignore", "pipe", "pipe"],
    });
    children.push(child);
    const scan = (chunk) => {
      out.write(chunk);
      const match = chunk.toString().match(provider.pattern);
      if (match) onUrl(match[0].replace(/^https/, "wss") + "/");
    };
    child.stdout.on("data", scan);
    child.stderr.on("data", scan);
    child.on("error", (err) =>
      fail(`Could not start ${provider.cmd}: ${err.message}`),
    );
    child.on("exit", (code) => {
      if (stopping) return;
      log(`The tunnel closed (exit code ${code}). Reconnecting in 5 seconds…`);
      setTimeout(start, 5000);
    });
  };
  start();
}

function openBrowser(url) {
  const wsl = process.platform === "linux" && /microsoft/i.test(os.release());
  const [cmd, cmdArgs] =
    process.platform === "win32" || wsl
      ? ["explorer.exe", [url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  spawn(cmd, cmdArgs, { stdio: "ignore", detached: true })
    .on("error", () => {})
    .unref();
}

const GIST_FILE = "townsquare-relay.json";

function githubToken() {
  const env = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (env) return env;
  const attempts = [["gh", ["auth", "token"]]];
  if (process.platform === "win32") {
    attempts.push(["wsl.exe", ["-e", "gh", "auth", "token"]]);
  }
  for (const [cmd, cmdArgs] of attempts) {
    const result = spawnSync(cmd, cmdArgs, {
      encoding: "utf8",
      timeout: 15000,
      windowsHide: true,
    });
    const token = result.status === 0 && (result.stdout || "").trim();
    if (token) return token;
  }
  return "";
}

async function github(token, method, route, body) {
  const res = await fetch(`https://api.github.com${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "townsquare-host",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return res.json();
}

async function setupStableLink() {
  const owner = (new URL(SITE).hostname.match(/^([^.]+)\.github\.io$/i) ||
    [])[1];
  if (!owner || flag("no-stable-link")) return null;
  const token = githubToken();
  if (!token) {
    log(
      "No GitHub login found, so the player link changes with each tunnel. Run gh auth login to fix that.",
    );
    return null;
  }
  try {
    const user = await github(token, "GET", "/user");
    if (user.login.toLowerCase() !== owner.toLowerCase()) {
      log(
        `GitHub login ${user.login} does not own ${owner}.github.io, so the player link changes with each tunnel.`,
      );
      return null;
    }
    const content = (data) => ({
      files: {
        [GIST_FILE]: {
          content: JSON.stringify(
            { ...data, updated: new Date().toISOString() },
            null,
            2,
          ),
        },
      },
    });
    const gists = await github(token, "GET", "/gists?per_page=100");
    let gist = gists.find((g) => g.files && g.files[GIST_FILE]);
    if (!gist) {
      gist = await github(token, "POST", "/gists", {
        description: "Town Square relay address, kept up to date by host.bat",
        public: true,
        ...content({ online: false }),
      });
    }
    return {
      publish: (data) =>
        github(token, "PATCH", `/gists/${gist.id}`, content(data)),
    };
  } catch (err) {
    log(
      `Could not set up the stable link (${err.message}), so the player link changes with each tunnel.`,
    );
    return null;
  }
}

function box(lines) {
  console.log(
    "\n  ┌" +
      "─".repeat(60) +
      "\n" +
      lines.map((line) => "  │  " + line).join("\n") +
      "\n  └" +
      "─".repeat(60) +
      "\n",
  );
}

function announceStable(relay, first) {
  if (!first) {
    log(`The tunnel moved to ${relay}. Everyone reconnects by themselves.`);
    return;
  }
  box([
    "Your game is open.",
    "",
    `Storyteller page:  ${SITE}`,
    "",
    "On that page: Live Session, then Host (Storyteller).",
    `Players join at ${SITE}#<session name>,`,
    "the same link every time you use the same session name.",
    "",
    "Keep this window open while you play. Ctrl+C stops hosting.",
  ]);
  if (!flag("no-open")) openBrowser(SITE);
}

function announce(relay, first) {
  const param = relay.startsWith("wss://")
    ? relay.slice(6).replace(/\/$/, "")
    : relay.replace(/\/$/, "");
  const link = `${SITE}?relay=${encodeURIComponent(param)}`;
  const lines = first
    ? [
        "Your game is open.",
        "",
        `Storyteller page:  ${link}`,
        "",
        "On that page: Live Session, then Host (Storyteller).",
        "The player link it copies already points at this PC.",
        "",
        "Keep this window open while you play. Ctrl+C stops hosting.",
      ]
    : [
        "The tunnel address changed.",
        "",
        `New Storyteller page:  ${link}`,
        "",
        "Open it, then Live Session, then Copy player link,",
        "and send players the new link. Your grimoire is kept.",
      ];
  box(lines);
  if (!flag("no-open")) openBrowser(link);
}

(async () => {
  const origin = new URL(SITE).origin;
  log(`Starting the relay on port ${PORT}…`);
  watch(
    spawn(process.execPath, [path.join(__dirname, "index.js")], {
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(PORT),
        TOWNSQUARE_ORIGIN: origin,
      },
      stdio: ["ignore", "pipe", "pipe"],
    }),
    "The relay",
    "relay.log",
  );
  if (!(await waitFor(`ws://localhost:${PORT}/`, origin, 10))) {
    fail(
      `The relay did not start. Is port ${PORT} already in use? Try --port 8090.`,
    );
  }

  const stable = TUNNEL || PUBLIC_URL ? await setupStableLink() : null;
  const publish = async (relay, first) => {
    if (!stable) return announce(relay, first);
    try {
      await stable.publish({ online: true, relay });
      goOffline = () => stable.publish({ online: false });
      announceStable(relay, first);
    } catch (err) {
      log(`Could not update the stable link (${err.message}).`);
      announce(relay, first);
    }
  };

  if (PUBLIC_URL) {
    return publish(
      PUBLIC_URL.replace(/^http(s?):\/\//i, "ws$1://").replace(/\/?$/, "/"),
      true,
    );
  }
  if (!TUNNEL) {
    log("No tunnel: only browsers on this PC can join.");
    return announce(`ws://localhost:${PORT}/`, true);
  }

  if (!providers[TUNNEL]) {
    fail(
      `Unknown tunnel "${TUNNEL}". Use one of: ${Object.keys(providers).join(
        ", ",
      )}`,
    );
  }
  log(`Opening a public tunnel through ${TUNNEL}…`);
  const provider = await providers[TUNNEL]();
  let current = "";
  const timer = setTimeout(
    () =>
      fail(
        "The tunnel did not start within 60 seconds. See server/tunnel.log.",
      ),
    60000,
  );
  runTunnel(provider, async (relay) => {
    if (relay === current) return;
    const first = !current;
    current = relay;
    log(`Tunnel address ${relay}, checking that it answers…`);
    if (!(await waitFor(relay, origin, 60))) {
      if (first) {
        fail(
          "The tunnel never answered. Check your connection or VPN, or try --tunnel cloudflare.",
        );
      }
      log(
        "The new tunnel address is not answering yet. Watch for another change.",
      );
    }
    if (relay !== current) return;
    clearTimeout(timer);
    await publish(relay, first);
  });
})().catch((err) => fail(err.stack || String(err)));
