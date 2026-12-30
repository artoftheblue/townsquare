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
        <font-awesome-icon :icon="grimoire.isMenuOpen ? 'xmark' : 'bars'" />
      </button>
    </div>

    <Transition name="drawer">
      <div
        v-if="grimoire.isMenuOpen"
        class="drawer-backdrop"
        @click.self="closeMenu"
      >
        <aside class="drawer panel">
          <nav class="tabs">
            <button
              v-for="item in tabs"
              :key="item.id"
              :class="{ active: activeTab === item.id }"
              @click="tab = item.id"
            >
              <font-awesome-icon :icon="item.icon" />
              <span>{{ item.label }}</span>
            </button>
          </nav>

          <div class="drawer-body">
            <section v-if="activeTab === 'game'">
              <template v-if="!session.sessionId">
                <button class="item" @click="joinSession">
                  <font-awesome-icon class="lead" icon="right-to-bracket" />
                  <span class="text">Join the game</span>
                  <kbd>J</kbd>
                </button>
                <button class="item" @click="hostSession">
                  <font-awesome-icon class="lead" icon="hat-wizard" />
                  <span class="text">Be the Storyteller</span>
                  <kbd>H</kbd>
                </button>
              </template>
              <div v-else class="status-card" :class="sessionState">
                <span class="dot"></span>
                <div>
                  <strong>{{ sessionLabel }}</strong>
                  <small>
                    {{ session.playerCount }} connected
                    <template v-if="session.ping">
                      · {{ session.ping }} ms
                    </template>
                  </small>
                </div>
              </div>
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
                </button>
                <button
                  v-if="players.length || session.sessionId"
                  class="item"
                  @click="openNotes"
                >
                  <font-awesome-icon class="lead" icon="pen-to-square" />
                  <span class="text">My notes</span>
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
                  v-if="players.length"
                  class="item danger"
                  @click="clearRoles"
                >
                  <font-awesome-icon class="lead" icon="trash-can" />
                  <span class="text">Remove all characters</span>
                </button>
              </template>
              <template v-else>
                <hr v-if="!session.sessionId" />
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
                <button v-if="players.length" class="item" @click="openTimer">
                  <font-awesome-icon class="lead" icon="stopwatch" />
                  <span class="text">Timer</span>
                  <kbd>T</kbd>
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
                  v-if="players.length || session.sessionId"
                  class="item"
                  @click="openNotes"
                >
                  <font-awesome-icon class="lead" icon="pen-to-square" />
                  <span class="text">My notes</span>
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
                v-if="session.sessionId && session.isSpectator"
                class="item"
                @click="hostSession"
              >
                <font-awesome-icon class="lead" icon="hat-wizard" />
                <span class="text">Be the Storyteller</span>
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
                @click="openModal('roles')"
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
              </button>
              <button class="item" @click="openModal('fabled')">
                <font-awesome-icon class="lead" icon="dragon" />
                <span class="text">Add Fabled</span>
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
                <span class="stepper">
                  <button
                    aria-label="Smaller"
                    @click="setZoom(grimoire.zoom - 1)"
                  >
                    <font-awesome-icon icon="minus" />
                  </button>
                  <output>{{ Math.round(100 + grimoire.zoom * 10) }}%</output>
                  <button
                    aria-label="Bigger"
                    @click="setZoom(grimoire.zoom + 1)"
                  >
                    <font-awesome-icon icon="plus" />
                  </button>
                </span>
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
                <span class="switch" :class="{ on: !grimoire.isMuted }" />
              </button>
              <button
                v-if="!session.isSpectator"
                class="item"
                role="switch"
                :aria-checked="grimoire.isSilent"
                @click="toggleSilent"
              >
                <font-awesome-icon class="lead" icon="bell-slash" />
                <span class="text">Send silently</span>
                <span class="switch" :class="{ on: grimoire.isSilent }" />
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
              <hr />
              <button class="item" @click="openModal('gameState')">
                <font-awesome-icon class="lead" icon="file-code" />
                <span class="text">Game state JSON</span>
              </button>
              <a
                class="item"
                href="https://github.com/artoftheblue/townsquare"
                target="_blank"
              >
                <font-awesome-icon class="lead" :icon="['fab', 'github']" />
                <span class="text">Source code</span>
              </a>
              <a
                class="item"
                href="https://discord.gg/Gd7ybwWbFk"
                target="_blank"
              >
                <font-awesome-icon class="lead" :icon="['fab', 'discord']" />
                <span class="text">Town Square Discord</span>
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
import { askChoice, askConfirm, askText, toast, ui } from "../ui.js";
import { clearTimer } from "../timer.js";
import { partySession } from "../store/relay.js";
import { newGame, nextPhase } from "../phase.js";
import { announceWinner, PACE, paceOf } from "../finale.js";

