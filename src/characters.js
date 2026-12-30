const UNAWARE = /\byou think you are\b|\byou (do not|don't) know you are\b/i;

export const isUnaware = (role) => UNAWARE.test((role && role.ability) || "");

export function beliefTeams({ ability = "" }) {
  if (/think you are a Townsfolk/i.test(ability)) return ["townsfolk"];
  if (/think you are an? Demon/i.test(ability)) return ["demon"];
  if (/think you are a good/i.test(ability)) return ["townsfolk", "outsider"];
  return null;
}

export const handOut = (players) =>
  players.map(({ id, role }) => `${id}:${role.id || ""}`).join();
