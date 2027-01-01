import { ui } from "./ui.js";
import { findRole } from "./messages.js";
import { changedSide, sideOf } from "./alignment.js";

export const PACE = { min: 1, max: 15, step: 0.5, usual: 3 };

export function paceOf(finale) {
  const pace = Number(finale && finale.pace) || PACE.usual;
  return Math.min(PACE.max, Math.max(PACE.min, pace));
}

function shuffle(list) {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

const isDemon = ({ role }) => role.team === "demon";

export const ORDERS = [
  { value: "last", label: "Demon last" },
  { value: "first", label: "Demon first" },
];

function revealOrder(players, demonIs) {
  const inGroup = {
    good: (player) => !isDemon(player) && sideOf(player) !== "evil",
    evil: (player) => !isDemon(player) && sideOf(player) === "evil",
    demon: isDemon,
  };
  const seats = players
    .map((player, index) => ({ player, index }))
    .filter(({ player }) => player.role.id);
  const pick = (group, dead) =>
    shuffle(
      seats
        .filter(({ player }) => !!player.isDead === dead)
        .filter(({ player }) => inGroup[group](player))
        .map(({ index }) => index),
    );
  return demonIs === "first"
    ? ["demon", "evil", "good"].flatMap((group) => [
        ...pick(group, true),
        ...pick(group, false),
      ])
    : [true, false].flatMap((dead) =>
        ["good", "evil", "demon"].flatMap((group) => pick(group, dead)),
      );
}

export function announceWinner(store, winner, { pace, demonIs }) {
  const { players } = store.state.players;
  store.commit("session/setFinale", {
    winner,
    roles: players.map((player) => player.role.id || ""),
    sides: players.map(changedSide),
    order: revealOrder(players, demonIs),
    pace,
    at: Date.now(),
  });
  store.commit("session/announceFinale");
  startFinale(store);
}

export function applyFinaleRoles(store, finale) {
  if (!finale || !store.state.session.isSpectator) return;
  const { players } = store.state.players;
  finale.roles.forEach((id, index) => {
    const player = players[index];
    if (!player || !id) return;
    store.commit("players/update", {
      player,
      property: "alignment",
      value: (finale.sides && finale.sides[index]) || "",
    });
    if (player.role.id === id) return;
    const role = findRole(store, id);
    if (role) {
      store.commit("players/update", { player, property: "role", value: role });
    }
  });
}

export function startFinale(store) {
  const { finale } = store.state.session;
  if (!finale) return;
  const seats = finale.roles
    .map((id, index) => (id ? index : -1))
    .filter((index) => index >= 0);
  const order = [
    ...new Set([
      ...(finale.order || []).filter((index) => seats.includes(index)),
      ...seats,
    ]),
  ];
  ui.finale = {
    at: finale.at,
    winner: finale.winner,
    pace: paceOf(finale),
    order,
    revealed: [],
    current: -1,
    moving: false,
    shown: false,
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
