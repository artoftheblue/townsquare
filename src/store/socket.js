import { isInThisTab, keepHosting, stopHosting } from "./hosting.js";
import { arrangeNotes } from "./notes.js";
import { hostKey, partySession, resolveRelay, sitePath } from "./relay.js";
import { answerDialog, askConfirm, noDialog, tell, toast, ui } from "../ui.js";
import { toWire, fromWire } from "../timer.js";
import { newMessage } from "../messages.js";
import { seatName } from "../seats.js";
import { receiveFinale, stopFinale } from "../finale.js";
import { changedSide } from "../alignment.js";
import { isUnaware } from "../characters.js";
import { readGrimoire, showGrimoire, spectatorsOf } from "../spectators.js";
import { needsIdentity, newIdentity } from "../identity.js";

const HOST_SETTLED = 5000;

class LiveSession {
  constructor(store) {
    this._wss = null;
    this._fixedRelay = false;
    this._failures = 0;
    this._attempt = 0;
    this._socket = null;
    this._isSpectator = true;
    this._gamestate = [];
    this._store = store;
    this._pingInterval = 30 * 1000; // 30 seconds between pings
    this._pingTimer = null;
    this._reconnectTimer = null;
    this._players = {}; // map of players connected to a session
    this._hosted = false;
    this._hostRejections = 0;
    this._pings = {}; // map of player IDs to ping
    this._hostHeard = 0;
    this._isAsking = false;
    this._asks = new Set();
    this._lastAsks = {};
    this._met = new Set();
    this._watchers = new Set();
    this._grimoireTimer = null;
    this._isHosting = false;
    // reconnect to previous session
    if (this._store.state.session.sessionId) {
      this.connect(this._store.state.session.sessionId);
    }
  }

  /**
   * Open a new session for the passed channel.
   * @param channel
   * @private
   */
  async _open(channel) {
    this.disconnect();
    const attempt = ++this._attempt;
    if (this._failures > 0) {
      this._store.commit("session/setReconnecting", true);
    }
    let found = true;
    if (!this._wss || (!this._fixedRelay && this._failures > 0)) {
      try {
        const { url, fixed } = await resolveRelay();
        this._wss = url;
        this._fixedRelay = fixed;
      } catch (e) {
        console.warn("could not look up the host relay", e);
        found = false;
      }
    }
    if (
      attempt !== this._attempt ||
      this._store.state.session.sessionId !== channel
    ) {
      return;
    }
    this._store.commit("session/setWaitingForHost", !this._wss && found);
    if (!this._wss) {
      this._retry(channel);
      return;
    }
    const { playerId, playerSecret: secret } = this._store.state.session;
    const socket = new WebSocket(
      this._wss +
        (this._isSpectator
          ? `${secret ? `${secret}/` : ""}${channel}/${playerId}`
          : `${hostKey()}/${channel}/host`),
    );
    this._socket = socket;
    setTimeout(
      () => {
        if (this._socket !== socket || socket.readyState !== 0) return;
        this._socket = null;
        socket.close();
        this._retry(channel);
      },
      5000 + 2500 * Math.min(this._failures, 6),
    );
    socket.addEventListener("message", (event) => {
      if (this._socket === socket) this._handleMessage(event);
    });
    socket.onopen = () => {
      if (this._socket !== socket) return;
      this._failures = 0;
      if (!this._isSpectator) {
        setTimeout(() => {
          if (this._socket !== socket) return;
          this._hosted = true;
          this._hostRejections = 0;
        }, 1500);
      }
      this._store.commit("session/setReconnecting", false);
      this._onOpen();
    };
    socket.onclose = (err) => {
      if (this._socket !== socket) return;
      this._socket = null;
      clearInterval(this._pingTimer);
      this._pingTimer = null;
      if (err.code !== 1000) {
        this._retry(channel);
      } else if (!this._isSpectator && /already has a host/.test(err.reason)) {
        this._handleHostTaken(err.reason);
      } else {
        this._store.commit("session/setSpectator", true);
        this._store.commit("session/setSessionId", "");
        if (err.reason) tell(err.reason);
      }
    };
  }

  async _handleHostTaken(reason) {
    if (this._hosted && this._hostRejections < 5) {
      this._hostRejections++;
      this._retry(this._store.state.session.sessionId);
      return;
    }
    this._stepDown();
    if (/away/.test(reason)) {
      tell("The Storyteller lost their connection", {
        message: "Their place is kept for 2 minutes.",
      });
      return;
    }
    const ask = await askConfirm("Someone else is the Storyteller", {
      confirm: "Ask to take over",
      cancel: "Join as a player",
    });
    if (ask) this.askToHost(true);
  }

  _stepDown() {
    this._stopHosting();
    ui.compose = null;
    this._store.commit("session/setSpectator", true);
    this._store.commit("toggleGrimoire", false);
    this._store.commit(
      "session/setSessionId",
      this._store.state.session.sessionId,
    );
  }

  _becomeHost(isApproved = false) {
    this._hosted = isApproved;
    this._hostRejections = 0;
    this._store.commit("session/setWatching", false);
    this._store.commit("session/setSpectator", false);
    this._store.commit(
      "session/setSessionId",
      this._store.state.session.sessionId,
    );
  }

