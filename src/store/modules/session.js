import { seatName } from "../../seats.js";

/**
 * Handle a vote request.
 * If the vote is from a seat that is already locked, ignore it.
 * @param state session state
 * @param index seat of the player in the circle
 * @param vote number of votes
 */
const handleVote = (state, [index, vote]) => {
  if (!state.nomination) return;
  state.votes = [...state.votes];
  state.votes[index] =
    vote === undefined ? (state.votes[index] ? 0 : 1) : Number(vote) || 0;
};

const state = () => ({
  sessionId: "",
  isHostHere: false,
  isSpectator: true,
  isWatching: false,
  isGrimoireSent: false,
  spectators: "watch",
  witnesses: [],
  isReconnecting: false,
  isWaitingForHost: false,
  playerCount: 0,
  ping: 0,
  playerId: "",
  playerSecret: "",
  claimedSeat: -1,
  nomination: false,
  votes: [],
  lockedVote: 0,
  votingSpeed: 3000,
  isVoteInProgress: false,
  voteHistory: [],
  markedPlayer: -1,
  isVoteHistoryAllowed: true,
  isRolesDistributed: false,
  isVoteWatchingAllowed: true,
  isTwoVotesEnabled: false,
  timer: null,
  phase: 0,
  counts: {},
  finale: null,
  game: 0,
  notes: "",
  noteTabs: [],
  noteSeats: [],
  inbox: [],
  outbox: [],
});

const getters = {};

const actions = {};

// mutations helper functions
const set = (key) => (state, val) => {
  state[key] = val;
};

const mutations = {
  setPlayerId: set("playerId"),
  setPlayerSecret: set("playerSecret"),
  setSpectator: set("isSpectator"),
  setWatching: set("isWatching"),
  setGrimoireSent(state, isSent) {
    state.isGrimoireSent = isSent;
    if (!isSent) state.witnesses = [];
  },
  setSpectators: set("spectators"),
  addWitnesses(state, ids) {
    state.witnesses = [...new Set([...state.witnesses, ...ids])];
  },
  setHostHere: set("isHostHere"),
  askToHost() {},
  setReconnecting: set("isReconnecting"),
  setWaitingForHost: set("isWaitingForHost"),
  setPlayerCount: set("playerCount"),
  setPing: set("ping"),
  setVotingSpeed: set("votingSpeed"),
  setVoteInProgress: set("isVoteInProgress"),
  setMarkedPlayer: set("markedPlayer"),
  setNomination: set("nomination"),
  setVoteHistoryAllowed: set("isVoteHistoryAllowed"),
  setVoteWatchingAllowed: set("isVoteWatchingAllowed"),
  setTwoVotesEnabled: set("isTwoVotesEnabled"),
  claimSeat: set("claimedSeat"),
  distributeRoles: set("isRolesDistributed"),
  setTimer: set("timer"),
  setPhase: set("phase"),
  setCounts(state, counts) {
    state.counts = counts || {};
  },
  setFinale: set("finale"),
  announceFinale() {},
  newGame: set("game"),
  setNotes: set("notes"),
  setNoteTabs: set("noteTabs"),
  arrangeNotes(state, { noteSeats, noteTabs }) {
    state.noteSeats = noteSeats;
    state.noteTabs = noteTabs;
  },
  clearNotes(state) {
    state.notes = "";
    state.noteTabs = [];
  },
  setInbox: set("inbox"),
  receiveMessage(state, message) {
    if (state.inbox.some(({ id }) => id === message.id)) return;
    state.inbox = [...state.inbox, { ...message, seen: false }];
  },
  markMessageSeen(state, id) {
    state.inbox = state.inbox.map((message) =>
      message.id === id ? { ...message, seen: true } : message,
    );
  },
  sendMessage(state, { to, message }) {
    state.outbox = [...state.outbox, { ...message, to, seen: false }];
  },
  messageRead(state, id) {
    state.outbox = state.outbox.map((message) =>
      message.id === id ? { ...message, seen: true } : message,
    );
  },
  setSessionId(state, sessionId) {
    state.sessionId = sessionId
      .toLocaleLowerCase()
      .replace(/[^0-9a-z]/g, "")
      .substr(0, 10);
  },
  nomination(
    state,
    { nomination, votes, votingSpeed, lockedVote, isVoteInProgress } = {},
  ) {
    state.nomination = nomination || false;
    state.votes = votes || [];
    state.votingSpeed = votingSpeed || state.votingSpeed;
    state.lockedVote = lockedVote || 0;
    state.isVoteInProgress = isVoteInProgress || false;
  },
  /**
   * Create an entry in the vote history log. Requires current player array because it might change later in the game.
   * Only stores votes that were completed.
   * @param state
   * @param players
   */
  addHistory(state, players) {
    const isHidden =
      !state.isVoteHistoryAllowed || !state.isVoteWatchingAllowed;
    if (isHidden && state.isSpectator) return;
    if (!state.nomination || state.lockedVote <= players.length) return;
    const isExile = players[state.nomination[1]].role.team === "traveller";
    const votes = players.flatMap((player, index) =>
      Array(Number(state.votes[index]) || 0).fill(seatName(player, index)),
    );
    state.voteHistory.push({
      timestamp: new Date(),
      nominator: seatName(players[state.nomination[0]], state.nomination[0]),
      nominee: seatName(players[state.nomination[1]], state.nomination[1]),
      type: isExile ? "Exile" : "Execution",
      majority: Math.ceil(
        players.filter((player) => !player.isDead || isExile).length / 2,
      ),
      votes,
    });
  },
  clearVoteHistory(state) {
    state.voteHistory = [];
  },
  /**
   * Store a vote with and without syncing it to the live session.
   * This is necessary in order to prevent infinite voting loops.
   * @param state
   * @param vote
   */
  vote: handleVote,
  voteSync: handleVote,
  lockVote(state, lock) {
    state.lockedVote = lock !== undefined ? lock : state.lockedVote + 1;
  },
};

export default {
  namespaced: true,
  state,
  getters,
  actions,
  mutations,
};
