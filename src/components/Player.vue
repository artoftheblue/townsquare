<template>
  <li>
    <div
      ref="player"
      class="player"
      :class="[
        {
          dead: player.isDead,
          marked: isMarked && !isMarkHidden,
          'no-vote': player.isVoteless,
          you: session.sessionId && player.id && player.id === session.playerId,
          'drop-target': town.target === index,
          'vote-yes': session.votes[index] && !isVoteHidden,
          'vote-twice': session.votes[index] > 1 && !isVoteHidden,
          'vote-hidden': isVoteHidden,
          'vote-lock': voteLocked,
        },
        finaleClass,
        finaleClass.includes('finale-pending') ? '' : player.role.team,
      ]"
      @pointerdown="startHold"
      @pointermove="moveHold"
      @pointerup="endHold"
      @pointercancel="endHold"
      @click.capture="afterHold"
      @contextmenu="holdMenu"
    >
      <div class="shroud" @click="toggleStatus()"></div>
      <div class="life" @click="toggleStatus()"></div>

      <div
        v-if="showNightOrder && nightOrder.get(player).first"
        class="night-order first"
      >
        <em>{{ nightOrder.get(player).first }}</em>
        <span v-if="player.role.firstNightReminder">
          <NightText :text="player.role.firstNightReminder" />
        </span>
      </div>
      <div
        v-if="showNightOrder && nightOrder.get(player).other"
        class="night-order other"
      >
        <em>{{ nightOrder.get(player).other }}</em>
        <span v-if="player.role.otherNightReminder">
          <NightText :text="player.role.otherNightReminder" />
        </span>
      </div>

      <Token
        :role="player.role"
        :alignment="finaleClass.includes('finale-pending') ? '' : changedSide"
        @set-role="changeCharacter"
      />

      <button
        v-if="!session.isWatching"
        class="add-reminder"
        aria-label="Add a reminder"
        title="Add a reminder"
        @click="addReminder"
      >
        <font-awesome-icon icon="plus" />
      </button>

      <!-- Overlay icons -->
      <div class="overlay">
        <font-awesome-icon
          icon="hand-paper"
          class="vote"
          title="Hand UP"
          @click="vote()"
        />
        <font-awesome-icon
          icon="hand-paper"
          class="vote second"
          title="Both hands UP"
          @click="vote()"
        />
        <font-awesome-icon
          icon="times"
          class="vote"
          title="Hand DOWN"
          @click="vote()"
        />
        <font-awesome-icon icon="question" class="vote" />
        <font-awesome-icon
          icon="times-circle"
          class="cancel"
          title="Cancel"
          @click="cancel()"
        />
        <font-awesome-icon
          icon="exchange-alt"
          class="swap"
          title="Swap seats with this player"
          @click="swapPlayer(player)"
        />
        <font-awesome-icon
          icon="redo-alt"
          class="move"
          title="Move player to this seat"
          @click="movePlayer(player)"
        />
        <font-awesome-icon
          icon="hand-point-right"
          class="nominate"
          title="Nominate this player"
          @click="nominatePlayer(player)"
        />
      </div>

      <!-- Claimed seat icon -->
      <font-awesome-icon
        v-if="player.id && session.sessionId"
        icon="chair"
        class="seat"
        :class="{
          highlight: session.isRolesDistributed,
          away: !player.connected,
        }"
        :title="player.connected ? 'Seat taken' : 'Lost connection'"
      />

      <!-- Ghost vote icon -->
      <font-awesome-icon
        v-if="player.isDead && !player.isVoteless"
        icon="vote-yea"
        class="has-vote"
        title="Ghost vote"
        @click="updatePlayer('isVoteless', true)"
      />

      <!-- Two votes icon -->
      <font-awesome-icon
        v-if="player.hasTwoVotes"
        icon="hands"
        class="two-votes"
        title="Two votes"
        @click="updatePlayer('hasTwoVotes', false)"
      />

      <!-- Raised hand -->
      <transition name="wave">
        <button
          v-if="player.handRaised && !session.nomination"
          type="button"
          class="raised"
          :class="{ mine: canEditSelf }"
          title="Hand raised"
          aria-label="Hand raised"
          @click="raiseHand(false)"
        >
          <font-awesome-icon icon="hand" />
        </button>
      </transition>

      <!-- On block icon -->
      <div class="marked">
        <font-awesome-icon icon="skull" />
      </div>
      <div
        ref="name"
        class="name"
        :class="{
          active: isMenuOpen,
          empty: !player.name,
          still: session.isWatching,
        }"
        :role="session.isWatching ? null : 'button'"
        :aria-expanded="isMenuOpen"
        @click="toggleMenu"
      >
        <span>{{ displayName }}</span>
        <font-awesome-icon
          v-if="!session.isWatching"
          icon="chevron-down"
          class="caret"
        />
        <small v-if="player.pronouns" class="pronouns">{{
          player.pronouns
        }}</small>
      </div>

      <NameEditor
        v-if="isNaming && canEditSelf"
        :player="player"
        :plate="$refs.name"
        @save="saveName"
        @close="isNaming = false"
      />

      <Teleport to="#app" defer>
        <transition name="menu-pop">
          <ul
            v-if="isMenuOpen"
            ref="menu"
            class="player-menu"
            :class="menuSide"
            :style="menuPosition"
          >
            <li class="heading">
              <span>{{ displayName }}</span>
              <CloseButton @click="isMenuOpen = false" />
            </li>
            <template v-if="canEditSelf">
              <li @click="editName">
                <font-awesome-icon icon="user-pen" />Name and pronouns
              </li>
              <li
                v-if="isOwnSeat && !session.nomination"
                @click="raiseHand(!player.handRaised)"
              >
                <font-awesome-icon icon="hand" />
                {{ player.handRaised ? "Lower your hand" : "Raise your hand" }}
              </li>
              <li class="separator"></li>
            </template>
            <li v-if="!grimoire.isPublic" @click="addReminder">
              <font-awesome-icon icon="circle-plus" />Add a reminder
            </li>
            <template v-if="player.role.id && !grimoire.isPublic">
              <li v-if="side !== 'evil'" @click="setSide('evil')">
                <font-awesome-icon icon="circle-half-stroke" />Make evil
              </li>
              <li v-if="side !== 'good'" @click="setSide('good')">
                <font-awesome-icon icon="circle-half-stroke" />Make good
              </li>
            </template>
            <template v-if="!session.isSpectator">
              <li :class="{ disabled: !player.role.id }" @click="sendCharacter">
                <font-awesome-icon icon="paper-plane" />
                <template v-if="isUnaware">
                  {{ isSeated ? "Send" : "Show" }} a false character
                </template>
                <template v-else>
                  {{ isSeated ? "Send" : "Show" }} their character
                </template>
              </li>
              <li @click="compose()">
                <font-awesome-icon icon="envelope" />
                {{ isSeated ? "Send" : "Show" }} a message or character
              </li>
              <li class="separator"></li>
              <li
                :class="{ disabled: session.lockedVote }"
                @click="movePlayer()"
              >
                <font-awesome-icon icon="rotate-right" />Move to another seat
              </li>
              <li
                :class="{ disabled: session.lockedVote }"
                @click="swapPlayer()"
              >
                <font-awesome-icon icon="right-left" />Swap seats
              </li>
              <li
                v-if="player.id && session.sessionId"
                @click="updatePlayer('id', '', true)"
              >
                <font-awesome-icon icon="chair" />Empty the seat
              </li>
              <li class="separator"></li>
              <li v-if="!session.nomination" @click="nominatePlayer()">
                <font-awesome-icon icon="hand-point-right" />
                {{ isNominating ? "Cancel the nomination" : "Nominate" }}
              </li>
              <li
                v-if="session.isTwoVotesEnabled"
                @click="updatePlayer('hasTwoVotes', !player.hasTwoVotes, true)"
              >
                <font-awesome-icon icon="hands" />
                {{ player.hasTwoVotes ? "Give one vote" : "Give two votes" }}
              </li>
              <li v-if="isMarked" @click="setMarked(false)">
                <font-awesome-icon icon="eraser" />Remove the execution mark
              </li>
              <li v-else @click="setMarked(true)">
                <font-awesome-icon icon="skull" />Mark for execution
              </li>
              <li class="separator"></li>
              <template v-if="player.isDead">
                <li @click="setDead(false)">
                  <font-awesome-icon icon="heart-pulse" />Revive
                </li>
                <li
                  v-if="player.isVoteless"
                  @click="updatePlayer('isVoteless', false, true)"
                >
                  <font-awesome-icon icon="check-to-slot" />Give the dead vote
                </li>
                <li v-else @click="updatePlayer('isVoteless', true, true)">
                  <font-awesome-icon icon="ban" />Remove the dead vote
                </li>
              </template>
              <li v-else @click="setDead(true)">
                <font-awesome-icon icon="skull-crossbones" />Kill
              </li>
              <li class="separator"></li>
              <li
                class="danger"
                :class="{ disabled: session.lockedVote }"
                @click="removePlayer"
              >
                <font-awesome-icon icon="circle-xmark" />Remove player
              </li>
            </template>
            <li
              v-if="session.isSpectator"
              :class="{ disabled: player.id && player.id !== session.playerId }"
              @click="claimSeat"
            >
              <font-awesome-icon icon="chair" />
              <template v-if="!player.id">Claim this seat</template>
              <template v-else-if="player.id === session.playerId">
                Leave this seat
              </template>
              <template v-else>Seat taken</template>
            </li>
          </ul>
        </transition>
      </Teleport>
    </div>
  </li>