  async askToHost(isTaken = this._store.state.session.isHostHere) {
    const { sessionId, playerId } = this._store.state.session;
    if (!sessionId || !this._isSpectator || this._isAsking) return;
    if (!isTaken) {
      this._becomeHost();
      return;
    }
    this._isAsking = true;
    const at = Date.now();
    const ask = () => this._sendDirect("host", "askHost", [playerId, at]);
    ask();
    this._askAgain = setInterval(ask, 1500);
    this._askLimit = setTimeout(() => answerDialog("askHost", "nobody"), 6000);
    const answer = await askConfirm("Waiting for the Storyteller to agree", {
      key: "askHost",
      confirm: "Cancel",
      cancel: "",
    });
    this._endAsking();
    this._isAsking = false;
    if (answer === "yes") {
      this._becomeHost(true);
    } else if (answer === "nobody") {
      this._becomeHost();
    } else if (answer === "no") {
      toast("The Storyteller said no", { kind: "warn" });
    } else {
      this._sendDirect("host", "unaskHost", playerId);
    }
  }

  _endAsking() {
    clearInterval(this._askAgain);
    clearTimeout(this._askLimit);
  }

  _handleAnswer(answer) {
    if (!this._isSpectator) return;
    if (answer === "asked") {
      this._endAsking();
    } else {
      answerDialog("askHost", answer);
    }
  }

  async _handleAskHost([asking, at]) {
    if (this._isSpectator || this._lastAsks[asking] === at) return;
    this._sendDirect(asking, "answerHost", "asked");
    this._lastAsks[asking] = at;
    if (this._asks.has(asking)) return;
    this._asks.add(asking);
    if (this._asks.size > 1) return;
    while (this._asks.size) {
      await noDialog();
      const [id] = this._asks;
      if (!id) return;
      const { players } = this._store.state.players;
      const index = players.findIndex((player) => player.id === id);
      const name = index < 0 ? "Someone" : seatName(players[index], index);
      const agreed = await askConfirm(`${name} wants to be the Storyteller`, {
        key: `handOver ${id}`,
        confirm: "Hand over",
        cancel: "Stay the Storyteller",
        isCareful: true,
      });
      if (!this._asks.delete(id)) continue;
      if (this._isSpectator) {
        this._asks.clear();
        return;
      }
      this._sendDirect(id, "answerHost", agreed ? "yes" : "no");
      if (!agreed) continue;
      this._asks.forEach((other) =>
        this._sendDirect(other, "answerHost", "no"),
      );
      this._asks.clear();
      this._stepDown();
    }
  }

  _handleUnaskHost(id) {
    if (this._asks.delete(id)) answerDialog(`handOver ${id}`, false);
  }

  _retry(channel) {
    this._failures++;
    this._store.commit("session/setReconnecting", true);
    const limit = this._fixedRelay || this._failures > 25 ? 30000 : 12000;
    const delay = Math.min(1000 * 3 ** Math.min(this._failures - 1, 4), limit);
    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = setTimeout(() => this.connect(channel), delay);
  }

  /**
   * Send a message through the socket.
   * @param command
   * @param params
   * @private
   */
  _send(command, params) {
    if (this._socket && this._socket.readyState === 1) {
      this._socket.send(JSON.stringify([command, params]));
    }
  }

  /**
   * Send a message directly to a single playerId, if provided.
   * Otherwise broadcast it.
   * @param playerId player ID or "host", optional
   * @param command
   * @param params
   * @private
   */
  _sendDirect(playerId, command, params) {
    if (playerId) {
      this._send("direct", { [playerId]: [command, params] });
    } else {
      this._send(command, params);
    }
  }

  /**
   * Open event handler for socket.
   * @private
   */
  _onOpen() {
    if (this._isSpectator) {
      this._sendDirect(
        "host",
        "getGamestate",
        this._store.state.session.playerId,
      );
    } else {
      this._hostSince = Date.now();
      this.sendGamestate();
    }
    this._ping();
  }

  /**
   * Send a ping message with player ID and ST flag.
   * @private
   */
  _ping() {
    if (
      this._store.state.session.isHostHere &&
      Date.now() - this._hostHeard > this._pingInterval * 2
    ) {
      this._store.commit("session/setHostHere", false);
    }
    if (this._isHosting) keepHosting();
    this._handlePing();
    this._send("ping", [
      this._isSpectator
        ? this._store.state.session.playerId
        : Object.keys(this._players).length,
      "latency",
    ]);
    clearTimeout(this._pingTimer);
    this._pingTimer = setTimeout(this._ping.bind(this), this._pingInterval);
  }