export default {
  data() {
    return {
      tab: "game",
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
        playing: "Playing",
        hosting: "Hosting",
      }[this.sessionState];
    },
    sessionTitle() {
      return `${this.session.playerCount} other players in this session${
        this.session.ping ? ` (${this.session.ping} ms)` : ""
      }`;
    },
    playerLink() {
      return window.location.href.split("#")[0];
    },
  },
  methods: {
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
      if (this.session.sessionId && !this.session.isSpectator) return;
      this.closeMenu();
      if (
        this.session.sessionId &&
        !(await askConfirm("Become the Storyteller?", {
          confirm: "Be the Storyteller",
        }))
      ) {
        return;
      }
      this.$store.commit("session/clearVoteHistory");
      this.$store.commit("session/setSpectator", false);
      this.$store.commit("session/setSessionId", partySession());
      this.copySessionUrl();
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
    async distributeRoles() {
      if (this.session.isSpectator) return;
      const send = await askConfirm("Send characters?", {
        message: "Every seated player sees the character you gave them.",
        confirm: "Send",
      });
      if (!send) return;
      this.$store.commit("session/distributeRoles", true);
      setTimeout(() => {
        this.$store.commit("session/distributeRoles", false);
      }, 2000);
      toast("Characters sent", { kind: "success" });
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
    openNotes() {
      this.closeMenu();
      ui.notesPanel = true;
    },
    openTimer() {
      this.closeMenu();
      ui.timerPanel = true;
    },
    async leaveSession() {
      const leave = await askConfirm("Leave the game?", {
        confirm: "Leave",
        danger: true,
      });
      if (leave) {
        if (this.session.isSpectator) clearTimer(this.$store);
        this.$store.commit("session/setSpectator", false);
        this.$store.commit("session/setSessionId", "");
      }
    },
    async addPlayer() {
      if (this.session.isSpectator) return;
      if (this.players.length >= 20) return;
      const name = await askText("Add a player", {
        placeholder: "Name",
        confirm: "Add",
      });
      if (name !== null) {
        this.$store.commit("players/add", name.trim());
      }
    },
    randomizeSeatings() {
      if (this.session.isSpectator) return;
      this.$store.dispatch("players/randomize");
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
    async chooseWinner() {
      const speed = {
        ...PACE,
        label: "Time per character",
        unit: "s",
        value: paceOf({ pace: localStorage.getItem("revealPace") }),
      };
      const winner = await askChoice("Who won?", {
        stepper: speed,
        choices: [
          { value: "good", label: "Good", kind: "primary" },
          { value: "evil", label: "Evil", kind: "danger" },
        ],
      });
      if (!winner) return;
      localStorage.setItem("revealPace", speed.value);
      this.closeMenu();
      announceWinner(this.$store, winner, speed.value);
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
      "toggleSilent",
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
  position: absolute;
  top: calc(max(8px, env(safe-area-inset-top)) + 48px);
  right: max(8px, env(safe-area-inset-right));
  width: 340px;
  max-height: calc(100dvh - 72px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transform-origin: top right;
}

.tabs {
  display: flex;
  gap: 2px;
  padding: 6px;
  border-bottom: 1px solid var(--panel-border);
  button {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 7px 2px 6px;
    font: inherit;
    font-size: 0.68em;
    letter-spacing: 0.02em;
    color: rgba(255, 255, 255, 0.55);
    background: none;
    border: 0;
    border-radius: 8px;
    cursor: pointer;
    transition:
      color 150ms,
      background 150ms;
    svg {
      font-size: 1.6em;
    }
    &:hover {
      color: white;
    }
    &.active {
      color: white;
      background: rgba(255, 255, 255, 0.1);
    }
  }
}

.drawer-body {
  overflow-y: auto;
  padding: 6px;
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
  &.static {
    cursor: default;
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

.switch {
  position: relative;
  flex: none;
  width: 38px;
  height: 22px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.22);
  transition: background 200ms;
  &::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: white;
    transition: transform 200ms;
  }
  &.on {
    background: var(--accent);
    &::after {
      transform: translateX(16px);
    }
  }
}

.status-card {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 4px 4px 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  strong {
    display: block;
  }
  small {
    color: rgba(255, 255, 255, 0.6);
    font-size: 0.8em;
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
  .chip.session .label {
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
    width: 100%;
    max-height: 85dvh;
    border-radius: 18px 18px 0 0;
    padding-bottom: env(safe-area-inset-bottom);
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
  .chip.session .label {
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
  .tabs button {
    flex-direction: row;
    justify-content: center;
    padding: 11px 2px;
    svg {
      font-size: 1.1em;
    }
  }
}

@media (hover: none) {
  .item {
    min-height: 44px;
  }
}
</style>
