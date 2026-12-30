import { ui, toast } from "./ui.js";
import { seatName } from "./seats.js";
import { changedSide } from "./alignment.js";

export const headingPresets = [
  "You are",
  "This character selected you",
  "These characters are not in play",
  "This character is in play",
  "You learn",
];

export const teamOrder = [
  "townsfolk",
  "outsider",
  "minion",
  "demon",
  "traveler",
  "fabled",
];

export function findRole(store, id) {
  const { state, getters } = store;
  return (
    state.roles.get(id) ||
    state.fabled.get(id) ||
    getters.rolesJSONbyId.get(id) ||
    state.otherTravelers.get(id) ||
    null
  );
}

export function isConnected(store, player) {
  const { session } = store.state;
  return !!(player && player.id && session.sessionId && !session.isSpectator);
}

export const newMessage = ({
  heading,
  roles,
  note,
  assigned = false,
  alignment = "",
  silent = false,
}) => ({
  id: Math.random().toString(36).slice(2, 10),
  heading: heading.trim(),
  roles: roles.map((role) => role.id),
  note: note.trim(),
  assigned,
  alignment,
  silent,
  at: Date.now(),
});

export function deliver(store, { player, heading, roles, note, assign }) {
  const assigned = !!assign && roles.length === 1;
  if (assigned && player) {
    store.commit("players/update", {
      player,
      property: "role",
      value: roles[0],
    });
  }
  const message = newMessage({
    heading,
    roles,
    note,
    assigned,
    alignment: assigned && player ? changedSide(player) : "",
    silent: store.state.grimoire.isSilent,
  });
  if (isConnected(store, player)) {
    store.commit("session/sendMessage", {
      to: player.id,
      message,
      assign: assigned ? roles[0].id : null,
    });
    const index = store.state.players.players.indexOf(player);
    toast(`Sent to ${seatName(player, index)}`, { kind: "success" });
  } else {
    ui.reveal = { message, local: true };
  }
}
