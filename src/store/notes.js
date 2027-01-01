import { seatName } from "../seats.js";

let lastKey = 0;

const newSeat = ({ name = "", id = "" }) => ({ key: ++lastKey, name, id });

export const newTab = (
  title,
  { seat = null, phase = null, isLost = false, text = "" } = {},
) => ({
  key: ++lastKey,
  title,
  seat,
  phase,
  isLost,
  text,
});

export const seatIndex = (seats, seat) =>
  seats.findIndex(({ key }) => key === seat);

export const packNotes = ({ noteSeats, noteTabs }) => ({
  seats: noteSeats.map(({ name, id }) => ({ name, id })),
  tabs: noteTabs.map(({ title, seat, phase, isLost, text }) => ({
    title,
    seat: seatIndex(noteSeats, seat),
    phase,
    isLost,
    text,
  })),
});

export function unpackNotes({ seats, tabs }) {
  const noteSeats = seats.map(newSeat);
  const noteTabs = tabs.map(({ title, seat, phase, isLost, text }) =>
    newTab(title, {
      seat: noteSeats[seat] ? noteSeats[seat].key : null,
      phase,
      isLost,
      text,
    }),
  );
  return { noteSeats, noteTabs };
}

function alignSeats(seats, players) {
  const free = new Set(seats.keys());
  const aligned = players.map(() => null);
  const pair = (isSame) =>
    players.forEach((player, place) => {
      if (aligned[place]) return;
      const from = [place, ...free].find(
        (index) =>
          free.has(index) && isSame(seats[index], player, index === place),
      );
      if (from === undefined) return;
      free.delete(from);
      aligned[place] = {
        key: seats[from].key,
        name: player.name,
        id: player.id,
      };
    });
  pair(
    (seat, { name, id }) => name && id && seat.name === name && seat.id === id,
  );
  pair((seat, { name }) => name && seat.name === name);
  pair((seat, { id }) => id && seat.id === id);
  pair((seat, player, isHere) => isHere);
  if (seats.length === players.length) pair(() => true);
  return aligned.map((seat, place) => seat || newSeat(players[place]));
}

export function arrangeNotes(store, { noteSeats, noteTabs }) {
  const { players } = store.state.players;
  const seats = alignSeats(noteSeats, players);
  const taken = new Set(noteTabs.map(({ seat }) => seat));
  store.commit("session/arrangeNotes", {
    noteSeats: seats,
    noteTabs: noteTabs.map((tab) => {
      const index = seatIndex(seats, tab.seat);
      if (index >= 0) {
        return { ...tab, title: seatName(players[index], index) };
      }
      if (tab.seat) return { ...tab, seat: null, isLost: true };
      const back = players.findIndex(
        ({ name }, place) =>
          tab.isLost && name === tab.title && !taken.has(seats[place].key),
      );
      if (back < 0) return tab;
      const { key: seat } = seats[back];
      taken.add(seat);
      return { ...tab, seat, isLost: false };
    }),
  });
}

export default (store) => {
  const { session, players } = store.state;
  const arrange = (noteSeats = session.noteSeats) =>
    arrangeNotes(store, { noteSeats, noteTabs: session.noteTabs });

  if (players.players.length) arrange();

  store.subscribe(({ type, payload }) => {
    const seats = [...session.noteSeats];
    switch (type) {
      case "players/reorder":
        arrange(payload.map((index) => seats[index]));
        break;
      case "players/swap": {
        const [from, to] = payload;
        [seats[from], seats[to]] = [seats[to], seats[from]];
        arrange(seats);
        break;
      }
      case "players/move":
        seats.splice(payload[1], 0, seats.splice(payload[0], 1)[0]);
        arrange(seats);
        break;
      case "players/remove":
        seats.splice(payload, 1);
        arrange(seats);
        break;
      case "players/update":
        if (["name", "id"].includes(payload.property)) arrange();
        break;
      case "players/add":
      case "players/set":
      case "players/clear":
        arrange();
        break;
    }
  });
};