  /**
   * Handle an incoming socket message.
   * @param data
   * @private
   */
  _handleMessage({ data }) {
    let command, params;
    try {
      [command, params] = JSON.parse(data);
    } catch {
      console.log("unsupported socket message", data);
    }
    if (this._isSpectator && ["gs", "edition", "ping"].includes(command)) {
      this._hostHeard = Date.now();
      if (!this._store.state.session.isHostHere) {
        this._store.commit("session/setHostHere", true);
      }
    }
    switch (command) {
      case "askHost":
        this._handleAskHost(params);
        break;
      case "unaskHost":
        this._handleUnaskHost(params);
        break;
      case "answerHost":
        this._handleAnswer(params);
        break;
      case "getGamestate":
        this.sendGamestate(params);
        break;
      case "edition":
        this._updateEdition(params);
        break;
      case "npcs":
        this._updateNpcs(params);
        break;
      case "gs":
        this._updateGamestate(params);
        break;
      case "clear":
        if (!this._isSpectator) return;
        this._store.dispatch("players/clearRoles");
        break;
      case "player":
        this._updatePlayer(params);
        break;
      case "claim":
        this._updateSeat(params);
        break;
      case "ping":
        this._handlePing(params);
        break;
      case "nomination":
        if (!this._isSpectator) return;
        if (!params) {
          // create vote history record
          this._store.commit(
            "session/addHistory",
            this._store.state.players.players,
          );
        }
        this._store.commit("session/nomination", { nomination: params });
        break;
      case "reorder":
        this._handleReorder(params);
        break;
      case "swap":
        if (!this._isSpectator) return;
        this._store.commit("players/swap", params);
        break;
      case "move":
        if (!this._isSpectator) return;
        this._store.commit("players/move", params);
        break;
      case "remove":
        if (!this._isSpectator) return;
        this._store.commit("players/remove", params);
        break;
      case "marked":
        if (!this._isSpectator) return;
        this._store.commit("session/setMarkedPlayer", params);
        break;
      case "isNight":
        if (!this._isSpectator) return;
        this._store.commit("toggleNight", params);
        break;
      case "isVoteHistoryAllowed":
        if (!this._isSpectator) return;
        this._store.commit("session/setVoteHistoryAllowed", params);
        this._store.commit("session/clearVoteHistory");
        break;
      case "isVoteWatchingAllowed":
        if (!this._isSpectator) return;
        this._store.commit("session/setVoteWatchingAllowed", params);
        break;
      case "votingSpeed":
        if (!this._isSpectator) return;
        this._store.commit("session/setVotingSpeed", params);
        break;
      case "clearVoteHistory":
        if (!this._isSpectator) return;
        this._store.commit("session/clearVoteHistory");
        break;
      case "isVoteInProgress":
        if (!this._isSpectator) return;
        this._store.commit("session/setVoteInProgress", params);
        break;
      case "vote":
        this._handleVote(params);
        break;
      case "lock":
        this._handleLock(params);
        break;
      case "bye":
        this._handleBye(params);
        break;
      case "handRaised":
        this._updateHandRaised(params);
        break;
      case "pronouns":
        this._updatePlayerPronouns(params);
        break;
      case "name":
        this._handleName(params);
        break;
      case "phase":
        if (!this._isSpectator) return;
        this._store.commit("session/setPhase", Number(params) || 0);
        break;
      case "counts":
        if (!this._isSpectator) return;
        this._store.commit("session/setCounts", params);
        break;
      case "newGame":
        if (!this._isSpectator) return;
        this._startNewGame(params);
        break;
      case "finale":
        if (!this._isSpectator || !params) return;
        receiveFinale(this._store, params, { show: true });
        break;
      case "timer":
        if (!this._isSpectator) return;
        this._store.commit("session/setTimer", fromWire(params));
        break;
      case "message":
        if (!this._isSpectator || !params || !params.id) return;
        this._store.commit("session/receiveMessage", params);
        break;
      case "seen":
        this._handleSeen(params);
        break;
      case "watch":
        this._handleWatch(params);
        break;
      case "unwatch":
        this._watchers.delete(params);
        break;
      case "grimoire":
        if (!this._store.state.session.isWatching) return;
        showGrimoire(this._store, params);
        break;
      case "spectators":
        this._updateSpectators(params);
        break;
      case "noSeat":
        if (!this._isSpectator) return;
        toast("Spectators can't take a seat until the next game", {
          kind: "warn",
        });
        break;
    }
  }

  /**
   * Connect to a new live session, either as host or spectator.
   * Set a unique playerId if there isn't one yet (or the previous one is obsolete).
   * @param channel
   */
  async connect(channel) {
    if (needsIdentity(this._store.state.session)) {
      const attempt = ++this._attempt;
      const { id, secret } = await newIdentity();
      if (attempt !== this._attempt) return;
      this._store.commit("session/setPlayerId", id);
      this._store.commit("session/setPlayerSecret", secret);
    }
    this._pings = {};
    this._store.commit("session/setPlayerCount", 0);
    this._store.commit("session/setPing", 0);
    this._store.commit("session/setHostHere", false);
    this._isSpectator = this._store.state.session.isSpectator;
    if (!this._isSpectator && !this._isHosting) this._startHosting();
    this._open(channel);
  }

  _startHosting() {
    this._isHosting = true;
    this._vacate(this._store.state.session.playerId);
    const isOngoing = this._hostHeard || isInThisTab();
    this._met = new Set(
      isOngoing ? this._store.state.players.players.map(({ id }) => id) : [],
    );
    this._watchers = new Set();
    keepHosting();
  }

  _stopHosting() {
    this._isHosting = false;
    this._hosted = false;
    this._hostRejections = 0;
    stopHosting();
  }

  pause() {
    if (this._isHosting) keepHosting();
    this._attempt++;
    clearTimeout(this._reconnectTimer);
    clearTimeout(this._pingTimer);
    const socket = this._socket;
    this._socket = null;
    if (socket) socket.close(4001);
  }

  leave() {
    this._stopHosting();
    this.disconnect();
  }

  /**
   * Close the current session, if any.
   */
  disconnect() {
    this._attempt++;
    this._pings = {};
    this._store.commit("session/setPlayerCount", 0);
    this._store.commit("session/setPing", 0);
    this._store.commit("session/setReconnecting", false);
    this._store.commit("session/setWaitingForHost", false);
    clearTimeout(this._reconnectTimer);
    if (this._socket) {
      if (this._isSpectator) {
        this._sendDirect("host", "bye", this._store.state.session.playerId);
      }
      this._socket.close(1000);
      this._socket = null;
    }
  }

