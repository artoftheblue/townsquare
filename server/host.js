const { spawn, spawnSync } = require("child_process");
const { randomBytes } = require("crypto");
const fs = require("fs");
const https = require("https");
const os = require("os");
const path = require("path");
const { pipeline } = require("stream");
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
  --tunnel <names>    dev-tunnels, localhost.run (uses ssh) or cloudflare,
                      tried in order (default dev-tunnels,localhost.run)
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
const TUNNELS =
  PUBLIC_URL || flag("no-tunnel")
    ? []
    : option("tunnel", "dev-tunnels,localhost.run").split(",");
const CHECK_EVERY = 20000;
const SLOW = TUNNELS.length > 1 ? 8000 : 15000;
const SETTLED = 300000;
const BROWSER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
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
function probe(url, origin, limit = 5000) {
  return new Promise((resolve) => {
    const ws = new WebSocket(url + "host-check/" + Date.now(), {
      origin,
      headers: { "User-Agent": BROWSER },
    });
    const done = (ok) => {
      clearTimeout(timer);
      ws.terminate();
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), limit);
    ws.on("open", () => ws.ping());
    ws.on("pong", () => done(true));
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
  const tmp = file + ".part";
  const start = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0;
  const headers = { "User-Agent": "townsquare-host" };
  if (start) headers.Range = `bytes=${start}-`;
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers }, (res) => {
      if (
        res.statusCode >= 300 &&
        res.statusCode < 400 &&
        res.headers.location
      ) {
        res.resume();
        return download(res.headers.location, file).then(resolve, reject);
      }
      if (![200, 206].includes(res.statusCode)) {
        res.resume();
        if (start) fs.rmSync(tmp, { force: true });
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      const flags = res.statusCode === 206 ? "a" : "w";
      pipeline(res, fs.createWriteStream(tmp, { flags }), (err) => {
        if (err) return reject(err);
        fs.renameSync(tmp, file);
        resolve(file);
      });
    });
    req.on("error", reject);
    req.setTimeout(10000, () =>
      req.destroy(new Error(`Download timed out: ${url}`)),
    );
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
  fs.rmSync(file + ".part", { force: true });
  await attempt(12, () => download(url, file)).catch((err) =>
    fail(
      `Could not download cloudflared (${err.message}).\nDownload it yourself from ${url}\nand save it as ${file}`,
    ),
  );
  fs.chmodSync(file, 0o755);
  return file;
}

const tunnelLog = fs.createWriteStream(path.join(__dirname, "tunnel.log"));

function run(cmd, cmdArgs, limit = 30000) {
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    children.push(child);
    let out = "";
    const done = (code) => {
      clearTimeout(timer);
      if (children.includes(child)) children.splice(children.indexOf(child), 1);
      tunnelLog.write(out);
      resolve({ code, out });
    };
    const timer = setTimeout(() => child.kill(), limit);
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (out += chunk));
    child.on("error", () => done(-1));
    child.on("close", done);
  });
}

async function attempt(times, action) {
  for (let i = 1; ; i++) {
    try {
      return await action();
    } catch (err) {
      if (i >= times || stopping) throw err;
      await sleep(2000);
    }
  }
}

async function devTunnelTool() {
  if ((await run("devtunnel", ["--version"])).code === 0) return "devtunnel";
  const build = { "win32-x64": "win-x64", "linux-x64": "linux-x64" }[
    `${process.platform}-${process.arch}`
  ];
  if (!build) throw new Error("install the devtunnel tool first");
  const file = path.join(
    BIN_DIR,
    process.platform === "win32" ? "devtunnel.exe" : "devtunnel",
  );
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(BIN_DIR, { recursive: true });
  log("Downloading Microsoft Dev Tunnels (one time only)…");
  fs.rmSync(file + ".part", { force: true });
  await attempt(12, () =>
    download(`https://aka.ms/TunnelsCliDownload/${build}`, file),
  );
  fs.chmodSync(file, 0o755);
  return file;
}

let mayAskToSignIn = true;

