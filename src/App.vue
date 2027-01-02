<template>
  <div
    id="app"
    tabindex="-1"
    :class="{
      night: grimoire.isNight,
      static: grimoire.isStatic,
    }"
    :style="{
      backgroundImage: grimoire.background
        ? `url('${grimoire.background}')`
        : edition.background && grimoire.isImageOptIn
          ? `url('${edition.background}')`
          : '',
    }"
  >
    <video
      v-if="grimoire.background && grimoire.background.match(/\.(mp4|webm)$/i)"
      id="background"
      :src="grimoire.background"
      autoplay
      loop
    ></video>
    <div class="backdrop"></div>
    <transition name="blur">
      <Intro
        v-if="!players.length"
        @players="$refs.menu.openTab('players')"
      ></Intro>
      <Vote v-else-if="session.nomination" ref="vote"></Vote>
      <TownInfo v-else @action="setUp"></TownInfo>
    </transition>
    <TownSquare></TownSquare>
    <BigClock />
    <AppMenu ref="menu">
      <template #status>
        <button
          v-if="session.isSpectator && session.inbox.length"
          class="chip inbox-chip"
          :title="`${session.inbox.length} from the Storyteller`"
          @click="openInbox"
        >
          <font-awesome-icon icon="envelope" />
          {{ session.inbox.length }}
        </button>
        <PhaseChip />
        <NotesChip />
        <TimerChip />
      </template>
    </AppMenu>
    <EditionModal />
    <NpcModal />
    <RolesModal />
    <ReferenceModal />
    <NightOrderModal />
    <VoteHistoryModal />
    <ShortcutsModal />
    <VersionsModal v-if="isHistoryShown" />
    <MessageComposer />
    <FinaleOverlay />
    <RevealOverlay />
    <AppDialog />
    <Toasts />
    <Gradients />
    <button
      v-if="isHistoryShown"
      id="version"
      type="button"
      title="Version history"
      @click="toggleModal('versions')"
    >
      v{{ version }}
    </button>
    <span v-else id="version">v{{ version }}</span>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { version } from "../package.json";
import TownSquare from "./components/TownSquare.vue";
import TownInfo from "./components/TownInfo.vue";
import BigClock from "./components/BigClock.vue";
import AppMenu from "./components/Menu.vue";
import RolesModal from "./components/modals/RolesModal.vue";
import EditionModal from "./components/modals/EditionModal.vue";
import Intro from "./components/Intro.vue";
import ReferenceModal from "./components/modals/ReferenceModal.vue";
import Vote from "./components/Vote.vue";
import Gradients from "./components/Gradients.vue";
import NightOrderModal from "./components/modals/NightOrderModal.vue";
import NpcModal from "@/components/modals/NpcModal.vue";
import VoteHistoryModal from "@/components/modals/VoteHistoryModal.vue";
import ShortcutsModal from "@/components/modals/ShortcutsModal.vue";
import VersionsModal from "@/components/modals/VersionsModal.vue";
import AppDialog from "./components/AppDialog.vue";
import Toasts from "./components/Toasts.vue";
import TimerChip from "./components/TimerChip.vue";
import NotesChip from "./components/NotesChip.vue";
import PhaseChip from "./components/PhaseChip.vue";
import MessageComposer from "./components/MessageComposer.vue";
import RevealOverlay from "./components/RevealOverlay.vue";
import FinaleOverlay from "./components/FinaleOverlay.vue";
import { ui } from "./ui.js";
import { toggleCentre } from "./timer.js";
import { keyOf } from "./shortcuts.js";
import { isHistoryShown } from "./history.js";

const isTyping = ({ tagName, type, isContentEditable }) =>
  isContentEditable ||
  ["TEXTAREA", "SELECT"].includes(tagName) ||
  (tagName === "INPUT" && type !== "range");

