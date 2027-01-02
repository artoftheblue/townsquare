export const shortcuts = [
  {
    title: "Game",
    keys: [
      ["M", "Menu"],
      ["J", "Join the game", "offline"],
      ["H", "Be the Storyteller", "guest"],
      ["G", "Show or hide the grimoire"],
      ["S", "Next day or night", "storyteller"],
      ["Shift S", "Previous day or night", "storyteller"],
      ["T", "Timer", "storyteller"],
      ["B", "Timer in the middle", "storyteller"],
      ["W", "Notes"],
      ["I", "Messages from the Storyteller", "player"],
      ["Space", "Raise or lower your hand", "player"],
      ["V", "Vote history"],
      ["P", "Announce the winner", "storyteller"],
    ],
  },
  {
    title: "Players and characters",
    keys: [
      ["A", "Add a player", "storyteller"],
      ["E", "Choose the script", "storyteller"],
      ["C", "Choose and assign characters", "storyteller"],
      ["D", "Send characters to everyone", "storyteller"],
      ["F", "Add Fabled or Loric", "storyteller"],
      ["R", "Character reference"],
      ["N", "Night order sheet"],
      ["O", "Night order on tokens", "storyteller"],
    ],
  },
  {
    title: "During a vote",
    keys: [
      ["U", "Hand up", "player"],
      ["D", "Hand down", "player"],
      ["Space", "Start or pause", "storyteller"],
      ["K", "Mark for execution", "storyteller"],
      ["X", "Close the vote", "storyteller"],
    ],
  },
  {
    title: "Other",
    keys: [
      ["Q", "Sounds"],
      ["?", "Keyboard shortcuts"],
      ["Esc", "Close"],
    ],
  },
];

export const keyOf = ({ key, code = "" }) => {
  const letter = code.match(/^Key([A-Z])$/);
  if (letter && !/^[a-z]$/i.test(key)) return letter[1].toLowerCase();
  if (code === "Space") return "space";
  return key.toLowerCase();
};
