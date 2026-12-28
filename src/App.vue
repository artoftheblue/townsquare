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
        : '',
    }"
    @keyup="keyup"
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
      <Intro v-if="!players.length"></Intro>
      <Vote v-else-if="session.nomination"></Vote>
      <TownInfo v-else></TownInfo>
    </transition>
    <TownSquare></TownSquare>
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
    <FabledModal />
    <RolesModal />
    <ReferenceModal />
    <NightOrderModal />
    <VoteHistoryModal />
    <GameStateModal />
    <MessageComposer />
    <FinaleOverlay />
    <RevealOverlay />
    <AppDialog />
    <Toasts />
    <Gradients />
    <span id="version">v{{ version }}</span>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { version } from "../package.json";
import TownSquare from "./components/TownSquare.vue";
import TownInfo from "./components/TownInfo.vue";
import AppMenu from "./components/Menu.vue";
import RolesModal from "./components/modals/RolesModal.vue";
import EditionModal from "./components/modals/EditionModal.vue";
import Intro from "./components/Intro.vue";
import ReferenceModal from "./components/modals/ReferenceModal.vue";
import Vote from "./components/Vote.vue";
import Gradients from "./components/Gradients.vue";
import NightOrderModal from "./components/modals/NightOrderModal.vue";
import FabledModal from "@/components/modals/FabledModal.vue";
import VoteHistoryModal from "@/components/modals/VoteHistoryModal.vue";
import GameStateModal from "@/components/modals/GameStateModal.vue";
import AppDialog from "./components/AppDialog.vue";
import Toasts from "./components/Toasts.vue";
import TimerChip from "./components/TimerChip.vue";
import NotesChip from "./components/NotesChip.vue";
import PhaseChip from "./components/PhaseChip.vue";
import MessageComposer from "./components/MessageComposer.vue";
import RevealOverlay from "./components/RevealOverlay.vue";
import FinaleOverlay from "./components/FinaleOverlay.vue";
import { ui } from "./ui.js";

export default {
  components: {
    TimerChip,
    NotesChip,
    PhaseChip,
    MessageComposer,
    FinaleOverlay,
    RevealOverlay,
    AppDialog,
    Toasts,
    GameStateModal,
    VoteHistoryModal,
    FabledModal,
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
    ...mapState(["grimoire", "session"]),
    ...mapState("players", ["players"]),
  },
  data() {
    return {
      version,
    };
  },
  methods: {
    openInbox() {
      ui.reveal = { index: this.session.inbox.length - 1 };
    },
    keyup({ key, ctrlKey, metaKey, altKey, target }) {
      if (ctrlKey || metaKey || altKey) return;
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.isContentEditable
      ) {
        return;
      }
      switch (key.toLocaleLowerCase()) {
        case "g":
          this.$store.commit("toggleGrimoire");
          break;
        case "a":
          this.$refs.menu.addPlayer();
          break;
        case "h":
          this.$refs.menu.hostSession();
          break;
        case "j":
          this.$refs.menu.joinSession();
          break;
        case "r":
          this.$store.commit("toggleModal", "reference");
          break;
        case "n":
          this.$store.commit("toggleModal", "nightOrder");
          break;
        case "e":
          if (this.session.isSpectator) return;
          this.$store.commit("toggleModal", "edition");
          break;
        case "c":
          if (this.session.isSpectator) return;
          this.$store.commit("toggleModal", "roles");
          break;
        case "v":
          if (this.session.voteHistory.length || !this.session.isSpectator) {
            this.$store.commit("toggleModal", "voteHistory");
          }
          break;
        case "s":
          if (this.session.isSpectator) return;
          this.$refs.menu.toggleNight();
          break;
        case "t":
          if (this.session.isSpectator || !this.players.length) return;
          ui.timerPanel = !ui.timerPanel;
          break;
        case "escape":
          ui.timerPanel = false;
          ui.notesPanel = false;
          ui.phasePanel = false;
          if (this.grimoire.isMenuOpen) this.$store.commit("toggleMenu");
          this.$store.commit("toggleModal");
      }
    },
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
  background: url("./assets/background.jpg") center center;
  background-size: cover;
  color: white;
  height: 100%;
  font-family: "Roboto Condensed", sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  padding: 0;
  margin: 0;
  overflow: hidden;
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

#version {
  position: absolute;
  text-align: right;
  right: 10px;
  bottom: 10px;
  font-size: 60%;
  opacity: 0.5;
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
  border-radius: 999px;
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
    background: url("./assets/clouds.png") repeat;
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