  /**
   * Publish the current gamestate.
   * Optional param to reduce traffic. (send only player data)
   * @param playerId
   * @param isLightweight
   */
  sendGamestate(playerId = "", isLightweight = false) {
    if (this._isSpectator) return;
    this._gamestate = this._store.state.players.players.map((player) => ({
      name: player.name,
      id: player.id,
      connected: player.connected,
      isDead: player.isDead,
      isVoteless: player.isVoteless,
      hasTwoVotes: player.hasTwoVotes,
      handRaised: player.handRaised,
      pronouns: player.pronouns,
      ...(player.role && player.role.team === "traveller"
        ? { roleId: player.role.id }
        : {}),
    }));
    if (isLightweight) {
      this._sendDirect(playerId, "gs", {
        gamestate: this._gamestate,
        isLightweight,
      });
    } else {
      const { session, grimoire, npcs } = this._store.state;
      this.sendEdition(playerId);
      this._sendDirect(playerId, "gs", {
        gamestate: this._gamestate,
        isNight: grimoire.isNight,
        isVoteHistoryAllowed: session.isVoteHistoryAllowed,
        isVoteWatchingAllowed: session.isVoteWatchingAllowed,
        nomination: session.nomination,
        votingSpeed: session.votingSpeed,
        lockedVote: session.lockedVote,
        isVoteInProgress: session.isVoteInProgress,
        markedPlayer: session.markedPlayer,
        timer: toWire(session.timer),
        phase: session.phase,
        counts: session.counts,
        spectators: session.spectators,
        finale: session.finale,
        game: session.game,
        npcs: npcs.map((f) => (f.isCustom ? f : { id: f.id })),
        ...(session.nomination ? { votes: session.votes } : {}),
      });
    }
  }

  /**
   * Update the gamestate based on incoming data.
   * @param data
   * @private
   */
  _updateGamestate(data) {
    if (!this._isSpectator) return;
    const {
      gamestate,
      isLightweight,
      isNight,
      isVoteHistoryAllowed,
      isVoteWatchingAllowed,
      nomination,
      votingSpeed,
      votes,
      lockedVote,
      isVoteInProgress,
      markedPlayer,
      timer,
      phase,
      counts,
      spectators,
      finale,
      game,
      npcs,
    } = data;
    if (game > this._store.state.session.game) this._startNewGame(game);
    const players = this._store.state.players.players;
    const { noteSeats, noteTabs } = this._store.state.session;
    // adjust number of players
    if (players.length < gamestate.length) {
      for (let x = players.length; x < gamestate.length; x++) {
        this._store.commit("players/add", gamestate[x].name);
      }
    } else if (players.length > gamestate.length) {
      for (let x = players.length; x > gamestate.length; x--) {
        this._store.commit("players/remove", x - 1);
      }
    }
    // update status for each player
    gamestate.forEach((state, x) => {
      const player = players[x];
      const { roleId } = state;
      // update relevant properties
      [
        "name",
        "id",
        "connected",
        "isDead",
        "isVoteless",
        "hasTwoVotes",
        "handRaised",
        "pronouns",
      ].forEach((property) => {
        const value = state[property];
        if (player[property] !== value) {
          this._store.commit("players/update", { player, property, value });
        }
      });
      // roles are special, because of travellers
      if (roleId && player.role.id !== roleId) {
        const role =
          this._store.state.roles.get(roleId) ||
          this._store.getters.rolesJSONbyId.get(roleId);
        if (role) {
          this._store.commit("players/update", {
            player,
            property: "role",
            value: role,
          });
        }
      } else if (!roleId && player.role.team === "traveller") {
        this._store.commit("players/update", {
          player,
          property: "role",
          value: {},
        });
      }
    });
    arrangeNotes(this._store, { noteSeats, noteTabs });
    if (!isLightweight) {
      this._updateSpectators(spectators);
      if (this._store.state.session.isWatching) this.watch();
      this._store.commit("toggleNight", !!isNight);
      this._store.commit("session/setVoteHistoryAllowed", isVoteHistoryAllowed);
      this._store.commit(
        "session/setVoteWatchingAllowed",
        isVoteWatchingAllowed !== false,
      );
      this._store.commit("session/nomination", {
        nomination,
        votes,
        votingSpeed,
        lockedVote,
        isVoteInProgress,
      });
      this._store.commit("session/setMarkedPlayer", markedPlayer);
      this._store.commit("session/setTimer", fromWire(timer || null));
      this._store.commit("session/setPhase", phase || 0);
      this._store.commit("session/setCounts", counts);
      receiveFinale(this._store, finale || null);
      this._store.commit("setNpcs", {
        npcs: (npcs || []).map(
          (f) => this._store.state.otherNpcs.get(f.id) || f,
        ),
      });
    }
  }

  /**
   * Publish a grimoire clear event. ST only
   */
  sendClear() {
    if (this._isSpectator) return;
    this._send("clear");
  }

  /**
   * Publish an edition update. ST only
   * @param playerId
   */
  sendEdition(playerId = "") {
    if (this._isSpectator) return;
    const { edition } = this._store.state;
    let roles;
    if (!edition.isOfficial) {
      roles = this._store.getters.customRolesStripped;
    }
    this._sendDirect(playerId, "edition", {
      edition: edition.isOfficial ? { id: edition.id } : edition,
      ...(roles ? { roles } : {}),
    });
  }

  /**
   * Update edition and roles for custom editions.
   * @param edition
   * @param roles
   * @private
   */
  _updateEdition({ edition, roles }) {
    if (!this._isSpectator) return;
    this._store.commit("setEdition", edition);
    if (roles) {
      this._store.commit("setCustomRoles", roles);
      const missing = roles
        .map(({ id }) => id)
        .filter(
          (id) =>
            id &&
            !this._store.state.roles.get(id) &&
            !this._store.state.otherNpcs.get(id),
        );
      if (missing.length) {
        tell("Load the custom script first", {
          message: `This session uses characters you don't have: ${missing.join(
            ", ",
          )}. Load the script, then join again.`,
        });
        this.disconnect();
        this._store.commit("toggleModal", "edition");
      }
    }
  }