export default {
  components: {
    BigClock,
    TimerChip,
    NotesChip,
    PhaseChip,
    MessageComposer,
    FinaleOverlay,
    RevealOverlay,
    AppDialog,
    Toasts,
    ShortcutsModal,
    VersionsModal,
    VoteHistoryModal,
    NpcModal,
    NightOrderModal,
    Vote,
    ReferenceModal,
    Intro,
    TownInfo,
    TownSquare,
    AppMenu,
    EditionModal,
    RolesModal,
    Gradients,
  },
  computed: {
    ...mapState(["edition", "grimoire", "session"]),
    ...mapState("players", ["players"]),
  },
  data() {
    return {
      isHistoryShown,
      version,
    };
  },
  methods: {
    setUp(action) {
      const { menu } = this.$refs;
      const run = {
        players: () => menu.openTab("players"),
        script: () => this.toggleModal("edition"),
        choose: () => menu.chooseCharacters(),
        send: () => menu.sendCharacters(),
        sleep: () => menu.toggleNight(),
        hand: () => this.raiseHand(),
        join: () => menu.joinSession(),
        spectate: () => menu.spectate(),
      };
      run[action]();
    },
    raiseHand() {
      const { playerId, nomination } = this.session;
      const player = this.players.find(({ id }) => id && id === playerId);
      if (!player || nomination) return;
      this.$store.commit("players/update", {
        player,
        property: "handRaised",
        value: !player.handRaised,
      });
    },
    openInbox() {
      ui.reveal = { index: this.session.inbox.length - 1 };
    },
    keydown(event) {
      const { code, target, ctrlKey, metaKey, altKey } = event;
      const isBusy = ui.dialog || ui.compose || ui.reveal || ui.finale;
      const isPress =
        keyOf(event) === "space" && ["BUTTON", "A"].includes(target.tagName);
      this.held.delete(code);
      if (isBusy || isPress || ctrlKey || metaKey || altKey) return;
      if (!isTyping(target)) this.held.add(code);
    },
    keyup(event) {
      if (!this.held.delete(event.code)) return;
      const key = keyOf(event);
      if (key === "escape") {
        this.closeAll();
        return;
      }
      const { isSpectator } = this.session;
      const action =
        this.keys[key] ||
        (isSpectator ? this.playerKeys[key] : this.storytellerKeys[key]);
      if (action) action(event);
    },
    toggleModal(name) {
      this.$store.commit("toggleModal", name);
    },
    closeAll() {
      ui.timerPanel = false;
      ui.notesPanel = false;
      if (this.grimoire.isMenuOpen) this.$store.commit("toggleMenu");
      this.$store.commit("toggleModal");
    },
  },
  created() {
    const { commit } = this.$store;
    const menu = () => this.$refs.menu;
    const modal = (name) => () => this.toggleModal(name);
    const inVote = (action) => () => {
      if (this.$refs.vote) action(this.$refs.vote);
    };
    this.held = new Set();
    this.keys = {
      m: () => commit("toggleMenu"),
      g: () => commit("toggleGrimoire"),
      h: () => menu().hostSession(),
      j: () => menu().joinSession(),
      r: modal("reference"),
      n: modal("nightOrder"),
      q: () => commit("toggleMuted"),
      w: () => (ui.notesPanel = !ui.notesPanel),
      v: () => {
        if (this.session.voteHistory.length || !this.session.isSpectator) {
          this.toggleModal("voteHistory");
        }
      },
      "?": modal("shortcuts"),
    };
    this.playerKeys = {
      i: () => this.session.inbox.length && this.openInbox(),
      u: inVote((vote) => vote.raise()),
      d: inVote((vote) => vote.vote(0)),
      arrowup: inVote((vote) => vote.raise()),
      arrowdown: inVote((vote) => vote.vote(0)),
      space: () => this.raiseHand(),
    };
    this.storytellerKeys = {
      a: () => menu().addPlayer(),
      e: modal("edition"),
      c: () => menu().chooseCharacters(),
      d: () => menu().distributeRoles(),
      f: modal("npc"),
      o: () => commit("toggleNightOrder"),
      p: () => menu().chooseWinner(),
      s: ({ shiftKey }) =>
        shiftKey ? menu().previousPhase() : menu().toggleNight(),
      t: () => {
        if (this.players.length) ui.timerPanel = !ui.timerPanel;
      },
      b: () => toggleCentre(this.$store),
      k: inVote((vote) => vote.toggleMarked()),
      x: inVote((vote) => vote.finish()),
      space: inVote((vote) => vote.toggleRun()),
    };
  },
  mounted() {
    window.addEventListener("keydown", this.keydown, true);
    window.addEventListener("keyup", this.keyup);
  },
  beforeUnmount() {
    window.removeEventListener("keydown", this.keydown, true);
    window.removeEventListener("keyup", this.keyup);
  },
};
</script>

<style lang="scss">
@use "vars.scss" as *;
@use "media.scss";

@font-face {
  font-family: "Papyrus";
  src: url("./assets/fonts/papyrus.eot"); /* IE9*/
  src:
    url("./assets/fonts/papyrus.eot?#iefix") format("embedded-opentype"),
    /* IE6-IE8 */ url("./assets/fonts/papyrus.woff2") format("woff2"),
    /* chrome firefox */ url("./assets/fonts/papyrus.woff") format("woff"),
    /* chrome firefox */ url("./assets/fonts/papyrus.ttf") format("truetype"),
    /* chrome firefox opera Safari, Android, iOS 4.2+*/
      url("./assets/fonts/papyrus.svg#PapyrusW01") format("svg"); /* iOS 4.1- */
}

