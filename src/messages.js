import { ui, toast } from "./ui.js";
import { seatName } from "./seats.js";
import { changedSide } from "./alignment.js";
import { isUnaware } from "./characters.js";

export const headingPresets = [
  "You are",
  "This character selected you",
  "These characters are not in play",
  "This character is in play",
  "You learn",
];

export const isIdentity = (heading) => /^you are\b/i.test(heading.trim());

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
  chime = false,
}) => ({
  id: Math.random().toString(36).slice(2, 10),
  heading: heading.trim(),
  roles: roles.map((role) => role.id),
  note: note.trim(),
  assigned,
  alignment,
  chime,
  at: Date.now(),
});

export function deliver(store, options) {
  const { player, heading, note, assign, isFalse } = options;
  const roles = options.roles.filter(
    (role) => !isUnaware(role) || !(assign || isFalse || isIdentity(heading)),
  );
  const [role] = roles;
  const assigned = (!!assign || !!isFalse) && roles.length === 1;
  if (assigned && player && !isFalse) {
    store.commit("players/update", { player, property: "role", value: role });
  }
  const message = newMessage({
    heading,
    roles,
    note,
    assigned,
    alignment: assigned && player && !isFalse ? changedSide(player) : "",
    chime: assigned && store.state.session.phase <= 1,
  });
  if (isConnected(store, player)) {
    store.commit("session/sendMessage", {
      to: player.id,
      message,
      assign: assigned ? role.id : null,
    });
    const index = store.state.players.players.indexOf(player);
    toast(`Sent to ${seatName(player, index)}`, { kind: "success" });
  } else {
    ui.reveal = { message, local: true };
  }
}