</template>

<script>
import { ui } from "../ui.js";
import { deliver } from "../messages.js";
import { seatName } from "../seats.js";
import { town } from "../layout.js";
import { isVoteSecret, nextVote } from "../votes.js";
import { isUnaware } from "../characters.js";
import { changedSide, overrideFor, sideOf } from "../alignment.js";

const HOLD = 450;
const HOLD_SLIP = 10;
const MENU_PAD = 8;
const MENU_GAP = 12;
import CloseButton from "./CloseButton.vue";
import NameEditor from "./NameEditor.vue";
import NightText from "./NightText.js";
import Token from "./Token.vue";
import { mapGetters, mapState } from "vuex";

export default {
  components: {
    CloseButton,
    NameEditor,
    NightText,
    Token,
  },
  props: {
    player: {
      type: Object,
      required: true,
    },
    isNominating: Boolean,
  },
  emits: ["trigger"],
  computed: {
    ...mapState("players", ["players"]),
    ...mapState(["grimoire", "session"]),
    ...mapGetters({ nightOrder: "players/nightOrder" }),
    ...mapGetters(["showNightOrder"]),
    index: function () {
      return this.players.indexOf(this.player);
    },
    finaleClass() {
      const finale = ui.finale;
      if (!finale || finale.step === "done") return "";
      if (!finale.order.includes(this.index)) return "";
      if (finale.current === this.index) {
        if (finale.shown) return "";
        return finale.moving ? "finale-pending finale-next" : "finale-pending";
      }
      return finale.revealed.includes(this.index) ? "" : "finale-pending";
    },
    displayName() {
      return seatName(this.player, this.index);
    },
    side() {
      return sideOf(this.player);
    },
    changedSide() {
      return changedSide(this.player);
    },
    isMarked() {
      return this.session.markedPlayer === this.index;
    },
    isMarkHidden() {
      return this.session.isSpectator && !this.session.isVoteWatchingAllowed;
    },
    isVoteHidden() {
      return isVoteSecret(this.session) && !this.isOwnSeat;
    },
    isOwnSeat() {
      return !!this.player.id && this.player.id === this.session.playerId;
    },
    canEditSelf() {
      return !this.session.isSpectator || this.isOwnSeat;
    },
    isUnaware() {
      return isUnaware(this.player.role);
    },
    isSeated() {
      return !!(this.player.id && this.session.sessionId);
    },
    voteLocked: function () {
      const session = this.session;
      const players = this.players.length;
      if (!session.nomination) return false;
      const indexAdjusted =
        (this.index - 1 + players - session.nomination[1]) % players;
      return indexAdjusted < session.lockedVote - 1;
    },
  },
  data() {
    return {
      town,
      isMenuOpen: false,
      isNaming: false,
      isSwap: false,
      menuSide: "right",
      menuPosition: {},
      menuWidth: 240,
    };
  },
  watch: {
    isMenuOpen(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
      document[action]("keydown", this.closeOnEscape);
      window[action]("resize", this.placeMenu);
      if (open) this.$nextTick(this.placeMenu);
    },
  },
  beforeUnmount() {
    this.endHold();
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
    document.removeEventListener("keydown", this.closeOnEscape);
    window.removeEventListener("resize", this.placeMenu);
  },
  methods: {
    closeOnOutside(event) {
      const inside = [this.$refs.player, this.$refs.menu].some(
        (element) => element && element.contains(event.target),
      );
      if (!inside) this.isMenuOpen = false;
    },
    closeOnEscape(event) {
      if (event.key === "Escape") this.isMenuOpen = false;
    },
    startHold({ pointerType, isPrimary, clientX, clientY, target }) {
      this.endHold();
      this.wasHeld = false;
      if (pointerType === "mouse" || !isPrimary) return;
      if (!target.closest(".token, .shroud, .life")) return;
      this.holdFrom = { x: clientX, y: clientY };
      this.holdTimer = setTimeout(() => {
        this.holdTimer = null;
        this.wasHeld = true;
        if (!this.isMenuOpen) this.toggleMenu();
      }, HOLD);
    },
    moveHold({ clientX, clientY }) {
      if (!this.holdTimer) return;
      const { x, y } = this.holdFrom;
      if (Math.hypot(clientX - x, clientY - y) > HOLD_SLIP) this.endHold();
    },
    endHold() {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    },
    afterHold(event) {
      if (!this.wasHeld) return;
      this.wasHeld = false;
      event.stopPropagation();
      event.preventDefault();
    },
    holdMenu(event) {
      if (this.holdTimer || this.wasHeld) event.preventDefault();
    },
    changeCharacter() {
      const { isSpectator, sessionId, playerId } = this.session;
      const isSeated = this.players.some(({ id }) => id === playerId);
      if (isSpectator && sessionId && !isSeated) {
        this.toggleMenu();
        return;
      }
      this.$emit("trigger", ["openRoleModal"]);
    },
    toggleMenu() {
      if (this.session.isWatching) return;
      if (!this.isMenuOpen) {
        this.menuSide = this.pickSide(
          this.$refs.name.getBoundingClientRect(),
          this.menuWidth,
        );
      }
      this.isMenuOpen = !this.isMenuOpen;
    },
    pickSide(box, width) {
      const fits = {
        left: box.left - MENU_GAP - width >= MENU_PAD,
        right: box.right + MENU_GAP + width <= window.innerWidth - MENU_PAD,
      };
      const other = { left: "right", right: "left" };
      const side = this.index <= this.players.length / 2 ? "left" : "right";
      return !fits[side] && fits[other[side]] ? other[side] : side;
    },
    placeMenu() {
      const { menu, name } = this.$refs;
      if (!menu || !name) return;
      const pad = MENU_PAD;
      const box = name.getBoundingClientRect();
      const width = menu.offsetWidth;
      const height = Math.min(menu.offsetHeight, window.innerHeight - pad * 2);
      const side = this.pickSide(box, width);
      const x =
        side === "left" ? box.left - MENU_GAP - width : box.right + MENU_GAP;
      const clamp = (value, size, room) =>
        Math.max(pad, Math.min(value, room - size - pad));
      this.menuWidth = width;
      this.menuSide = side;
      this.menuPosition = {
        left: `${clamp(x, width, window.innerWidth)}px`,
        top: `${clamp(box.bottom - height, height, window.innerHeight)}px`,
      };
    },
    setMarked(marked) {
      this.isMenuOpen = false;
      this.$store.commit("session/setMarkedPlayer", marked ? this.index : -1);
    },
    clearMarkIfDead() {
      if (this.player.isDead && this.isMarked && !this.session.isSpectator) {
        this.$store.commit("session/setMarkedPlayer", -1);
      }
    },
    setDead(isDead) {
      this.updatePlayer("isDead", isDead, true);
      if (!isDead && this.player.isVoteless) {
        this.updatePlayer("isVoteless", false);
      }
      this.clearMarkIfDead();
    },
    toggleStatus() {
      if (this.grimoire.isPublic) {
        if (!this.player.isDead) {
          this.updatePlayer("isDead", true);
        } else if (this.player.isVoteless) {
          this.updatePlayer("isVoteless", false);
          this.updatePlayer("isDead", false);
        } else {
          this.updatePlayer("isVoteless", true);
        }
      } else {
        this.updatePlayer("isDead", !this.player.isDead);
        if (this.player.isVoteless) {
          this.updatePlayer("isVoteless", false);
        }
      }
      this.clearMarkIfDead();
    },
    editName() {
      this.isMenuOpen = false;
      this.isNaming = true;
    },
    saveName({ name, pronouns }) {
      this.isNaming = false;
      this.setName(name);
      if (pronouns !== this.player.pronouns) {
        this.updatePlayer("pronouns", pronouns);
      }
    },
    setName(name) {
      if (name === this.player.name) return;
      this.$store.commit("players/update", {
        player: this.player,
        property: "name",
        value: name,
      });
    },
    sendCharacter() {
      if (!this.player.role.id) return;
      if (this.isUnaware) {
        this.compose({ isFalse: true });
        return;
      }
      this.isMenuOpen = false;
      deliver(this.$store, {
        player: this.player,
        heading: "You are",
        roles: [this.player.role],
        note: "",
        assign: true,
      });
    },
    setSide(side) {
      this.isMenuOpen = false;
      this.$store.commit("players/update", {
        player: this.player,
        property: "alignment",
        value: overrideFor(this.player, side),
      });
    },
    raiseHand(value) {
      this.isMenuOpen = false;
      if (!this.canEditSelf) return;
      this.$store.commit("players/update", {
        player: this.player,
        property: "handRaised",
        value,
      });
    },
    addReminder() {
      this.isMenuOpen = false;
      this.$emit("trigger", ["openReminderModal"]);
    },
    updatePlayer(property, value, closeMenu = false) {
      if (this.session.isSpectator && property !== "pronouns") return;
      this.$store.commit("players/update", {
        player: this.player,
        property,
        value,
      });
      if (closeMenu) {
        this.isMenuOpen = false;
      }
    },
    compose(options) {
      this.isMenuOpen = false;
      ui.compose = { playerIndex: this.index, ...options };
    },
    removePlayer() {
      this.isMenuOpen = false;
      this.$emit("trigger", ["removePlayer"]);
    },
    swapPlayer(player) {
      this.isMenuOpen = false;
      this.$emit("trigger", ["swapPlayer", player]);
    },
    movePlayer(player) {
      this.isMenuOpen = false;
      this.$emit("trigger", ["movePlayer", player]);
    },
    nominatePlayer(player) {
      this.isMenuOpen = false;
      this.$emit("trigger", ["nominatePlayer", player]);
    },
    cancel() {
      this.$emit("trigger", ["cancel"]);
    },
    claimSeat() {
      this.isMenuOpen = false;
      const claiming = !this.player.id;
      this.$emit("trigger", ["claimSeat"]);
      if (claiming && !this.player.name) this.editName();
    },
    /**
     * Allow the ST to override a locked vote.
     */
    vote() {
      if (this.session.isSpectator) return;
      if (!this.voteLocked) return;
      this.$store.commit("session/voteSync", [
        this.index,
        nextVote(this.session.votes[this.index], this.player),
      ]);
    },
  },
};
</script>

