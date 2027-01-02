import { findRole } from "./messages.js";

export const SPECTATORS = [
  { id: "play", label: "Can play" },
  { id: "watch", label: "Watch only" },
  { id: "blocked", label: "Blocked" },
];

export const spectatorsOf = (id) =>
  SPECTATORS.some((mode) => mode.id === id) ? id : "watch";

export const canSpectate = ({ sessionId, spectators }) =>
  !sessionId || spectators !== "blocked";

export const isStuck = ({ isWatching, isGrimoireSent, spectators }) =>
  isWatching && isGrimoireSent && spectators !== "play";

export const readGrimoire = ({ state }) => ({
  players: state.players.players.map(({ role, alignment, reminders }) => ({
    role: role.id || "",
    alignment: alignment || "",
    reminders: reminders || [],
  })),
  bluffs: state.bluffs.map(({ id }) => id || ""),
});

export function showGrimoire(store, grimoire) {
  if (!grimoire) {
    store.dispatch("players/clearRoles");
    return;
  }
  const { players } = store.state.players;
  const update = (player, property, value) => {
    if (JSON.stringify(player[property]) === JSON.stringify(value)) return;
    store.commit("players/update", { player, property, value });
  };
  grimoire.players.forEach(({ role, alignment, reminders }, index) => {
    const player = players[index];
    if (!player) return;
    if ((player.role.id || "") !== role) {
      update(player, "role", findRole(store, role) || {});
    }
    update(player, "alignment", alignment);
    update(player, "reminders", reminders);
  });
  grimoire.bluffs.forEach((id, index) => {
    if ((store.state.bluffs[index]?.id || "") === id) return;
    store.commit("setBluff", { index, role: findRole(store, id) || {} });
  });
  store.commit("session/setGrimoireSent", true);
}