  /**
   * Publish an npc update. ST only
   */
  sendNpcs() {
    if (this._isSpectator) return;
    this._send(
      "npcs",
      this._store.state.npcs.map((f) => (f.isCustom ? f : { id: f.id })),
    );
  }

  /**
   * Update npc roles.
   * @param npcs
   * @private
   */
  _updateNpcs(npcs) {
    if (!this._isSpectator) return;
    this._store.commit("setNpcs", {
      npcs: npcs.map((f) => this._store.state.otherNpcs.get(f.id) || f),
    });
  }

  /**
   * Publish a player update.
   * @param player
   * @param property
   * @param value
   */
  sendPlayer({ player, property, value }) {
    if (this._isSpectator) return;
    if (["reminders", "alignment", "hasResponded"].includes(property)) return;
    const index = this._store.state.players.players.indexOf(player);
    if (property === "role") {
      if (!this._gamestate[index]) return;
      if (value.team && value.team === "traveller") {
        // update local gamestate to remember this player as a traveller
        this._gamestate[index].roleId = value.id;
        this._send("player", {
          index,
          property,
          value: value.id,
        });
      } else if (this._gamestate[index].roleId) {
        // player was previously a traveller
        delete this._gamestate[index].roleId;
        this._send("player", { index, property, value: "" });
      }
    } else {
      this._send("player", { index, property, value });
    }
  }

  /**
   * Update a player based on incoming data. Player only.
   * @param index
   * @param property
   * @param value
   * @private
   */
  _updatePlayer({ index, property, value, alignment }) {
    if (!this._isSpectator) return;
    const player = this._store.state.players.players[index];
    if (!player) return;
    // special case where a player stops being a traveller
    if (property === "role") {
      if (!value && player.role.team === "traveller") {
        // reset to an unknown role
        this._store.commit("players/update", {
          player,
          property: "role",
          value: {},
        });
      } else {
        // load role, first from session, the global, then fail gracefully
        const role =
          this._store.state.roles.get(value) ||
          this._store.getters.rolesJSONbyId.get(value) ||
          {};
        this._store.commit("players/update", {
          player,
          property: "role",
          value: role,
        });
      }
      if (alignment !== undefined) {
        this._store.commit("players/update", {
          player,
          property: "alignment",
          value: alignment,
        });
      }
    } else {
      this._store.commit("players/update", {
        player,
        property,
        value,
        isFromSockets: true,
      });
    }
  }

  sendPlayerName({ player, value, isFromSockets }) {
    if (!this._isSpectator) {
      this.sendPlayer({ player, property: "name", value });
      return;
    }
    if (isFromSockets) return;
    const index = this._store.state.players.players.indexOf(player);
    this._sendDirect("host", "name", [
      index,
      value,
      this._store.state.session.playerId,
    ]);
  }

  _handleName([index, value, playerId] = []) {
    if (this._isSpectator || typeof value !== "string") return;
    const player = this._store.state.players.players[index];
    if (!player || !playerId || player.id !== playerId) return;
    this._store.commit("players/update", {
      player,
      property: "name",
      value: value.trim(),
    });
  }

  /**
   * Send a hand raised update
   * @param player
   * @param value
   * @param isFromSockets
   */
  sendHandRaised({ player, value, isFromSockets }) {
    //send hand raised only for the seated player or storyteller
    //Do not re-send for an update that was recieved from the sockets layer
    if (
      isFromSockets ||
      (this._isSpectator && this._store.state.session.playerId !== player.id)
    )
      return;
    const index = this._store.state.players.players.indexOf(player);
    this._send("handRaised", [index, value]);
  }

  /**
   * Publish a player pronouns update
   * @param player
   * @param value
   * @param isFromSockets
   */
  sendPlayerPronouns({ player, value, isFromSockets }) {
    //send pronoun only for the seated player or storyteller
    //Do not re-send pronoun data for an update that was recieved from the sockets layer
    if (
      isFromSockets ||
      (this._isSpectator && this._store.state.session.playerId !== player.id)
    )
      return;
    const index = this._store.state.players.players.indexOf(player);
    this._send("pronouns", [index, value]);
  }

  /**
   * Update raised hands based on incoming data.
   * @param index
   * @param value
   * @private
   */
  _updateHandRaised([index, value]) {
    const player = this._store.state.players.players[index];
    if (!player) return;
    this._store.commit("players/update", {
      player,
      property: "handRaised",
      value: !!value,
      isFromSockets: true,
    });
  }

  /**
   * Update a pronouns based on incoming data.
   * @param index
   * @param value
   * @private
   */
  _updatePlayerPronouns([index, value]) {
    const player = this._store.state.players.players[index];

    this._store.commit("players/update", {
      player,
      property: "pronouns",
      value,
      isFromSockets: true,
    });
  }

  /**
   * Handle a ping message by another player / storyteller
   * @param playerIdOrCount
   * @param latency
   * @private
   */
  _handlePing([playerIdOrCount = 0, latency] = []) {
    const now = new Date().getTime();
    if (!this._isSpectator) {
      // remove players that haven't sent a ping in twice the timespan
      for (let player in this._players) {
        if (now - this._players[player] > this._pingInterval * 2) {
          delete this._players[player];
          delete this._pings[player];
        }
      }
      const settled = now - (this._hostSince || 0) > this._pingInterval * 2;
      this._store.state.players.players.forEach((player) => {
        const { id, connected } = player;
        if (!id) return;
        const isHere = id === playerIdOrCount || !!this._players[id];
        if (!isHere && !settled) return;
        if (!isHere && !this._met.has(id)) {
          this._store.commit("players/update", {
            player,
            property: "id",
            value: "",
          });
        } else if (connected !== isHere) {
          this._store.commit("players/update", {
            player,
            property: "connected",
            value: isHere,
          });
        }
      });
      // store new player data
      if (playerIdOrCount) {
        this._players[playerIdOrCount] = now;
        this._met.add(playerIdOrCount);
        const ping = parseInt(latency, 10);
        if (ping && ping > 0 && ping < 30 * 1000) {
          // ping to Players
          this._pings[playerIdOrCount] = ping;
          const pings = Object.values(this._pings);
          this._store.commit(
            "session/setPing",
            Math.round(pings.reduce((a, b) => a + b, 0) / pings.length),
          );
        }
      }
    } else if (latency) {
      // ping to ST
      this._store.commit("session/setPing", parseInt(latency, 10));
    }
    // update player count
    if (!this._isSpectator || playerIdOrCount) {
      this._store.commit(
        "session/setPlayerCount",
        this._isSpectator ? playerIdOrCount : Object.keys(this._players).length,
      );
    }
  }