<style lang="scss">
@use "../vars.scss" as *;

.menu-pop-enter-active,
.menu-pop-leave-active {
  transition:
    opacity 150ms ease-out,
    transform 150ms ease-out;
}
.menu-pop-enter-from,
.menu-pop-leave-to {
  opacity: 0;
  transform: translateX(-8px) scale(0.96);
}
.player-menu {
  transform-origin: left bottom;
  &.left {
    transform-origin: right bottom;
    &.menu-pop-enter-from,
    &.menu-pop-leave-to {
      transform: translateX(8px) scale(0.96);
    }
  }
}

/***** Player token *****/
.circle .player {
  &:before {
    content: " ";
    display: block;
    padding-top: 100%;
  }

  .shroud {
    top: 0;
    left: 0;
    right: 0;
    margin: 0 auto;
    position: absolute;
    width: 36%;
    height: 45%;
    cursor: pointer;
    transform: rotateX(0deg);
    transform-origin: top center;
    transition: transform 200ms ease-in-out;
    z-index: 2;
    filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.8));

    &:before {
      content: " ";
      background: url("../assets/shroud.webp") center -10px no-repeat;
      background-size: auto 110%;
      position: absolute;
      margin-left: -50%;
      width: 100%;
      height: 100%;
      left: 50%;
      top: -30%;
      opacity: 0;
      transform: perspective(400px) scale(1);
      transform-origin: top center;
      transition: all 200ms;
      pointer-events: none;
    }

    #townsquare.spectator &,
    #townsquare:not(.banners) &,
    #app.night & {
      pointer-events: none;
    }

    #townsquare:not(.spectator) &:hover:before {
      opacity: 0.5;
      top: -10px;
      transform: scale(1);
    }
  }

  &.dead .shroud:before {
    opacity: 1;
    top: 0;
    transform: perspective(400px) scale(1);
  }

  #townsquare:not(.spectator) &.dead .shroud:hover:before {
    opacity: 1;
  }
}

