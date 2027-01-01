const PUBLIC_RELAY =
  import.meta.env.VITE_RELAY_URL || "wss://live.clocktower.online:8080/";
const GIST_FILE = "townsquare-relay.json";

export const normaliseRelay = (relay) => {
  let url = relay.trim().replace(/^http(s?):\/\//i, "ws$1://");
  if (!/^wss?:\/\//i.test(url)) url = "wss://" + url;
  return url.endsWith("/") ? url : url + "/";
};

export const sitePath = () =>
  window.location.pathname
    .replace(/\/{2,}/g, "/")
    .replace(/\/index(\.html)?$/, "/");

export const partySession = () => {
  let hash = 5381;
  for (const char of window.location.hostname + sitePath()) {
    hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  }
  return "party" + hash.toString(36).slice(0, 5);
};

export const hostKey = () => {
  let key = localStorage.getItem("hostKey");
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem("hostKey", key);
  }
  return key;
};

export const siteOwner = () => {
  if (import.meta.env.VITE_HOST_OWNER) return import.meta.env.VITE_HOST_OWNER;
  const match = window.location.hostname.match(/^([^.]+)\.github\.io$/i);
  return match ? match[1] : "";
};

const gistOf = (owner) =>
  import.meta.env.VITE_RELAY_GIST || localStorage.getItem(`gist ${owner}`);

async function readGist(owner, id) {
  const file = await fetch(
    `https://gist.githubusercontent.com/${owner}/${id}/raw/${GIST_FILE}?t=${Date.now()}`,
    { cache: "no-store" },
  );
  if (!file.ok) throw new Error(`GitHub answered ${file.status}`);
  return file.json();
}

async function lookupHost(owner) {
  const known = gistOf(owner);
  if (known) {
    try {
      return await readGist(owner, known);
    } catch (e) {
      console.warn("could not read the known gist", e);
    }
  }
  const list = await fetch(
    `https://api.github.com/users/${owner}/gists?per_page=100&t=${Date.now()}`,
  );
  if (!list.ok) throw new Error(`GitHub answered ${list.status}`);
  const gist = (await list.json()).find((g) => g.files && g.files[GIST_FILE]);
  if (!gist) return null;
  localStorage.setItem(`gist ${owner}`, gist.id);
  return readGist(owner, gist.id);
}

export async function resolveRelay() {
  const param = new URLSearchParams(window.location.search).get("relay");
  if (param) {
    return {
      url: param === "public" ? PUBLIC_RELAY : normaliseRelay(param),
      fixed: true,
    };
  }
  const owner = siteOwner();
  const host = owner ? await lookupHost(owner) : null;
  if (!host) return { url: PUBLIC_RELAY, fixed: true };
  return {
    url: host.online && host.relay ? normaliseRelay(host.relay) : null,
    fixed: false,
  };
}