  /**
   * Handle a player leaving the sessions. ST only
   * @param playerId
   * @private
   */
  _handleBye(playerId) {
    if (this._isSpectator) return;
    delete this._players[playerId];
    this._watchers.delete(playerId);
    this._vacate(playerId);
    this._store.commit(
      "session/setPlayerCount",
      Object.keys(this._players).length,
    );
  }

  _vacate(playerId) {
    const { players } = this._store.state.players;
    const player = players.find(({ id }) => id === playerId);
    if (!player) return;
    this._store.commit("players/update", { player, property: "id", value: "" });
  }

  /**
   * Claim a seat, needs to be confirmed by the Storyteller.
   * Seats already occupied or reserved can't be claimed.
   * @param seat either -1 to vacate or the index of the seat claimed
   */
  claimSeat(seat) {
    if (!this._isSpectator) return;
    const players = this._store.state.players.players;
    if (players.length > seat && (seat < 0 || !players[seat].id)) {
      this._send("claim", [seat, this._store.state.session.playerId]);
    }
  }

  /**
   * Update a player id associated with that seat.
   * @param index seat index or -1
   * @param value playerId to add / remove
   * @private
   */
  _updateSeat([index, value]) {
    if (this._isSpectator) return;
    const { players } = this._store.state.players;
    const player = players[index];
    // a seat that is occupied or reserved stays with its player
    if (index >= 0 && (!player || (player.id && player.id !== value))) return;
    const { witnesses, spectators } = this._store.state.session;
    if (index >= 0 && spectators !== "play" && witnesses.includes(value)) {
      this._sendDirect(value, "noSeat", true);
      return;
    }
    if (!player || !player.id) this._vacate(value);
    if (player) {
      this._store.commit("players/update", { player, property: "id", value });
      this._store.commit("players/update", {
        player,
        property: "connected",
        value: true,
      });
    }
    // update player session list as if this was a ping
    this._handlePing([value, 0]);
  }

  watch() {
    if (!this._isSpectator) return;
    const { isWatching, playerId } = this._store.state.session;
    this._sendDirect("host", isWatching ? "watch" : "unwatch", playerId);
  }

  sendSpectators() {
    if (this._isSpectator) return;
    const { spectators } = this._store.state.session;
    if (spectators === "blocked") this._watchers.clear();
    this._send("spectators", spectators);
  }

  _updateSpectators(spectators) {
    if (!this._isSpectator) return;
    this._store.commit("session/setSpectators", spectatorsOf(spectators));
    const { isWatching } = this._store.state.session;
    if (spectators !== "blocked" || !isWatching) return;
    this._store.commit("session/setWatching", false);
    this._store.dispatch("players/clearRoles");
    toast("The Storyteller has blocked spectators", { kind: "warn" });
  }

  _handleWatch(playerId) {
    if (this._isSpectator || !playerId) return;
    if (this._store.state.session.spectators === "blocked") {
      this._sendDirect(playerId, "spectators", "blocked");
      return;
    }
    const { players } = this._store.state.players;
    const index = players.findIndex(({ id }) => id === playerId);
    if (
      !this._watchers.has(playerId) &&
      Date.now() - this._hostSince > HOST_SETTLED
    ) {
      const name = index < 0 ? "Someone" : seatName(players[index], index);
      toast(`${name} is spectating`);
    }
    this._vacate(playerId);
    this._watchers.add(playerId);
    this.sendGrimoire([playerId]);
  }

  sendGrimoire(playerIds = [...this._watchers]) {
    if (this._isSpectator || !playerIds.length) return;
    const { isGrimoireSent } = this._store.state.session;
    if (isGrimoireSent) this._store.commit("session/addWitnesses", playerIds);
    const message = [
      "grimoire",
      isGrimoireSent ? readGrimoire(this._store) : null,
    ];
    this._send(
      "direct",
      Object.fromEntries(playerIds.map((id) => [id, message])),
    );
  }

  updateGrimoire() {
    if (this._isSpectator || !this._watchers.size) return;
    clearTimeout(this._grimoireTimer);
    this._grimoireTimer = setTimeout(() => {
      if (this._store.state.session.isGrimoireSent) this.sendGrimoire();
    }, 300);
  }

  /**
   * Distribute player roles to all seated players in a direct message.
   * This will be split server side so that each player only receives their own (sub)message.
   */
  distributeRoles() {
    if (this._isSpectator) return;
    this._store.commit("session/setGrimoireSent", true);
    const message = {};
    const cards = {};
    this._store.state.players.players.forEach((player, index) => {
      if (isUnaware(player.role)) return;
      if (player.id && player.role) {
        message[player.id] = [
          "player",
          {
            index,
            property: "role",
            value: player.role.id,
            alignment: changedSide(player),
          },
        ];
      }
      if (player.id && player.role && player.role.id) {
        cards[player.id] = [
          "message",
          newMessage({
            heading: "You are",
            roles: [player.role],
            note: "",
            assigned: true,
            alignment: changedSide(player),
            chime: true,
          }),
        ];
      }
    });
    if (Object.keys(message).length) {
      this._send("direct", message);
    }
    if (Object.keys(cards).length) {
      this._send("direct", cards);
    }
  }