/****** Life token *******/
.player {
  z-index: 2;
  .life {
    border-radius: 50%;
    width: 100%;
    background: url("../assets/life.webp") center center;
    background-size: 100%;
    border: 3px solid black;
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
    cursor: pointer;
    transition: transform 200ms ease-in-out;
    transform: perspective(400px) rotateY(180deg);
    backface-visibility: hidden;
    position: absolute;
    left: 0;
    top: 0;

    &:before {
      content: " ";
      display: block;
      padding-top: 100%;
    }
  }

  &.dead {
    &.no-vote .life:after {
      display: none;
    }

    .life {
      background-image: url("../assets/death.webp");

      &:after {
        content: " ";
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        background: url("../assets/vote.webp") center center no-repeat;
        background-size: 50%;
        height: 100%;
        pointer-events: none;
      }
    }
  }

  &.traveller .life {
    filter: grayscale(100%);
  }
}

#townsquare.public .player {
  .shroud {
    transform: perspective(400px) rotateX(90deg);
    pointer-events: none;
  }

  .life {
    transform: perspective(400px) rotateY(0deg);
  }

  &.traveller:not(.dead) .token {
    transform: perspective(400px) scale(0.8);
    pointer-events: none;
    transition-delay: 0s;
  }

  &.traveller.dead .token {
    transition-delay: 0s;
  }
}

