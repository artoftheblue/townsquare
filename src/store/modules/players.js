const NEWPLAYER = {
  name: "",
  id: "",
  connected: false,
  role: {},
  alignment: "",
  reminders: [],
  isVoteless: false,
  hasTwoVotes: false,
  hasResponded: {},
  isDead: false,
  handRaised: false,
  pronouns: "",
};

const state = () => ({
  players: [],
});

const getters = {
  alive({ players }) {
    return players.filter((player) => !player.isDead).length;
  },
  nonTravellers({ players }) {
    const nonTravellers = players.filter(
      (player) => player.role.team !== "traveller",
    );
    return Math.min(nonTravellers.length, 15);
  },
  // calculate a Map of player => night order
  nightOrder({ players }, getters, { npcs }, { nightPosition }) {
    const order = (night) => {
      const acting = new Map();
      [...players.map(({ role }) => role), ...npcs].forEach((role) => {
        const position = nightPosition(role, night);
        if (position) acting.set(role.id, position);
      });
      const ids = [...acting.keys()];
      return ids.sort((a, b) => acting.get(a) - acting.get(b));
    };
    const firstNight = order("firstNight");
    const otherNight = order("otherNight");
    const places = ({ id }) => ({
      first: firstNight.indexOf(id) + 1,
      other: otherNight.indexOf(id) + 1,
    });
    return new Map([
      ...players.map((player) => [player, places(player.role)]),
      ...npcs.map((role) => [role, places(role)]),
    ]);
  },
};

const actions = {
  randomize({ state, commit }) {
    const order = state.players
      .map((_, index) => [Math.random(), index])
      .sort((a, b) => a[0] - b[0])
      .map(([, index]) => index);
    commit("reorder", order);
  },
  clearRoles({ state, commit, rootState }) {
    let players;
    if (rootState.session.isSpectator) {
      players = state.players.map((player) => {
        if (player.role.team !== "traveller") {
          player.role = {};
        }
        player.alignment = "";
        player.reminders = [];
        return player;
      });
    } else {
      players = state.players.map(({ name, id, pronouns, connected }) => ({
        ...NEWPLAYER,
        name,
        id,
        pronouns,
        connected,
      }));
    }
    commit("session/setGrimoireSent", false, { root: true });
    commit("set", players);
    commit("setBluff", undefined, { root: true });
  },
};

const mutations = {
  clear(state) {
    state.players = [];
  },
  set(state, players = []) {
    state.players = players;
  },
  /**
  The update mutation also has a property for isFromSockets
  this property can be added to payload object for any mutations
  then can be used to prevent infinite loops when a property is
  able to be set from multiple different sessions on websockets.
  An example of this is in the sendPlayerPronouns and _updatePlayerPronouns
  in socket.js.
   */
  update(state, { player, property, value }) {
    const index = state.players.indexOf(player);
    if (index >= 0) {
      state.players[index][property] = value;
      const player = state.players[index];
      if (property === "role" && !(value && value.id)) player.alignment = "";
      if (property === "id" && !value) player.connected = false;
    }
  },
  add(state, name) {
    state.players.push({
      ...NEWPLAYER,
      name,
    });
  },
  remove(state, index) {
    state.players.splice(index, 1);
  },
  reorder(state, order) {
    state.players = order.map((index) => state.players[index]);
  },
  swap(state, [from, to]) {
    [state.players[from], state.players[to]] = [
      state.players[to],
      state.players[from],
    ];
    // hack: "modify" the array so that Vue notices something changed
    state.players.splice(0, 0);
  },
  move(state, [from, to]) {
    state.players.splice(to, 0, state.players.splice(from, 1)[0]);
  },
};

export default {
  namespaced: true,
  state,
  getters,
  actions,
  mutations,
};
