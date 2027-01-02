<template>
  <div id="controls">
    <div class="status-bar">
      <slot name="status"></slot>
      <button
        v-show="session.voteHistory.length && session.sessionId"
        class="chip"
        :title="`${session.voteHistory.length} recent ${
          session.voteHistory.length == 1 ? 'nomination' : 'nominations'
        }`"
        @click="toggleModal('voteHistory')"
      >
        <font-awesome-icon icon="book-skull" />
        {{ session.voteHistory.length }}
      </button>
      <button
        v-if="session.sessionId"
        class="chip session"
        :class="sessionState"
        :title="sessionTitle"
        @click="openTab('game')"
      >
        <span class="dot"></span>
        <span class="label">{{ sessionLabel }}</span>
        <span class="count">
          <font-awesome-icon icon="user-group" />
          {{ session.playerCount }}
        </span>
      </button>
      <button
        class="chip menu-button"
        :class="{ open: grimoire.isMenuOpen }"
        aria-label="Menu"
        @click="toggleMenu"
      >
        <font-awesome-icon icon="bars" />
      </button>
    </div>

    <Transition name="drawer">
      <div
        v-if="grimoire.isMenuOpen"
        class="drawer-backdrop"
        @click.self="closeMenu"
      >
        <aside class="drawer">
          <CloseButton class="corner" @click="closeMenu" />
          <nav class="folder-tabs icons">
            <button
              v-for="item in tabs"
              :key="item.id"
              :class="{ active: activeTab === item.id }"
              :aria-label="item.label"
              @click="tab = item.id"
            >
              <font-awesome-icon :icon="item.icon" />
              <span class="name">{{ item.label }}</span>
            </button>
          </nav>

          <div class="drawer-body panel">
            <header>
              <h4>{{ tabs.find(({ id }) => id === activeTab).label }}</h4>
              <CloseButton @click="closeMenu" />
            </header>
            <section v-if="activeTab === 'game'">
              <template v-if="!session.sessionId">
                <button class="item" @click="joinSession">
                  <font-awesome-icon class="lead" icon="right-to-bracket" />
                  <span class="text">Join the game</span>
                  <kbd>J</kbd>
                </button>
                <button class="item" @click="spectate">
                  <font-awesome-icon class="lead" icon="binoculars" />
                  <span class="text">Join as a spectator</span>
                </button>
                <button class="item" @click="hostSession">
                  <font-awesome-icon class="lead" icon="hat-wizard" />
                  <span class="text">Be the Storyteller</span>
                  <kbd>H</kbd>
                </button>
                <hr />
              </template>
              <template v-if="session.isSpectator">
                <button
                  v-if="session.inbox.length"
                  class="item"
                  @click="openInbox"
                >
                  <font-awesome-icon class="lead" icon="envelope" />
                  <span class="text"
                    >Messages from the Storyteller<small
                      >{{ session.inbox.length }} received</small
                    ></span
                  >
                  <kbd>I</kbd>
                </button>
                <button class="item" @click="openModal('reference')">
                  <font-awesome-icon class="lead" icon="scroll" />
                  <span class="text">Character reference</span>
                  <kbd>R</kbd>
                </button>
                <button class="item" @click="openModal('nightOrder')">
                  <font-awesome-icon class="lead" icon="moon" />
                  <span class="text">Night order sheet</span>
                  <kbd>N</kbd>
                </button>
                <button
                  v-if="session.voteHistory.length"
                  class="item"
                  @click="openModal('voteHistory')"
                >
                  <font-awesome-icon class="lead" icon="book-skull" />
                  <span class="text">Vote history</span>
                  <kbd>V</kbd>
                </button>
                <hr v-if="players.length" />
                <button
                  v-if="players.length"
                  class="item"
                  @click="toggleGrimoire"
                >
                  <font-awesome-icon
                    class="lead"
                    :icon="grimoire.isPublic ? 'eye' : 'eye-slash'"
                  />
                  <span class="text">{{
                    grimoire.isPublic ? "Show grimoire" : "Hide grimoire"
                  }}</span>
                  <kbd>G</kbd>
                </button>
                <button
                  v-if="players.length && !session.isWatching"
                  class="item danger"
                  @click="clearRoles"
                >
                  <font-awesome-icon class="lead" icon="trash-can" />
                  <span class="text">Remove all characters</span>
                </button>
              </template>
              <template v-else>
                <button class="item" @click="toggleNight">
                  <font-awesome-icon
                    class="lead"
                    :icon="grimoire.isNight ? 'sun' : 'moon'"
                  />
                  <span class="text">{{
                    grimoire.isNight ? "Switch to day" : "Switch to night"
                  }}</span>
                  <kbd>S</kbd>
                </button>
                <button
                  v-if="session.sessionId"
                  class="item"
                  @click="openModal('voteHistory')"
                >
                  <font-awesome-icon class="lead" icon="book-skull" />
                  <span class="text">Vote history</span>
                  <kbd>V</kbd>
                </button>
                <button
                  v-if="players.length"
                  class="item"
                  @click="toggleGrimoire"
                >
                  <font-awesome-icon
                    class="lead"
                    :icon="grimoire.isPublic ? 'eye' : 'eye-slash'"
                  />
                  <span class="text">{{
                    grimoire.isPublic ? "Show grimoire" : "Hide grimoire"
                  }}</span>
                  <kbd>G</kbd>
                </button>
                <hr v-if="players.length" />
                <button
                  v-if="players.length"
                  class="item"
                  @click="chooseWinner"
                >
                  <font-awesome-icon class="lead" icon="trophy" />
                  <span class="text">Announce the winner</span>
                  <kbd>P</kbd>
                </button>
                <button
                  v-if="players.length"
                  class="item"
                  @click="startNewGame"
                >
                  <font-awesome-icon class="lead" icon="arrows-rotate" />
                  <span class="text">New game</span>
                </button>
              </template>
              <hr v-if="session.sessionId" />
              <button
                v-if="session.sessionId"
                class="item"
                @click="copySessionUrl"
              >
                <font-awesome-icon class="lead" icon="link" />
                <span class="text"
                  >Copy player link<small class="link">{{
                    playerLink
                  }}</small></span
                >
              </button>
              <button
                v-if="
                  session.sessionId &&
                  session.isSpectator &&
                  (session.isWatching || canSpectate(session))
                "
                class="item"
                :disabled="isStuck(session)"
                @click="session.isWatching ? play() : spectate()"
              >
                <font-awesome-icon
                  class="lead"
                  :icon="session.isWatching ? 'chair' : 'binoculars'"
                />
                <span class="text">{{
                  session.isWatching
                    ? "Join as a player"
                    : "Join as a spectator"
                }}</span>
              </button>
              <button
                v-if="session.sessionId && session.isSpectator"
                class="item"
                @click="hostSession"
              >
                <font-awesome-icon class="lead" icon="hat-wizard" />
                <span class="text">{{
                  session.isHostHere
                    ? "Request Storyteller"
                    : "Be the Storyteller"
                }}</span>
                <kbd>H</kbd>
              </button>
              <button
                v-if="session.sessionId"
                class="item danger"
                @click="leaveSession"
              >
                <font-awesome-icon class="lead" icon="right-from-bracket" />
                <span class="text">Leave the game</span>
              </button>
            </section>
            <section v-if="activeTab === 'players'">
              <div class="item static">
                <font-awesome-icon class="lead" icon="users" />
                <span class="text">Seats</span>
                <RangeSlider
                  :model-value="seats === null ? players.length : seats"
                  :max="20"
                  :disabled="!!session.nomination"
                  label="Seats"
                  @update:model-value="seats = $event"
                  @change="setSeats"
                />
                <output>{{ seats === null ? players.length : seats }}</output>
              </div>
              <button
                class="item"
                :disabled="players.length >= 20"
                @click="addPlayer"
              >
                <font-awesome-icon class="lead" icon="user-plus" />
                <span class="text">Add a player</span>
                <kbd>A</kbd>
              </button>
              <button
                class="item"
                :disabled="players.length < 3"
                @click="randomizeSeatings"
              >
                <font-awesome-icon class="lead" icon="shuffle" />
                <span class="text">Shuffle the seats</span>
              </button>
              <button
                class="item"
                :disabled="!players.some(({ handRaised }) => handRaised)"
                @click="lowerHands"
              >
                <font-awesome-icon class="lead" icon="hand" />
                <span class="text">Lower all hands</span>
              </button>
              <hr />
              <button
                class="item"
                role="switch"
                :aria-checked="!session.isVoteWatchingAllowed"
                @click="toggleSecretVote"
              >
                <font-awesome-icon class="lead" icon="user-secret" />
                <span class="text">Secret vote</span>
                <span
                  class="switch"
                  :class="{ on: !session.isVoteWatchingAllowed }"
                />
              </button>
              <button
                class="item"
                role="switch"
                :aria-checked="session.isTwoVotesEnabled"
                @click="toggleTwoVotes"
              >
                <font-awesome-icon class="lead" icon="hands" />
                <span class="text">Voting twice</span>
                <span
                  class="switch"
                  :class="{ on: session.isTwoVotesEnabled }"
                />
              </button>
              <div class="item static roomy">
                <font-awesome-icon class="lead" icon="binoculars" />
                <span class="text">Spectators</span>
                <div
                  class="segments choice"
                  role="radiogroup"
                  aria-label="Spectators"
                >
                  <button
                    v-for="{ id, label } in SPECTATORS"
                    :key="id"
                    type="button"
                    role="radio"
                    :aria-checked="session.spectators === id"
                    :class="{ active: session.spectators === id }"
                    @click="$store.commit('session/setSpectators', id)"
                  >
                    {{ label }}
                  </button>
                </div>
              </div>
              <hr />
              <button
                class="item danger"
                :disabled="!players.length"
                @click="clearPlayers"
              >
                <font-awesome-icon class="lead" icon="trash-can" />
                <span class="text">Remove all players</span>
              </button>
            </section>
            <section v-if="activeTab === 'characters'">
              <button class="item" @click="openModal('edition')">
                <font-awesome-icon class="lead" icon="book" />
                <span class="text"
                  >Choose the script<small>{{
                    edition.name || "Custom script"
                  }}</small></span
                >
                <kbd>E</kbd>
              </button>
              <button
                class="item"
                :disabled="players.length < 5"
                @click="chooseCharacters"
              >
                <font-awesome-icon class="lead" icon="dice" />
                <span class="text">Choose and assign characters</span>
                <kbd>C</kbd>
              </button>
              <button
                v-if="session.sessionId"
                class="item"
                @click="distributeRoles"
              >
                <font-awesome-icon class="lead" icon="paper-plane" />
                <span class="text">Send characters to everyone</span>
                <kbd>D</kbd>
              </button>
              <button class="item" @click="openModal('npc')">
                <font-awesome-icon class="lead" icon="dragon" />
                <span class="text">Add Fabled or Loric</span>
                <kbd>F</kbd>
              </button>
              <hr />
              <button class="item" @click="openModal('reference')">
                <font-awesome-icon class="lead" icon="scroll" />
                <span class="text">Character reference</span>
                <kbd>R</kbd>
              </button>
              <button class="item" @click="openModal('nightOrder')">
                <font-awesome-icon class="lead" icon="moon" />
                <span class="text">Night order sheet</span>
                <kbd>N</kbd>
              </button>
              <button
                v-if="players.length"
                class="item"
                role="switch"
                :aria-checked="grimoire.isNightOrder"
                @click="toggleNightOrder"
              >
                <font-awesome-icon class="lead" icon="list-ol" />
                <span class="text">Night order on tokens</span>
                <kbd>O</kbd>
                <span class="switch" :class="{ on: grimoire.isNightOrder }" />
              </button>
              <hr />
              <button
                class="item danger"
                :disabled="!players.length"
                @click="clearRoles"
              >
                <font-awesome-icon class="lead" icon="trash-can" />
                <span class="text">Remove all characters</span>
              </button>
            </section>
            <section v-if="activeTab === 'settings'">
              <div v-if="players.length" class="item static">
                <font-awesome-icon class="lead" icon="magnifying-glass" />
                <span class="text">Token size</span>
                <RangeSlider
                  :model-value="grimoire.zoom"
                  :min="ZOOM.min"
                  :max="ZOOM.max"
                  :step="ZOOM.step"
                  :text="tokenSize"
                  label="Token size"
                  @update:model-value="setZoom"
                />
                <output>{{ tokenSize }}</output>
              </div>
              <button
                class="item"
                role="switch"
                :aria-checked="!grimoire.isMuted"
                @click="toggleMuted"
              >
                <font-awesome-icon
                  class="lead"
                  :icon="grimoire.isMuted ? 'volume-xmark' : 'volume-high'"
                />
                <span class="text">Sounds</span>
                <kbd>Q</kbd>
                <span class="switch" :class="{ on: !grimoire.isMuted }" />
              </button>
              <button
                v-if="!session.isSpectator"
                class="item"
                role="switch"
                :aria-checked="grimoire.hasBanners"
                @click="toggleBanners"
              >
                <font-awesome-icon class="lead" icon="skull" />
                <span class="text">Kill banners</span>
                <span class="switch" :class="{ on: grimoire.hasBanners }" />
              </button>
              <button
                class="item"
                role="switch"
                :aria-checked="!grimoire.isStatic"
                @click="toggleStatic"
              >
                <font-awesome-icon class="lead" icon="wand-magic-sparkles" />
                <span class="text">Animations</span>
                <span class="switch" :class="{ on: !grimoire.isStatic }" />
              </button>
              <button class="item" @click="setBackground">
                <font-awesome-icon class="lead" icon="image" />
                <span class="text">Background image</span>
              </button>
              <button
                v-if="!edition.isOfficial"
                class="item"
                role="switch"
                :aria-checked="grimoire.isImageOptIn"
                @click="imageOptIn"
              >
                <font-awesome-icon class="lead" icon="images" />
                <span class="text">Custom images</span>
                <span class="switch" :class="{ on: grimoire.isImageOptIn }" />
              </button>
              <button class="item keyboard" @click="openModal('shortcuts')">
                <font-awesome-icon class="lead" icon="keyboard" />
                <span class="text">Keyboard shortcuts</span>
                <kbd>?</kbd>
              </button>
              <hr />
              <button
                v-if="isHistoryShown"
                class="item"
                @click="openModal('versions')"
              >
                <font-awesome-icon class="lead" icon="clock-rotate-left" />
                <span class="text">Version history</span>
                <output>v{{ version }}</output>
              </button>
              <a
                class="item"
                href="https://github.com/artoftheblue/townsquare"
                target="_blank"
              >
                <font-awesome-icon class="lead" :icon="['fab', 'github']" />
                <span class="text">Source code</span>
              </a>
            </section>
          </div>
        </aside>
      </div>
    </Transition>
  </div>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import { version } from "../../package.json";
import { askConfirm, askForm, askText, toast, ui } from "../ui.js";
import { clearTimer } from "../timer.js";
import { partySession } from "../store/relay.js";
import { newGame, nextPhase, previousPhase } from "../phase.js";
import { ZOOM } from "../layout.js";
import { SPECTATORS, canSpectate, isStuck } from "../spectators.js";
import { isHistoryShown } from "../history.js";
import { seatName } from "../seats.js";
import { handOut, isUnaware } from "../characters.js";
import CloseButton from "./CloseButton.vue";
import RangeSlider from "./RangeSlider.vue";
import WinnerForm from "./WinnerForm.vue";
import {
  announceWinner,
  likelyWinner,
  paceOf,
  readSort,
  sortSeats,
} from "../finale.js";

export default {
  components: { CloseButton, RangeSlider },
  data() {
    return {
      ZOOM,
      SPECTATORS,
      isHistoryShown,
      version,
      tab: "game",
      seats: null,
    };
  },
  computed: {
    ...mapState(["grimoire", "session", "edition"]),
    ...mapState("players", ["players"]),
    tabs() {
      return [
        { id: "game", label: "Game", icon: "book-open" },
        ...(this.session.isSpectator
          ? []
          : [
              { id: "players", label: "Players", icon: "users" },
              { id: "characters", label: "Characters", icon: "masks-theater" },
            ]),
        { id: "settings", label: "Settings", icon: "gear" },
      ];
    },
    activeTab() {
      return this.tabs.some(({ id }) => id === this.tab) ? this.tab : "game";
    },
    sessionState() {
      if (this.session.isWaitingForHost) return "waiting";
      if (this.session.isReconnecting) return "reconnecting";
      return this.session.isSpectator ? "playing" : "hosting";
    },
    sessionLabel() {
      return {
        waiting: "Waiting for the Storyteller",
        reconnecting: "Reconnecting…",
        playing: this.session.isWatching ? "Spectating" : "Playing",
        hosting: "Hosting",
      }[this.sessionState];
    },
    sessionTitle() {
      return `${this.session.playerCount} other players in this session${
        this.session.ping ? ` (${this.session.ping} ms)` : ""
      }`;
    },
    tokenSize() {
      return `${Math.round(100 + this.grimoire.zoom * 10)}%`;
    },
    playerLink() {
      return window.location.href.split("#")[0];
    },
  },
  methods: {
    canSpectate,
    isStuck,
    openTab(tab) {
      this.tab = tab;
      if (!this.grimoire.isMenuOpen) this.toggleMenu();
    },
    closeMenu() {
      if (this.grimoire.isMenuOpen) this.toggleMenu();
    },
    openModal(name) {
      this.closeMenu();
      this.toggleModal(name);
    },
    async setBackground() {
      const background = await askText("Background image", {
        message:
          "Paste a link to an image or video. Leave it empty for the default.",
        value: this.grimoire.background || "",
        placeholder: "https://…",
      });
      if (background !== null) {
        this.$store.commit("setBackground", background);
      }
    },
    async hostSession() {
      const { sessionId, isSpectator, isHostHere } = this.session;
      if (sessionId && !isSpectator) return;
      this.closeMenu();
      if (sessionId) {
        const sure = await (isHostHere
          ? askConfirm("Ask to be the Storyteller?", { confirm: "Ask" })
          : askConfirm("Become the Storyteller?", {
              confirm: "Be the Storyteller",
            }));
        if (sure) this.$store.commit("session/askToHost");
        return;
      }
      this.$store.commit("session/clearVoteHistory");
      this.$store.commit("session/setWatching", false);
      this.$store.commit("session/setSpectator", false);
      this.$store.commit("session/setSessionId", partySession());
    },
    async copySessionUrl() {
      try {
        await navigator.clipboard.writeText(this.playerLink);
        toast("Player link copied", { kind: "success" });
      } catch {
        await askText("Player link", {
          message: "Copy this link and send it to your players.",
          value: this.playerLink,
          confirm: "Done",
          cancel: "",
        });
      }
    },
    chooseCharacters() {
      if (this.players.length < 5) return;
      this.openModal("roles");
    },
    canSendCharacters() {
      const { sessionId } = this.session;
      if (sessionId && this.players.some(({ id }) => id)) return true;
      toast(
        sessionId ? "Nobody has taken a seat yet" : "Be the Storyteller first",
        { kind: "warn" },
      );
      return false;
    },
    async distributeRoles() {
      if (this.session.isSpectator || !this.session.sessionId) return;
      if (!this.canSendCharacters()) return;
      const send = await askConfirm("Send characters?", {
        message: "Every seated player sees the character you gave them.",
        confirm: "Send",
      });
      if (send) this.sendCharacters();
    },
    sendCharacters() {
      if (!this.canSendCharacters()) return;
      this.closeMenu();
      this.$store.commit("session/distributeRoles", true);
      setTimeout(() => {
        this.$store.commit("session/distributeRoles", false);
      }, 2000);
      ui.sent = handOut(this.players);
      toast("Characters sent", { kind: "success" });
      const unaware = this.players
        .map((player, index) => (isUnaware(player.role) ? index : -1))
        .filter((index) => index >= 0 && this.players[index].id);
      if (!unaware.length) return;
      const [playerIndex, ...queue] = unaware;
      ui.compose = { playerIndex, isFalse: true, queue };
    },
    async imageOptIn() {
      if (
        this.grimoire.isImageOptIn ||
        (await askConfirm("Show custom images?", {
          message:
            "A malicious script author could track your IP address through custom images.",
          confirm: "Show them",
          danger: true,
        }))
      ) {
        this.toggleImageOptIn();
      }
    },
    async spectate() {
      const { sessionId, playerId, isSpectator, isWatching } = this.session;
      if (sessionId && (!isSpectator || isWatching)) return;
      if (!canSpectate(this.session)) return;
      this.closeMenu();
      const isSeated =
        sessionId && this.players.some(({ id }) => id && id === playerId);
      if (
        isSeated &&
        !(await askConfirm("Leave your seat and spectate?", {
          confirm: "Join as a spectator",
        }))
      ) {
        return;
      }
      this.$store.commit("session/setWatching", true);
      this.$store.commit("toggleGrimoire", false);
      if (!sessionId) this.joinSession();
    },
    play() {
      this.closeMenu();
      this.$store.commit("session/setWatching", false);
      this.$store.dispatch("players/clearRoles");
    },
    joinSession() {
      if (this.session.sessionId) return;
      this.closeMenu();
      this.$store.commit("session/clearVoteHistory");
      this.$store.commit("session/setSpectator", true);
      this.$store.commit("toggleGrimoire", false);
      this.$store.commit("session/setSessionId", partySession());
    },
    openInbox() {
      this.closeMenu();
      ui.reveal = { index: this.session.inbox.length - 1 };
    },
    async leaveSession() {
      const leave = await askConfirm("Leave the game?", {
        confirm: "Leave",
        danger: true,
      });
      if (leave) {
        if (this.session.isSpectator) clearTimer(this.$store);
        if (this.session.isWatching) this.play();
        this.$store.commit("session/setSpectator", true);
        this.$store.commit("session/setSessionId", "");
      }
    },
    addPlayer() {
      if (this.session.isSpectator) return;
      if (this.players.length >= 20) return;
      this.$store.commit("players/add", "");
    },
    async setSeats(count) {
      const { players } = this;
      for (let i = players.length; i < count; i++) {
        this.$store.commit("players/add", "");
      }
      const isTaken = (index) => {
        const { name, id, role } = players[index];
        return !!(name || id || role.id);
      };
      const seats = [...players.keys()].reverse();
      const leaving = [
        ...seats.filter((index) => !isTaken(index)),
        ...seats.filter(isTaken),
      ].slice(0, Math.max(0, players.length - count));
      const taken = leaving.filter(isTaken).sort((a, b) => a - b);
      const isSure =
        !taken.length ||
        (await askConfirm(
          taken.length === 1 ? "Remove this player?" : "Remove these players?",
          {
            message: taken.map((i) => seatName(players[i], i)).join(", "),
            confirm: "Remove",
            danger: true,
          },
        ));
      this.seats = null;
      if (!isSure || !leaving.length) return;
      this.$store.commit("session/setMarkedPlayer", -1);
      leaving
        .sort((a, b) => b - a)
        .forEach((index) => this.$store.commit("players/remove", index));
    },
    randomizeSeatings() {
      if (this.session.isSpectator) return;
      this.$store.dispatch("players/randomize");
    },
    lowerHands() {
      this.setForAll("handRaised", false);
    },
    toggleSecretVote() {
      this.$store.commit(
        "session/setVoteWatchingAllowed",
        !this.session.isVoteWatchingAllowed,
      );
    },
    toggleTwoVotes() {
      const isOn = !this.session.isTwoVotesEnabled;
      this.$store.commit("session/setTwoVotesEnabled", isOn);
      if (!isOn) this.setForAll("hasTwoVotes", false);
    },
    setForAll(property, value) {
      this.players
        .filter((player) => player[property] !== value)
        .forEach((player) =>
          this.$store.commit("players/update", { player, property, value }),
        );
    },
    async clearPlayers() {
      if (this.session.isSpectator) return;
      const remove = await askConfirm("Remove all players?", {
        confirm: "Remove all",
        danger: true,
      });
      if (!remove) return;
      if (this.session.nomination) {
        this.$store.commit("session/nomination");
      }
      this.$store.commit("players/clear");
      this.$store.commit("session/setGrimoireSent", false);
      this.$store.commit("setBluff");
    },
    async clearRoles() {
      const remove = await askConfirm("Remove all characters?", {
        message: "Every token goes back to empty.",
        confirm: "Remove all",
        danger: true,
      });
      if (remove) {
        this.$store.dispatch("players/clearRoles");
      }
    },
    toggleNight() {
      nextPhase(this.$store);
    },
    previousPhase() {
      previousPhase(this.$store);
    },
    async chooseWinner() {
      if (!this.players.length) return;
      const sort = readSort(localStorage.getItem("revealSort"));
      const form = await askForm(
        "Who won?",
        WinnerForm,
        {
          winner: likelyWinner(this.players),
          pace: paceOf({ pace: localStorage.getItem("revealPace") }),
          sort,
          order: sortSeats(this.players, sort),
        },
        { confirm: "Announce" },
      );
      if (!form) return;
      localStorage.setItem("revealPace", form.pace);
      localStorage.setItem("revealSort", form.sort.join());
      this.closeMenu();
      announceWinner(this.$store, form);
    },
    async startNewGame() {
      const start = await askConfirm("Start a new game?", {
        message:
          "Characters, deaths, votes, the day count and everyone's notes reset. Players keep their seats.",
        confirm: "New game",
        danger: true,
      });
      if (!start) return;
      this.closeMenu();
      newGame(this.$store);
      toast("New game", { kind: "success" });
    },
    ...mapMutations([
      "toggleGrimoire",
      "toggleMenu",
      "toggleImageOptIn",
      "toggleMuted",
      "toggleBanners",
      "toggleNightOrder",
      "toggleStatic",
      "setZoom",
      "toggleModal",
    ]),
  },
};
</script>

<style scoped lang="scss">
#controls {
  position: absolute;
  top: max(8px, env(safe-area-inset-top));
  right: max(8px, env(safe-area-inset-right));
  z-index: 75;
}

.status-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
}

.menu-button {
  width: 40px;
  height: 40px;
  padding: 0;
  justify-content: center;
  font-size: 1em;
}

.session .count {
  opacity: 0.75;
}

.dot {
  width: 9px;
  height: 9px;
  flex: none;
  border-radius: 50%;
  background: var(--danger);
  box-shadow: 0 0 8px currentColor;
  color: var(--danger);
  .playing & {
    background: var(--accent);
    color: var(--accent);
  }
  .reconnecting &,
  .waiting & {
    background: var(--warn);
    color: var(--warn);
    animation: pulse 1s infinite;
  }
}

@keyframes pulse {
  50% {
    opacity: 0.3;
  }
}

.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
}

.drawer {
  --sheet: #111118;
  position: absolute;
  top: calc(max(8px, env(safe-area-inset-top)) + 48px);
  right: max(8px, env(safe-area-inset-right));
  max-height: calc(100dvh - 72px);
  display: flex;
  align-items: flex-start;
  pointer-events: none;
  transform-origin: top right;
  > * {
    pointer-events: auto;
  }
}

.corner {
  display: none;
}

.folder-tabs {
  padding-top: 14px;
  button {
    position: relative;
    justify-content: center;
    width: 38px;
    height: 36px;
    padding: 0;
    font-size: 0.95em;
  }
}

@media (hover: hover) {
  .folder-tabs {
    .name {
      position: absolute;
      right: calc(100% + 8px);
      top: 50%;
      padding: 4px 10px;
      font-size: 0.85em;
      color: white;
      background: var(--sheet);
      border: 1px solid var(--panel-border);
      border-radius: 7px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
      transform: translateY(-50%);
      opacity: 0;
      pointer-events: none;
      transition: opacity 120ms;
      @media (max-width: 600px) {
        right: auto;
        top: auto;
        bottom: calc(100% + 6px);
        transform: none;
      }
    }
    button:hover .name,
    button:focus-visible .name {
      opacity: 1;
    }
  }
}

@media (hover: none) {
  .folder-tabs button {
    width: auto;
    min-width: 44px;
    padding: 0 12px;
    &:not(.active) .name {
      display: none;
    }
  }
}

.drawer-body {
  width: 340px;
  min-height: 176px;
  max-height: inherit;
  overflow-y: auto;
  padding: 6px;
  background: var(--sheet);
  backdrop-filter: none;
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-left: 10px;
    h4 {
      margin: 0;
      font-size: 0.95em;
    }
  }
  hr {
    height: 1px;
    margin: 6px 10px;
    border: 0;
    background: var(--panel-border);
  }
}

.item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 10px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: white;
  font: inherit;
  font-size: 0.95em;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background 120ms;
  &:hover:not(.static, :disabled) {
    background: rgba(255, 255, 255, 0.08);
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
  &.roomy {
    flex-wrap: wrap;
    row-gap: 6px;
  }
  .choice {
    flex: 1 0 auto;
    button {
      padding: 4px 8px;
    }
  }
  &.static {
    cursor: default;
    .text {
      flex: none;
    }
    output {
      flex: none;
      min-width: 2.7em;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }
  .lead {
    width: 20px;
    flex: none;
    color: rgba(255, 255, 255, 0.7);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    line-height: 1.25;
    small {
      color: rgba(255, 255, 255, 0.55);
      font-size: 0.8em;
      &.link {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  }
  &.danger,
  &.danger .lead {
    color: #ff6b6b;
  }
}

kbd {
  font: inherit;
  font-size: 0.72em;
  min-width: 22px;
  padding: 2px 6px;
  text-align: center;
  border-radius: 5px;
  color: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-bottom-width: 2px;
  @media (hover: none) {
    display: none;
  }
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 180ms ease;
  .drawer {
    transition: transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1.1);
  }
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  .drawer {
    transform: translateY(-8px) scale(0.97);
  }
}

@media (max-width: 600px) {
  .chip.session:not(.waiting, .reconnecting) .label {
    display: none;
  }
  .drawer-backdrop {
    background: rgba(0, 0, 0, 0.35);
  }
  .drawer {
    position: fixed;
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 85dvh;
    flex-direction: column;
  }
  .folder-tabs {
    padding: 0 0 0 14px;
  }
  .corner {
    display: inline-flex;
    position: absolute;
    top: -4px;
    right: 6px;
    z-index: 1;
    color: white;
    filter: drop-shadow(0 0 4px black);
  }
  .drawer-body header {
    display: none;
  }
  .drawer-body {
    width: 100%;
    min-height: 0;
    flex: 0 1 auto;
    border-radius: 14px 14px 0 0;
    padding-bottom: calc(6px + env(safe-area-inset-bottom));
  }
  .drawer-enter-from .drawer,
  .drawer-leave-to .drawer {
    transform: translateY(100%);
  }
}

@media (max-height: 499.98px) {
  .status-bar {
    flex-direction: column-reverse;
    align-items: flex-end;
  }
  .chip.session:not(.waiting) .label {
    display: none;
  }
  .chip.session .dot {
    position: absolute;
    top: 4px;
    right: 4px;
  }
  .chip.session {
    padding: 0 9px;
  }
  .drawer {
    position: fixed;
    top: 8px;
    right: calc(56px + env(safe-area-inset-right));
    max-height: calc(100dvh - 16px);
  }
}

@media (hover: none) {
  .item {
    min-height: 44px;
  }
  .keyboard {
    display: none;
  }
}
</style>