async function devTunnelSignIn(tool) {
  const user = await attempt(3, async () => {
    const { code, out } = await run(tool, ["user", "show"], 60000);
    if (/not logged in|expired/i.test(out)) return "";
    if (code !== 0) throw new Error("the sign-in could not be checked");
    return out;
  });
  if (user) return;
  if (!mayAskToSignIn) throw new Error("the sign-in ran out");
  log("Sign in with GitHub on the page that opens in your browser…");
  const { code } = await run(tool, ["user", "login", "-g"], 300000);
  if (code !== 0) throw new Error("nobody signed in");
}

async function nearestRegion(tool) {
  const { out } = await run(tool, ["clusters", "--ping", "--json"]);
  try {
    const { clusters } = JSON.parse(out.slice(out.indexOf("{")));
    const [nearest] = clusters
      .filter((cluster) => cluster.ping > 0)
      .sort((a, b) => a.ping - b.ping);
    return nearest ? nearest.clusterId : "";
  } catch {
    return "";
  }
}

async function devTunnelId(tool) {
  const file = path.join(BIN_DIR, `dev-tunnel-${PORT}.txt`);
  const askOnce = async (...toolArgs) => {
    const result = await run(tool, toolArgs);
    if (![0, 2].includes(result.code)) {
      throw new Error("Microsoft did not answer");
    }
    return result;
  };
  const ask = (...toolArgs) => attempt(4, () => askOnce(...toolArgs));
  if (fs.existsSync(file)) {
    const saved = fs.readFileSync(file, "utf8").trim();
    if ((await ask("show", saved)).code === 0) return saved;
  }
  const region = await nearestRegion(tool);
  const { out } = await attempt(4, () => {
    const name = `townsquare-${randomBytes(4).toString("hex")}.${region}`;
    return askOnce("create", ...(region ? [name] : []), "--allow-anonymous");
  });
  const id = (out.match(/tunnel ?id"?\s*:\s*"?([a-z0-9-]+\.[a-z0-9]+)/i) ||
    [])[1];
  if (!id) throw new Error("no tunnel was created");
  const port = await ask(
    ...["port", "create", id, "--port-number", String(PORT)],
    ...["--protocol", "http", "--origin-header", "unchanged"],
  );
  if (port.code !== 0) throw new Error("the tunnel could not be set up");
  fs.mkdirSync(BIN_DIR, { recursive: true });
  fs.writeFileSync(file, id);
  return id;
}

const providers = {
  "dev-tunnels": async () => {
    try {
      const tool = await devTunnelTool();
      await devTunnelSignIn(tool);
      return {
        cmd: tool,
        args: ["host", await devTunnelId(tool)],
        pattern: /https:\/\/[a-z0-9-]+-\d+\.[a-z0-9]+\.devtunnels\.ms/,
        keepsAddress: true,
      };
    } finally {
      mayAskToSignIn = false;
    }
  },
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

function openTunnel(provider) {
  const tunnel = { address: "", closed: false, onChange: () => {} };
  const child = spawn(provider.cmd, provider.args, {
    stdio: [provider.stdin || "ignore", "pipe", "pipe"],
  });
  children.push(child);
  let rest = "";
  const scan = (chunk) => {
    tunnelLog.write(chunk);
    rest += chunk.toString();
    const match = rest.match(provider.pattern);
    rest = match ? "" : rest.slice(-500);
    if (!match || (provider.keepsAddress && tunnel.address)) return;
    tunnel.address = match[0].replace(/^https/, "wss") + "/";
    tunnel.onChange();
  };
  const ended = () => {
    tunnel.closed = true;
    tunnel.onChange();
  };
  child.stdout.on("data", scan);
  child.stderr.on("data", scan);
  child.on("error", (err) => {
    log(`Could not start ${provider.cmd}: ${err.message}`);
    ended();
  });
  child.on("exit", ended);
  tunnel.close = () => {
    children.splice(children.indexOf(child), 1);
    child.kill();
  };
  return tunnel;
}

function nextChange(tunnel, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    tunnel.onChange = () => {
      clearTimeout(timer);
      resolve();
    };
  });
}