@font-face {
  font-family: "Roboto Condensed";
  font-weight: 400;
  font-display: swap;
  src: url("./assets/fonts/roboto-condensed-cyrillic-ext.woff2") format("woff2");
  unicode-range:
    U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F;
}

@font-face {
  font-family: "Roboto Condensed";
  font-weight: 400;
  font-display: swap;
  src: url("./assets/fonts/roboto-condensed-cyrillic.woff2") format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "Roboto Condensed";
  font-weight: 400;
  font-display: swap;
  src: url("./assets/fonts/roboto-condensed-latin-ext.woff2") format("woff2");
  unicode-range:
    U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304,
    U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB,
    U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF;
}

@font-face {
  font-family: "Roboto Condensed";
  font-weight: 400;
  font-display: swap;
  src: url("./assets/fonts/roboto-condensed-latin.woff2") format("woff2");
  unicode-range:
    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC,
    U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212,
    U+2215, U+FEFF, U+FFFD;
}

@font-face {
  font-family: PiratesBay;
  src: url("./assets/fonts/piratesbay.ttf");
  font-display: swap;
}

html,
body {
  font-size: 1.2em;
  line-height: 1.4;
  background: url("./assets/background.webp") center center;
  background-size: cover;
  color: white;
  height: 100%;
  font-family: "Roboto Condensed", sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  padding: 0;
  margin: 0;
  overflow: clip;
}

* {
  box-sizing: border-box;
  position: relative;
}

a {
  color: $townsfolk;
  &:hover {
    color: $demon;
  }
}

h1,
h2,
h3,
h4,
h5 {
  margin: 0;
  text-align: center;
  font-family: PiratesBay, sans-serif;
  letter-spacing: 1px;
  font-weight: normal;
}

ul {
  list-style-type: none;
  margin: 0;
  padding: 0;
}

#root {
  height: 100%;
}

#app svg.svg-inline--fa:not(:root) {
  box-sizing: border-box;
}

#app {
  height: 100%;
  background-position: center center;
  background-size: cover;
  display: flex;
  align-items: center;
  align-content: center;
  justify-content: center;

  // disable all animations
  &.static *,
  &.static *:after,
  &.static *:before {
    transition: none !important;
    animation: none !important;
  }
}

.reminder-token {
  display: inline-block;
  width: 1.35em;
  height: 1.35em;
  margin: 0 2px;
  vertical-align: middle;
  border: 1px solid white;
  border-radius: 50%;
  background: url("./assets/reminder.webp") center / 100% no-repeat;
}

#version {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 6px;
  font: inherit;
  font-size: 60%;
  line-height: 1;
  color: white;
  background: none;
  border: 0;
  border-radius: var(--corner);
  opacity: 0.6;
  transition: opacity 150ms;
}

button#version {
  cursor: pointer;
  &:hover,
  &:focus-visible {
    opacity: 1;
  }
}

.blur-enter-active,
.blur-leave-active {
  transition: all 250ms;
  filter: blur(0);
}
.blur-enter-from,
.blur-leave-to {
  opacity: 0;
  filter: blur(20px);
}

// Buttons
.button-group {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0;
  .button {
    margin: 0;
  }
}
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 16px;
  margin: 5px auto;
  border-radius: var(--corner);
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(14, 14, 20, 0.85);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  color: white;
  line-height: 1.4;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background 150ms,
    transform 100ms,
    filter 150ms;
  &:hover {
    background: rgba(40, 40, 52, 0.95);
  }
  &:active {
    transform: scale(0.97);
  }
  &.disabled {
    opacity: 0.45;
    cursor: default;
    &:hover {
      background: rgba(14, 14, 20, 0.85);
    }
  }
  &.townsfolk {
    background: var(--accent);
    border-color: transparent;
  }
  &.demon {
    background: var(--danger);
    border-color: transparent;
  }
  &.townsfolk:hover,
  &.demon:hover {
    filter: brightness(1.15);
  }
}

/* video background */
video#background {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Night phase backdrop */
#app > .backdrop {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  top: 0;
  pointer-events: none;
  background: black;
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 1) 0%,
    rgba(1, 22, 46, 1) 50%,
    rgba(0, 39, 70, 1) 100%
  );
  opacity: 0;
  transition: opacity 1s ease-in-out;
  &:after {
    content: " ";
    display: block;
    width: 100%;
    padding-right: 2000px;
    height: 100%;
    background: url("./assets/clouds.webp") repeat;
    background-size: 2000px auto;
    animation: move-background 120s linear infinite;
    opacity: 0.3;
  }
}

@keyframes move-background {
  from {
    transform: translate3d(-2000px, 0px, 0px);
  }
  to {
    transform: translate3d(0px, 0px, 0px);
  }
}

#app.night > .backdrop {
  opacity: 0.5;
}
</style>