/***** Role token ******/
.player .token {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  transition: transform 200ms ease-in-out;
  transform: perspective(400px) rotateY(0deg);
  backface-visibility: hidden;
}

#townsquare.public .circle .token {
  transform: perspective(400px) rotateY(-180deg);
}

/****** Player choice icons *******/
.player .overlay {
  width: 100%;
  position: absolute;
  pointer-events: none;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  &:after {
    content: " ";
    display: block;
    padding-top: 100%;
  }
}
.player .overlay svg {
  position: absolute;
  filter: drop-shadow(0 0 3px black);
  z-index: 2;
  cursor: pointer;
  &.swap,
  &.move,
  &.nominate,
  &.vote,
  &.cancel {
    width: 50%;
    height: 60%;
    opacity: 0;
    pointer-events: none;
    transition: all 250ms;
    transform: scale(0.2);
    * {
      stroke-width: 10px;
      stroke: white;
      fill: url(#default);
    }
    &:hover *,
    &.fa-hand * {
      fill: url(#demon);
    }
    &.fa-xmark * {
      fill: url(#townsfolk);
    }
  }
}

// other player voted yes, but is not locked yet
#townsquare.vote .player.vote-yes .overlay svg.vote.fa-hand {
  opacity: 0.5;
  transform: scale(1);
}

// you voted yes | a locked vote yes | a locked vote no
#townsquare.vote .player.you.vote-yes .overlay svg.vote.fa-hand,
#townsquare.vote .player.vote-lock.vote-yes .overlay svg.vote.fa-hand,
#townsquare.vote
  .player.vote-lock:not(.vote-yes, .vote-hidden)
  .overlay
  svg.vote.fa-xmark,
#townsquare.vote .player.vote-lock.vote-hidden .overlay svg.vote.fa-question {
  opacity: 1;
  transform: scale(1);
}

// two votes from one player
.player:not(.vote-twice) .overlay svg.vote.second {
  display: none;
}
#townsquare.vote .player.vote-twice .overlay svg.vote.fa-hand {
  transform: translateX(-34%) scale(0.8);
  &.second {
    transform: translateX(34%) scale(0.8);
  }
}

