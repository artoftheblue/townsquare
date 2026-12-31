import { stopFinale } from "./finale.js";
import { ui } from "./ui.js";

export const phaseNumber = (phase) => Math.ceil(phase / 2);

export const isNightPhase = (phase) => phase % 2 === 1;

export const phaseLabel = (phase) =>
  phase > 0
    ? `${isNightPhase(phase) ? "Night" : "Day"} ${phaseNumber(phase)}`
    : "Day";

export function setPhase(store, phase) {
  const next = Math.max(0, phase);
  store.commit("session/setPhase", next);
  const night = isNightPhase(next);
  if (store.state.grimoire.isNight !== night)
    store.commit("toggleNight", night);
  if (night) store.commit("session/setMarkedPlayer", -1);
}

export function nextPhase(store) {
  setPhase(store, store.state.session.phase + 1);
}

export function previousPhase(store) {
  setPhase(store, store.state.session.phase - 1);
}

export function newGame(store) {
  if (store.state.session.nomination) store.commit("session/nomination");
  store.dispatch("players/clearRoles");
  store.commit("session/clearVoteHistory");
  store.commit("session/setMarkedPlayer", -1);
  store.commit("session/setTimer", null);
  store.commit("session/setPhase", 0);
  store.commit("session/setCounts", {});
  store.commit("session/setFinale", null);
  stopFinale();
  ui.sent = "";
  if (store.state.grimoire.isNight) store.commit("toggleNight", false);
  store.commit("session/clearNotes");
  store.commit(
    "session/newGame",
    Math.max(Date.now(), store.state.session.game + 1),
  );
}
