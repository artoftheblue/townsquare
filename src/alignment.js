const TEAM_SIDES = {
  townsfolk: "good",
  outsider: "good",
  minion: "evil",
  demon: "evil",
};

const naturalSide = (role) => (role && TEAM_SIDES[role.team]) || "";

export const sideOf = ({ role, alignment }) => alignment || naturalSide(role);

export const changedSide = ({ role, alignment }) =>
  alignment && role.id && alignment !== naturalSide(role) ? alignment : "";

export const imageIndex = (role, alignment) => {
  if (!alignment || alignment === naturalSide(role)) return 0;
  return naturalSide(role) || alignment === "good" ? 1 : 2;
};

export const overrideFor = ({ role }, side) =>
  side === naturalSide(role) ? "" : side;