// a locked vote can be clicked on by the ST
#townsquare.vote:not(.spectator) .player.vote-lock .overlay svg.vote {
  pointer-events: all;
  &.fa-question {
    pointer-events: none;
  }
}

li.from:not(.nominate) .player .overlay svg.cancel {
  opacity: 1;
  transform: scale(1);
  pointer-events: all;
}

li.swap:not(.from) .player .overlay svg.swap,
li.nominate .player .overlay svg.nominate,
li.move:not(.from) .player .overlay svg.move {
  opacity: 1;
  transform: scale(1);
  pointer-events: all;
}

/****** Vote icon ********/
.player .has-vote {
  color: #fff;
  filter: drop-shadow(0 0 3px black);
  transition: opacity 250ms;
  z-index: 2;

  #townsquare.public & {
    opacity: 0;
    pointer-events: none;
  }
}

.has-vote {
  position: absolute;
  margin-top: -15%;
  right: 2px;
}

/****** Two votes icon ********/
.player .two-votes {
  position: absolute;
  top: 2%;
  right: 0;
  width: 22%;
  height: auto;
  color: #fff;
  cursor: pointer;
  filter: drop-shadow(0 0 3px black);
  transition: opacity 250ms;
  z-index: 3;

  #townsquare.public & {
    opacity: 0;
    pointer-events: none;
  }
}

