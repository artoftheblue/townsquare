let lastKey = 0;

const entry = ({ name = "", id = "" }, text = "") => ({
  key: ++lastKey,
  name,
  id,
  text,
});

export const loadNotes = (saved) =>
  saved.map((note) => entry(note, String(note.text || "")));

export function alignNotes(notes, players) {
  const free = new Set(notes.keys());
  const aligned = players.map(() => null);
  const pair = (isSame) =>
    players.forEach((player, seat) => {
      if (aligned[seat]) return;
      const from = [seat, ...free].find(
        (index) => free.has(index) && isSame(notes[index], player, index, seat),
      );
      if (from === undefined) return;
      free.delete(from);
      aligned[seat] = { ...notes[from], name: player.name, id: player.id };
    });
  pair(
    (note, { name, id }) => name && id && note.name === name && note.id === id,
  );
  pair((note, { name }) => name && note.name === name);
  pair((note, { id }) => id && note.id === id);
  pair((note, player, index, seat) => index === seat);
  if (notes.length === players.length) pair(() => true);
  return aligned.map((note, seat) => note || entry(players[seat]));
}

export default (store) => {
  const { session, players } = store.state;
  const save = (notes) => store.commit("session/setSeatNotes", notes);
  const align = () => save(alignNotes(session.seatNotes, players.players));

  if (players.players.length) align();

  store.subscribe(({ type, payload }) => {
    const notes = [...session.seatNotes];
    switch (type) {
      case "players/swap":
        [notes[payload[0]], notes[payload[1]]] = [
          notes[payload[1]],
          notes[payload[0]],
        ];
        save(notes);
        break;
      case "players/move":
        notes.splice(payload[1], 0, notes.splice(payload[0], 1)[0]);
        save(notes);
        break;
      case "players/remove":
        notes.splice(payload, 1);
        save(notes);
        break;
      case "players/update":
        if (["name", "id"].includes(payload.property)) align();
        break;
      case "players/add":
      case "players/set":
      case "players/clear":
        align();
        break;
    }
  });
};
