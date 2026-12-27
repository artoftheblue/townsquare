import { ui } from "./ui.js";
import { findRole } from "./messages.js";

export function announceWinner(store, winner) {
  const roles = store.state.players.players.map(
    (player) => player.role.id || "",
  );
  store.commit("session/setFinale", { winner, roles, at: Date.now() });
  store.commit("session/announceFinale");
  startFinale(store);
}

export function applyFinaleRoles(store, finale) {
  if (!finale || !store.state.session.isSpectator) return;
  const { players } = store.state.players;
  finale.roles.forEach((id, index) => {
    const player = players[index];
    if (!player || !id || player.role.id === id) return;
    const role = findRole(store, id);
    if (role) {
      store.commit("players/update", { player, property: "role", value: role });
    }
  });
}

export function startFinale(store) {
  const { finale } = store.state.session;
  if (!finale) return;
  const order = finale.roles
    .map((id, index) => (id ? index : -1))
    .filter((index) => index >= 0);
  ui.finale = {
    at: finale.at,
    winner: finale.winner,
    order,
    revealed: [],
    current: -1,
    count: 0,
    step: "intro",
  };
}

export function stopFinale() {
  ui.finale = null;
}

export function receiveFinale(store, finale, { show = false } = {}) {
  const current = store.state.session.finale;
  if (!finale) {
    if (!current) return;
    store.commit("session/setFinale", null);
    stopFinale();
    store.dispatch("players/clearRoles");
    return;
  }
  if (current && current.at === finale.at && !show) return;
  store.commit("session/setFinale", finale);
  applyFinaleRoles(store, finale);
  if (show) startFinale(store);
}