/****** Raised hand ********/
.player .raised {
  position: absolute;
  top: -14%;
  left: 50%;
  width: clamp(26px, calc(var(--token) * 0.36), 48px);
  aspect-ratio: 1;
  margin-left: calc(clamp(26px, calc(var(--token) * 0.36), 48px) / -2);
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: clamp(14px, calc(var(--token) * 0.2), 26px);
  color: white;
  background: var(--danger);
  border: 2px solid white;
  border-radius: 50%;
  box-shadow:
    0 0 0 1.5px black,
    0 2px 8px rgba(0, 0, 0, 0.7);
  cursor: default;
  z-index: 4;
  &.mine {
    cursor: pointer;
  }
  svg {
    transform-origin: 50% 90%;
    animation: wave 1.6s ease-in-out infinite;
  }
}

@keyframes wave {
  0%,
  60%,
  100% {
    transform: rotate(0);
  }
  15%,
  45% {
    transform: rotate(16deg);
  }
  30% {
    transform: rotate(-16deg);
  }
}

.wave-enter-active,
.wave-leave-active {
  transition:
    opacity 200ms,
    scale 200ms;
}
.wave-enter-from,
.wave-leave-to {
  opacity: 0;
  scale: 0.3;
}

/****** Session seat glow *****/
@mixin glow($name, $color) {
  @keyframes #{$name}-glow {
    0% {
      box-shadow: 0 0 rgba($color, 1);
      border-color: $color;
    }
    50% {
      border-color: black;
    }
    100% {
      box-shadow: 0 0 20px 16px transparent;
      border-color: $color;
    }
  }

  .player.you.#{$name} .token {
    animation: #{$name}-glow 5s ease-in-out infinite;
  }
}

@include glow("townsfolk", $townsfolk);
@include glow("outsider", $outsider);
@include glow("demon", $demon);
@include glow("minion", $minion);
@include glow("traveller", $traveller);

.player.you .token {
  animation: townsfolk-glow 5s ease-in-out infinite;
}

/****** Marked icon ******/
.player .marked {
  position: absolute;
  width: 100%;
  top: 0;
  filter: drop-shadow(0px 0px 6px black);
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 250ms;
  opacity: 0;
  &:before {
    content: " ";
    padding-top: 100%;
    display: block;
  }
  svg {
    height: 60%;
    width: 60%;
    position: absolute;
    stroke: white;
    stroke-width: 15px;
    path {
      fill: white;
    }
  }
}
.player.marked .marked {
  opacity: 0.5;
}

/****** Seat icon ********/
.player .seat {
  --seat-colour: #45d98a;
  box-sizing: border-box !important;
  position: absolute;
  left: -3%;
  margin-top: -22%;
  width: clamp(23px, calc(var(--token) * 0.25), 34px);
  height: auto;
  aspect-ratio: 1;
  padding: clamp(3px, calc(var(--token) * 0.04), 5px);
  color: var(--seat-colour);
  background: #101016;
  border: 2px solid var(--seat-colour);
  border-radius: 50%;
  box-shadow:
    0 0 0 1.5px black,
    0 2px 6px rgba(0, 0, 0, 0.7);
  cursor: default;
  z-index: 2;
  &.highlight {
    animation: seat-sent 1s;
  }
}

@keyframes seat-sent {
  from {
    color: $demon;
    border-color: $demon;
  }
}

.player.you .seat {
  --seat-colour: #6ea8ff;
}

.player .seat.away {
  --seat-colour: #ff5a52;
}

