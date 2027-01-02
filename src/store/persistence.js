import { needsIdentity } from "../identity.js";
import { spectatorsOf } from "../spectators.js";
import { packNotes, unpackNotes } from "./notes.js";
import { isHosting } from "./hosting.js";
import { partySession } from "./relay.js";
import { isNightPhase } from "../phase.js";

const MESSAGE_LIFETIME = 12 * 60 * 60 * 1000;

function saveNotes(session) {
  if (session.notes) {
    localStorage.setItem("notes", session.notes);
  } else {
    localStorage.removeItem("notes");
  }
  if (session.noteTabs.length) {
    localStorage.setItem("noteTabs", JSON.stringify(packNotes(session)));
  } else {
    localStorage.removeItem("noteTabs");
  }
}

function savedNotes() {
  const seats = JSON.parse(localStorage.getItem("seatNotes"));
  if (!seats) return JSON.parse(localStorage.getItem("noteTabs"));
  localStorage.removeItem("seatNotes");
  const tabs = seats.map(({ text }, seat) => ({ title: "", seat, text }));
  return { seats, tabs: tabs.filter(({ text }) => text) };
}

export default (store) => {
  const updatePagetitle = (isPublic) =>
    (document.title = `Blood on the Clocktower ${
      isPublic ? "Town Square" : "Grimoire"
    }`);

  // initialize data
  if (localStorage.getItem("background")) {
    store.commit("setBackground", localStorage.background);
  }
  if (localStorage.getItem("muted")) {
    store.commit("toggleMuted", true);
  }
  localStorage.removeItem("silent");
  if (localStorage.getItem("banners")) {
    store.commit("toggleBanners", true);
  }
  if (localStorage.getItem("static")) {
    store.commit("toggleStatic", true);
  }
  if (localStorage.getItem("imageOptIn")) {
    store.commit("toggleImageOptIn", true);
  }
  if (localStorage.getItem("zoom")) {
    store.commit("setZoom", parseFloat(localStorage.getItem("zoom")));
  }
  if (localStorage.getItem("listZoom")) {
    store.commit("setListZoom", localStorage.getItem("listZoom"));
  }
  const isPublic = localStorage.getItem("isGrimoire") === "0";
  store.commit("toggleGrimoire", isPublic);
  updatePagetitle(isPublic);
  if (localStorage.roles !== undefined) {
    store.commit("setCustomRoles", JSON.parse(localStorage.roles));
    store.commit("setEdition", { id: "custom" });
  }
  if (localStorage.edition !== undefined) {
    // this will initialize state.roles for official editions
    store.commit("setEdition", JSON.parse(localStorage.edition));
  }
  if (localStorage.bluffs !== undefined) {
    JSON.parse(localStorage.bluffs).forEach((role, index) => {
      store.commit("setBluff", {
        index,
        role: store.state.roles.get(role) || {},
      });
    });
  }
  const npcs = localStorage.npcs ?? localStorage.fabled;
  if (npcs !== undefined) {
    store.commit("setNpcs", {
      npcs: JSON.parse(npcs).map(
        (npc) => store.state.otherNpcs.get(npc.id) || npc,
      ),
    });
  }
  if (localStorage.getItem("phase")) {
    const phase = Number(localStorage.getItem("phase")) || 0;
    store.commit("session/setPhase", phase);
    if (phase > 0) store.commit("toggleNight", isNightPhase(phase));
  }
  if (localStorage.players) {
    const isOutdated = needsIdentity(localStorage);
    store.commit(
      "players/set",
      JSON.parse(localStorage.players).map((player) => ({
        ...player,
        id: isOutdated ? "" : player.id,
        role:
          store.state.roles.get(player.role) ||
          store.getters.rolesJSONbyId.get(player.role) ||
          {},
      })),
    );
  }
  if (localStorage.getItem("counts")) {
    try {
      store.commit(
        "session/setCounts",
        JSON.parse(localStorage.getItem("counts")),
      );
    } catch {
      localStorage.removeItem("counts");
    }
  }
  if (localStorage.getItem("game")) {
    store.commit("session/newGame", Number(localStorage.getItem("game")) || 0);
  }
  if (localStorage.getItem("notes")) {
    store.commit("session/setNotes", localStorage.getItem("notes"));
  }
  try {
    const saved = savedNotes();
    if (saved) store.commit("session/arrangeNotes", unpackNotes(saved));
  } catch {
    localStorage.removeItem("noteTabs");
  }
  if (localStorage.getItem("finale")) {
    try {
      store.commit(
        "session/setFinale",
        JSON.parse(localStorage.getItem("finale")),
      );
    } catch {
      localStorage.removeItem("finale");
    }
  }
  /**** Session related data *****/
  if (localStorage.getItem("playerId")) {
    store.commit("session/setPlayerId", localStorage.getItem("playerId"));
  }
  if (localStorage.getItem("playerSecret")) {
    store.commit(
      "session/setPlayerSecret",
      localStorage.getItem("playerSecret"),
    );
  }
  store.commit(
    "session/setGrimoireSent",
    !!localStorage.getItem("grimoireSent"),
  );
  store.commit(
    "session/setWatching",
    !isHosting() && !!localStorage.getItem("watching"),
  );
  store.commit(
    "session/setSpectators",
    spectatorsOf(localStorage.getItem("spectators")),
  );
  store.commit(
    "session/addWitnesses",
    JSON.parse(localStorage.getItem("witnesses") || "[]"),
  );
  const [wasPlayer] = JSON.parse(localStorage.getItem("session") || "[]");
  store.commit("session/setSpectator", !isHosting());
  if (isHosting() || wasPlayer) {
    store.commit("session/setSessionId", partySession());
  }
  const syncInbox = (starting = false) => {
    const { sessionId, inbox } = store.state.session;
    if (starting && !sessionId) return;
    let saved;
    try {
      saved = JSON.parse(localStorage.inbox || "null");
    } catch {
      saved = null;
    }
    if (saved && sessionId && saved.sessionId === sessionId) {
      const fresh = saved.messages.filter(
        (message) => Date.now() - message.at < MESSAGE_LIFETIME,
      );
      if (!inbox.length) store.commit("session/setInbox", fresh);
    } else {
      localStorage.removeItem("inbox");
      if (inbox.length) store.commit("session/setInbox", []);
    }
  };
  syncInbox(true);

  // listen to mutations
  store.subscribe(({ type, payload }, state) => {
    switch (type) {
      case "toggleGrimoire":
        localStorage.setItem("isGrimoire", state.grimoire.isPublic ? 0 : 1);
        updatePagetitle(state.grimoire.isPublic);
        break;
      case "setBackground":
        if (payload) {
          localStorage.setItem("background", payload);
        } else {
          localStorage.removeItem("background");
        }
        break;
      case "toggleMuted":
        if (state.grimoire.isMuted) {
          localStorage.setItem("muted", 1);
        } else {
          localStorage.removeItem("muted");
        }
        break;
      case "toggleBanners":
        if (state.grimoire.hasBanners) {
          localStorage.setItem("banners", 1);
        } else {
          localStorage.removeItem("banners");
        }
        break;
      case "toggleStatic":
        if (state.grimoire.isStatic) {
          localStorage.setItem("static", 1);
        } else {
          localStorage.removeItem("static");
        }
        break;
      case "toggleImageOptIn":
        if (state.grimoire.isImageOptIn) {
          localStorage.setItem("imageOptIn", 1);
        } else {
          localStorage.removeItem("imageOptIn");
        }
        break;
      case "setListZoom":
        localStorage.setItem("listZoom", state.grimoire.listZoom);
        break;
      case "setZoom":
        if (state.grimoire.zoom) {
          localStorage.setItem("zoom", state.grimoire.zoom);
        } else {
          localStorage.removeItem("zoom");
        }
        break;
      case "setEdition":
        localStorage.setItem("edition", JSON.stringify(payload));
        if (state.edition.isOfficial) {
          localStorage.removeItem("roles");
        }
        localStorage.setItem(
          "npcs",
          JSON.stringify(
            state.npcs.map((npc) => (npc.isCustom ? npc : { id: npc.id })),
          ),
        );
        break;
      case "setCustomRoles":
        if (!payload.length) {
          localStorage.removeItem("roles");
        } else {
          localStorage.setItem("roles", JSON.stringify(payload));
          localStorage.setItem(
            "npcs",
            JSON.stringify(
              state.npcs.map((npc) => (npc.isCustom ? npc : { id: npc.id })),
            ),
          );
        }
        break;
      case "setBluff":
        localStorage.setItem(
          "bluffs",
          JSON.stringify(state.bluffs.map(({ id }) => id)),
        );
        break;
      case "setNpcs":
        localStorage.setItem(
          "npcs",
          JSON.stringify(
            state.npcs.map((npc) => (npc.isCustom ? npc : { id: npc.id })),
          ),
        );
        break;
      case "players/add":
      case "players/update":
      case "players/remove":
      case "players/clear":
      case "players/set":
      case "players/reorder":
      case "players/swap":
      case "players/move":
        if (state.players.players.length) {
          localStorage.setItem(
            "players",
            JSON.stringify(
              state.players.players.map((player) => ({
                ...player,
                // simplify the stored data
                role: player.role.id || {},
              })),
            ),
          );
        } else {
          localStorage.removeItem("players");
        }
        break;
      case "session/setSessionId":
        if (payload) {
          localStorage.setItem(
            "session",
            JSON.stringify([state.session.isSpectator, payload]),
          );
        } else {
          localStorage.removeItem("session");
        }
        syncInbox();
        break;
      case "session/setWatching":
        if (payload) {
          localStorage.setItem("watching", 1);
        } else {
          localStorage.removeItem("watching");
        }
        break;
      case "session/setGrimoireSent":
        if (payload) {
          localStorage.setItem("grimoireSent", 1);
        } else {
          localStorage.removeItem("grimoireSent");
          localStorage.removeItem("witnesses");
        }
        break;
      case "session/setSpectators":
        localStorage.setItem("spectators", payload);
        break;
      case "session/addWitnesses":
        localStorage.setItem(
          "witnesses",
          JSON.stringify(state.session.witnesses),
        );
        break;
      case "session/setPhase":
        if (payload) {
          localStorage.setItem("phase", payload);
        } else {
          localStorage.removeItem("phase");
        }
        break;
      case "session/setCounts":
        if (Object.keys(state.session.counts).length) {
          localStorage.setItem("counts", JSON.stringify(state.session.counts));
        } else {
          localStorage.removeItem("counts");
        }
        break;
      case "session/newGame":
        localStorage.setItem("game", payload);
        break;
      case "session/setNotes":
      case "session/setNoteTabs":
      case "session/arrangeNotes":
      case "session/clearNotes":
        saveNotes(state.session);
        break;
      case "session/setFinale":
        if (payload) {
          localStorage.setItem("finale", JSON.stringify(payload));
        } else {
          localStorage.removeItem("finale");
        }
        break;
      case "session/setInbox":
        if (!payload.length) {
          localStorage.removeItem("inbox");
          break;
        }
      // falls through
      case "session/receiveMessage":
      case "session/markMessageSeen":
        localStorage.setItem(
          "inbox",
          JSON.stringify({
            sessionId: state.session.sessionId,
            messages: state.session.inbox,
          }),
        );
        break;
      case "session/setPlayerId":
        if (payload) {
          localStorage.setItem("playerId", payload);
        } else {
          localStorage.removeItem("playerId");
        }
        break;
      case "session/setPlayerSecret":
        if (payload) {
          localStorage.setItem("playerSecret", payload);
        } else {
          localStorage.removeItem("playerSecret");
        }
        break;
    }
  });
};