  /**
   * A player nomination. ST only
   * This also syncs the voting speed to the players.
   * Payload can be an object with {nomination} property or just the nomination itself, or undefined.
   * @param payload [nominator, nominee]|{nomination}
   */
  nomination(payload) {
    if (this._isSpectator) return;
    const nomination = payload ? payload.nomination || payload : payload;
    const players = this._store.state.players.players;
    if (
      !nomination ||
      (players.length > nomination[0] && players.length > nomination[1])
    ) {
      this.setVotingSpeed(this._store.state.session.votingSpeed);
      this._send("nomination", nomination);
    }
  }

  /**
   * Set the isVoteInProgress status. ST only
   */
  setVoteInProgress() {
    if (this._isSpectator) return;
    this._send("isVoteInProgress", this._store.state.session.isVoteInProgress);
  }

  /**
   * Send the isNight status. ST only
   */
  setIsNight() {
    if (this._isSpectator) return;
    this._send("isNight", this._store.state.grimoire.isNight);
  }

  /**
   * Send the isVoteHistoryAllowed state. ST only
   */
  setVoteHistoryAllowed() {
    if (this._isSpectator) return;
    this._send(
      "isVoteHistoryAllowed",
      this._store.state.session.isVoteHistoryAllowed,
    );
  }

  /**
   * Send the isVoteWatchingAllowed state. ST only
   */
  setVoteWatchingAllowed() {
    if (this._isSpectator) return;
    this._send(
      "isVoteWatchingAllowed",
      this._store.state.session.isVoteWatchingAllowed,
    );
  }

  /**
   * Send the voting speed. ST only
   * @param votingSpeed voting speed in seconds, minimum 1
   */
  setVotingSpeed(votingSpeed) {
    if (this._isSpectator || !votingSpeed) return;
    clearTimeout(this._votingSpeedTimer);
    this._votingSpeedTimer = setTimeout(
      () => this._send("votingSpeed", votingSpeed),
      500,
    );
  }

  sendPhase() {
    if (this._isSpectator) return;
    this._send("phase", this._store.state.session.phase);
  }

  sendCounts() {
    if (this._isSpectator) return;
    this._send("counts", this._store.state.session.counts);
  }

  sendFinale() {
    if (this._isSpectator || !this._store.state.session.finale) return;
    this._send("finale", this._store.state.session.finale);
  }

  _startNewGame(game) {
    const current = this._store.state.session.game;
    this._store.commit("session/newGame", Math.max(current, Number(game) || 0));
    this._store.commit("session/clearNotes");
    this._store.commit("session/setInbox", []);
    this._store.commit("session/setFinale", null);
    stopFinale();
    this._store.dispatch("players/clearRoles");
  }

  sendNewGame() {
    if (this._isSpectator) return;
    this._send("newGame", this._store.state.session.game);
  }

  /**
   * Set which player is on the block. ST only
   * @param playerIndex, player id or -1 for empty
   */
  setMarked(playerIndex) {
    if (this._isSpectator) return;
    this._send("marked", playerIndex);
  }

  sendMessage({ to, message, assign }) {
    if (this._isSpectator || !to) return;
    const players = this._store.state.players.players;
    const index = players.findIndex((player) => player.id === to);
    if (assign && index >= 0) {
      this._sendDirect(to, "player", {
        index,
        property: "role",
        value: assign,
        alignment: message.alignment,
      });
    }
    this._sendDirect(to, "message", message);
  }

  sendSeen(id) {
    if (!this._isSpectator) return;
    this._sendDirect("host", "seen", [id, this._store.state.session.playerId]);
  }

  _handleSeen([id, playerId] = []) {
    if (this._isSpectator) return;
    const message = this._store.state.session.outbox.find(
      (item) => item.id === id && item.to === playerId,
    );
    if (!message || message.seen) return;
    this._store.commit("session/messageRead", id);
    const { players } = this._store.state.players;
    const index = players.findIndex((item) => item.id === playerId);
    const name = index < 0 ? "A player" : seatName(players[index], index);
    toast(`${name} has seen your message`, { kind: "success" });
  }

  sendTimer() {
    if (this._isSpectator) return;
    this._send("timer", toWire(this._store.state.session.timer));
  }

  /**
   * Clear the vote history for everyone. ST only
   */
  clearVoteHistory() {
    if (this._isSpectator) return;
    this._send("clearVoteHistory");
  }

  /**
   * Send a vote. Player or ST
   * @param index Seat of the player
   * @param sync Flag whether to sync this vote with others or not
   */
  vote([index]) {
    const player = this._store.state.players.players[index];
    if (
      this._store.state.session.playerId === player.id ||
      !this._isSpectator
    ) {
      // send vote only if it is your own vote or you are the storyteller
      this._send("vote", [
        index,
        this._store.state.session.votes[index],
        !this._isSpectator,
      ]);
    }
  }

  /**
   * Handle an incoming vote, but only if it is from ST or unlocked.
   * @param index
   * @param vote
   * @param fromST
   */
  _handleVote([index, vote, fromST]) {
    const { session, players } = this._store.state;
    const playerCount = players.players.length;
    const indexAdjusted =
      (index - 1 + playerCount - session.nomination[1]) % playerCount;
    if (fromST || indexAdjusted >= session.lockedVote - 1) {
      this._store.commit("session/vote", [index, vote]);
    }
  }