async function watchTunnel(tunnel, provider, origin, publish) {
  const expires = provider.lifetime
    ? performance.now() + provider.lifetime
    : Infinity;
  let relay = tunnel.address;
  let slow = 0;
  while (!stopping) {
    await nextChange(tunnel, CHECK_EVERY);
    if (tunnel.closed) return "closed";
    if (tunnel.address !== relay) {
      relay = tunnel.address;
      if (await waitFor(relay, origin, 60)) await publish(relay, false);
      continue;
    }
    if (performance.now() > expires) return "expiring";
    slow = (await probe(relay, origin, SLOW)) ? 0 : slow + 1;
    if (slow >= 3) return "slow";
  }
  return "closed";
}

async function keepTunnel(names, origin, publish) {
  let turn = 0;
  let previous = null;
  let first = true;
  let published = "";
  let lastSlow = -Infinity;
  while (!stopping) {
    const name = names[turn % names.length];
    log(`Opening a public tunnel through ${name}…`);
    let provider;
    try {
      provider = await providers[name]();
    } catch (err) {
      turn++;
      log(`${name} is not available: ${err.message}.`);
      if (first && turn >= names.length) {
        fail("No tunnel is available. See server/tunnel.log.");
      }
      await sleep(3000);
      continue;
    }
    const tunnel = openTunnel(provider);
    if (!tunnel.address && !tunnel.closed) await nextChange(tunnel, 45000);
    if (
      tunnel.closed ||
      !tunnel.address ||
      !(await waitFor(tunnel.address, origin, 30))
    ) {
      tunnel.close();
      turn++;
      log(`${name} did not answer.`);
      if (first && turn >= names.length) {
        fail(
          "No tunnel answered. Check your connection or VPN, or try --tunnel cloudflare. See server/tunnel.log.",
        );
      }
      await sleep(3000);
      continue;
    }
    if (tunnel.address === published) log("The game is back.");
    else await publish(tunnel.address, first);
    published = tunnel.address;
    first = false;
    if (previous) previous.close();
    previous = null;
    const reason = await watchTunnel(
      tunnel,
      provider,
      origin,
      async (relay, isFirst) => {
        published = relay;
        await publish(relay, isFirst);
      },
    );
    if (reason === "expiring") {
      previous = tunnel;
      continue;
    }
    tunnel.close();
    if (stopping) return;
    log(
      reason === "slow"
        ? `The ${name} tunnel is too slow. Opening another one…`
        : `The ${name} tunnel closed. Opening it again…`,
    );
    if (reason === "slow") {
      const now = performance.now();
      if (turn % names.length || now - lastSlow < SETTLED) turn++;
      lastSlow = now;
    } else await sleep(1000);
  }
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
    `Game link:  ${SITE}`,
    "",
    "Everyone uses this link, every time.",
    "On your own page: Menu, Be the Storyteller.",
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
        `Game link:  ${link}`,
        "",
        "Send this link to everyone.",
        "On your own page: Menu, Be the Storyteller.",
        "",
        "Keep this window open while you play. Ctrl+C stops hosting.",
      ]
    : [
        "The tunnel address changed.",
        "",
        `New game link:  ${link}`,
        "",
        "Send everyone the new link. Your grimoire is kept.",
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
        TOWNSQUARE_ROOM: "party",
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

  const stable = TUNNELS.length || PUBLIC_URL ? await setupStableLink() : null;
  const publish = async (relay, first) => {
    if (!stable) return announce(relay, first);
    try {
      await stable
        .publish({ online: true, relay })
        .catch(() => sleep(3000))
        .then((done) => done || stable.publish({ online: true, relay }));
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
  if (!TUNNELS.length) {
    log("No tunnel: only browsers on this PC can join.");
    return announce(`ws://localhost:${PORT}/`, true);
  }

  const unknown = TUNNELS.find((name) => !providers[name]);
  if (unknown) {
    fail(
      `Unknown tunnel "${unknown}". Use one of: ${Object.keys(providers).join(
        ", ",
      )}`,
    );
  }
  await keepTunnel(TUNNELS, origin, publish);
})().catch((err) => fail(err.stack || String(err)));