/***** Player name *****/
.player > .name {
  right: 10%;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  font-size: var(--name-size);
  line-height: 120%;
  cursor: pointer;
  &.still {
    cursor: default;
  }
  white-space: nowrap;
  width: 120%;
  background: rgba(0, 0, 0, 0.5);
  border: 3px solid black;
  border-radius: 10px;
  top: 5px;
  box-shadow: 0 0 5px black;
  padding: 0 3px 0 5px;
  transition:
    border-color 150ms,
    background 150ms,
    color 150ms;

  svg {
    top: 3px;
    margin-right: 2px;
  }

  > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
    flex: 1 1 0;
    min-width: 0;
    min-height: 1.2em;
  }

  .caret {
    top: 0;
    flex: none;
    align-self: center;
    width: 0.5em;
    margin: 0 0 0 2px;
    opacity: 0.55;
    transition:
      transform 200ms,
      opacity 150ms;
  }

  &.empty > span {
    opacity: 0.6;
  }

  &:hover {
    color: red;
    border-color: rgba(255, 255, 255, 0.45);
    background: rgba(0, 0, 0, 0.7);
    .caret {
      opacity: 1;
    }
  }

  &.active {
    color: red;
    border-color: var(--accent);
    background: rgba(0, 0, 0, 0.75);
    .caret {
      opacity: 1;
      transform: rotate(180deg);
    }
  }

  .pronouns {
    flex-basis: 100%;
    margin: -3px 0 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
    font-size: 65%;
    line-height: 1;
    color: rgba(255, 255, 255, 0.7);
  }
}

.player.dead > .name {
  opacity: 0.5;
}

.player.finale-pending {
  > .token > * {
    opacity: 0;
  }
  > .night-order {
    visibility: hidden;
  }
}

.player.finale-next > .token {
  box-shadow:
    0 0 0 3px white,
    0 0 26px 6px rgba(255, 255, 255, 0.7);
}

.player > .token,
.player > .shroud,
.player > .life {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

/***** Player menu *****/
.player-menu {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 85;
  max-height: calc(100vh - 16px);
  overflow-y: auto;
  min-width: 190px;
  padding: 6px;
  list-style: none;
  text-align: left;
  white-space: nowrap;
  font-size: 1rem;
  background: var(--panel-bg);
  border: 1px solid var(--panel-border);
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(8px);
  cursor: pointer;

  &:before {
    display: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px;
    border-radius: 8px;
    transition: background 120ms;
    &:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    svg {
      width: 16px;
      margin: 0;
      color: rgba(255, 255, 255, 0.7);
    }
    &.danger,
    &.danger svg {
      color: #ff6b6b;
    }
    &.heading {
      justify-content: space-between;
      width: 0;
      min-width: 100%;
      padding: 0 0 0 10px;
      color: rgba(255, 255, 255, 0.55);
      cursor: default;
      &:hover {
        background: none;
      }
      span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 0.8em;
      }
      .close {
        width: 32px;
        height: 32px;
        font-size: 1em;
        svg {
          color: inherit;
        }
      }
    }
    &.separator {
      height: 1px;
      padding: 0;
      margin: 4px 6px;
      background: rgba(255, 255, 255, 0.12);
      pointer-events: none;
    }
    &.disabled {
      cursor: not-allowed;
      opacity: 0.45;
      &:hover {
        background: none;
      }
    }
  }

  @media (hover: none) {
    li:not(.separator, .heading) {
      min-height: 42px;
    }
  }

  @media (max-height: 499.98px) {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 4px;
    .heading {
      grid-column: 1 / -1;
    }
    .separator {
      display: none;
    }
  }
}

/***** Ability text *****/
#townsquare.public .circle .ability {
  display: none;
}
.circle .player .shroud:hover ~ .token .ability,
.circle .player .token:hover .ability {
  opacity: 1;
}

/**** Night reminders ****/
.player .night-order {
  z-index: 3;
}

.player.dead .night-order em {
  color: #ddd;
  background: linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, gray 100%);
}

/***** Reminder tokens *****/
.player .add-reminder {
  position: absolute;
  top: 3%;
  right: 3%;
  width: 26%;
  aspect-ratio: 1;
  padding: 0;
  display: none;
  align-items: center;
  justify-content: center;
  font-size: calc(var(--token) * 0.14);
  color: white;
  border: 2px solid black;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
  cursor: pointer;
  opacity: 0;
  z-index: 4;
  transition:
    opacity 150ms,
    transform 150ms;
  @media (hover: hover) {
    display: flex;
  }
  &:hover {
    transform: scale(1.15);
  }
  .pile-right & {
    right: auto;
    left: 3%;
  }
  #townsquare.public & {
    display: none;
  }
}
.circle li:hover .add-reminder {
  opacity: 1;
}

.player.drop-target {
  > .life,
  > .token {
    border-color: #ffd34d;
    box-shadow:
      0 0 0 4px #ffd34d,
      0 0 26px 8px rgba(255, 211, 77, 0.75);
  }
  > .name {
    border-color: #ffd34d;
  }
}
</style>