  /**
   * Lock a vote. ST only
   */
  lockVote() {
    if (this._isSpectator) return;
    const { lockedVote, votes, nomination } = this._store.state.session;
    const { players } = this._store.state.players;
    const index = (nomination[1] + lockedVote - 1) % players.length;
    this._send("lock", [this._store.state.session.lockedVote, votes[index]]);
  }

  /**
   * Update vote lock and the locked vote, if it differs. Player only
   * @param lock
   * @param vote
   * @private
   */
  _handleLock([lock, vote]) {
    if (!this._isSpectator) return;
    this._store.commit("session/lockVote", lock);
    if (lock > 1) {
      const { lockedVote, nomination } = this._store.state.session;
      const { players } = this._store.state.players;
      const index = (nomination[1] + lockedVote - 1) % players.length;
      if (this._store.state.session.votes[index] !== vote) {
        this._store.commit("session/vote", [index, vote]);
      }
    }
  }

  reorderPlayers(order) {
    if (this._isSpectator) return;
    this._send("reorder", order);
    this.sendGamestate("", true);
  }

  _handleReorder(order) {
    if (!this._isSpectator || !Array.isArray(order)) return;
    const { players } = this._store.state.players;
    const isWhole =
      order.length === players.length &&
      players.every((_, index) => order.includes(index));
    if (isWhole) this._store.commit("players/reorder", order);
  }

  /**
   * Swap two player seats. ST only
   * @param payload
   */
  swapPlayer(payload) {
    if (this._isSpectator) return;
    this._send("swap", payload);
  }

  /**
   * Move a player to another seat. ST only
   * @param payload
   */
  movePlayer(payload) {
    if (this._isSpectator) return;
    this._send("move", payload);
  }

  /**
   * Remove a player. ST only
   * @param payload
   */
  removePlayer(payload) {
    if (this._isSpectator) return;
    this._send("remove", payload);
  }
}

export default (store) => {
  // setup
  const session = new LiveSession(store);

  // listen to actions
  store.subscribeAction(({ type }) => {
    if (type === "players/clearRoles") {
      session.sendClear();
    }
  });

  // listen to mutations
  store.subscribe(({ type, payload }, state) => {
    if (type.startsWith("players/") || type === "setBluff") {
      session.updateGrimoire();
    }
    switch (type) {
      case "session/setWatching":
        session.watch();
        break;
      case "session/setGrimoireSent":
        if (payload) session.sendGrimoire();
        break;
      case "session/setSpectators":
        session.sendSpectators();
        break;
      case "session/setSessionId":
        if (state.session.sessionId) {
          session.connect(state.session.sessionId);
        } else {
          session.leave();
        }
        break;
      case "session/askToHost":
        session.askToHost();
        break;
      case "session/claimSeat":
        session.claimSeat(payload);
        break;
      case "session/distributeRoles":
        if (payload) {
          session.distributeRoles();
        }
        break;
      case "session/nomination":
      case "session/setNomination":
        session.nomination(payload);
        break;
      case "session/setVoteInProgress":
        session.setVoteInProgress(payload);
        break;
      case "session/voteSync":
        session.vote(payload);
        break;
      case "session/lockVote":
        session.lockVote();
        break;
      case "session/setVotingSpeed":
        session.setVotingSpeed(payload);
        break;
      case "session/clearVoteHistory":
        session.clearVoteHistory();
        break;
      case "session/setVoteHistoryAllowed":
        session.setVoteHistoryAllowed();
        break;
      case "session/setVoteWatchingAllowed":
        session.setVoteWatchingAllowed();
        break;
      case "toggleNight":
        session.setIsNight();
        break;
      case "setEdition":
        session.sendEdition();
        session.sendNpcs();
        break;
      case "setNpcs":
        session.sendNpcs();
        break;
      case "session/setMarkedPlayer":
        session.setMarked(payload);
        break;
      case "session/setTimer":
        session.sendTimer();
        break;
      case "session/setCounts":
        session.sendCounts();
        break;
      case "session/setPhase":
        session.sendPhase();
        break;
      case "session/newGame":
        session.sendNewGame();
        break;
      case "session/announceFinale":
        session.sendFinale();
        break;
      case "session/sendMessage":
        session.sendMessage(payload);
        break;
      case "session/markMessageSeen":
        session.sendSeen(payload);
        break;
      case "players/reorder":
        session.reorderPlayers(payload);
        break;
      case "players/swap":
        session.swapPlayer(payload);
        break;
      case "players/move":
        session.movePlayer(payload);
        break;
      case "players/remove":
        session.removePlayer(payload);
        break;
      case "players/set":
      case "players/clear":
      case "players/add":
        session.sendGamestate("", true);
        break;
      case "players/update":
        if (payload.property === "handRaised") {
          session.sendHandRaised(payload);
        } else if (payload.property === "pronouns") {
          session.sendPlayerPronouns(payload);
        } else if (payload.property === "name") {
          session.sendPlayerName(payload);
        } else {
          session.sendPlayer(payload);
        }
        break;
    }
  });

  window.addEventListener("pagehide", () => session.pause());
  window.addEventListener("pageshow", ({ persisted }) => {
    const { sessionId } = store.state.session;
    if (persisted && sessionId) session.connect(sessionId);
  });

  if (window.location.hash || window.location.pathname !== sitePath()) {
    window.history.replaceState(null, "", sitePath() + window.location.search);
  }
  if (!store.state.session.sessionId) {
    store.commit("session/setSpectator", true);
    store.commit("toggleGrimoire", false);
    store.commit("session/setSessionId", partySession());
  }
};
