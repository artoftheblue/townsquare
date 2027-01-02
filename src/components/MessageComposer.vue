<template>
  <Transition name="dialog">
    <div
      v-if="ui.compose && player"
      class="dialog-backdrop composer-backdrop"
      @mousedown.self="close"
    >
      <form
        class="composer panel"
        role="dialog"
        aria-modal="true"
        @submit.prevent="send"
        @keydown.esc.stop.prevent="close"
      >
        <header>
          <h3>{{ connected ? "Send to" : "Show to" }} {{ playerName }}</h3>
          <CloseButton @click="close" />
        </header>

        <div class="body">
          <div class="words">
            <section class="field">
              <span class="caption">Message</span>
              <textarea
                ref="note"
                v-model="note"
                rows="3"
                maxlength="600"
                aria-label="Message"
                @keydown.enter.ctrl.prevent="send"
                @keydown.enter.meta.prevent="send"
              ></textarea>
            </section>

            <section class="field">
              <span class="caption">Heading</span>
              <div class="presets">
                <button
                  v-for="preset in headingPresets"
                  :key="preset"
                  type="button"
                  :class="{ active: heading === preset }"
                  @click="heading = heading === preset ? '' : preset"
                >
                  {{ preset }}
                </button>
                <input
                  :value="headingPresets.includes(heading) ? '' : heading"
                  type="text"
                  maxlength="80"
                  placeholder="Custom"
                  aria-label="Heading"
                  @input="heading = $event.target.value"
                />
              </div>
            </section>

            <section v-if="isAbout" class="field">
              <span class="caption">Player</span>
              <div class="people" role="listbox" aria-label="Player">
                <button
                  v-for="(person, index) in players"
                  :key="index"
                  type="button"
                  role="option"
                  :aria-selected="about === index"
                  :class="{ active: about === index }"
                  @click="pickPlayer(index)"
                >
                  {{ nameOf(index) }}
                </button>
              </div>
            </section>

            <label v-if="canAssign" class="assign">
              <span
                class="switch"
                :class="{ on: assign }"
                role="switch"
                :aria-checked="assign"
              ></span>
              <input v-model="assign" type="checkbox" />
              <span>
                Make {{ selected[0].name }} {{ playerName }}’s character
              </span>
            </label>
          </div>

          <section class="field characters">
            <span class="caption">
              Characters
              <em v-if="selected.length">{{ selected.length }} chosen</em>
            </span>
            <div class="picker">
              <div v-for="group in groups" :key="group.team" class="group">
                <span class="team" :class="group.team">{{ group.team }}</span>
                <ul class="roles tokens">
                  <li
                    v-for="role in group.roles"
                    :key="role.id"
                    :class="[role.team, { picked: isPicked(role) }]"
                    :title="role.ability"
                    @click="toggleRole(role)"
                  >
                    <Token :role="role" />
                    <span v-if="isPicked(role)" class="order">
                      {{ selected.indexOf(role) + 1 }}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>

        <div class="actions">
          <button type="button" class="btn ghost" @click="close">Cancel</button>
          <button type="submit" class="btn primary" :disabled="!canSend">
            <font-awesome-icon :icon="connected ? 'paper-plane' : 'expand'" />
            {{ connected ? "Send" : "Show full screen" }}
          </button>
        </div>
      </form>
    </div>
  </Transition>
</template>

<script>
import { mapState } from "vuex";
import CloseButton from "./CloseButton.vue";
import Token from "./Token.vue";
import { isTouch, ui } from "../ui.js";
import { seatName } from "../seats.js";
import { beliefTeams, isUnaware } from "../characters.js";
import {
  headingPresets,
  isAboutPlayer,
  isIdentity,
  teamOrder,
  isConnected,
  deliver,
} from "../messages.js";

export default {
  components: { CloseButton, Token },
  data() {
    return {
      ui,
      headingPresets,
      heading: "",
      note: "",
      selected: [],
      assign: false,
      about: -1,
    };
  },
  computed: {
    ...mapState(["roles", "session"]),
    ...mapState("players", ["players"]),
    player() {
      return ui.compose ? this.players[ui.compose.playerIndex] : null;
    },
    playerName() {
      if (!this.player) return "";
      return seatName(this.player, ui.compose.playerIndex);
    },
    connected() {
      return isConnected(this.$store, this.player);
    },
    isFalse() {
      return (
        !!ui.compose &&
        !!this.player &&
        isUnaware(this.player.role) &&
        isIdentity(this.heading)
      );
    },
    isAbout() {
      return isAboutPlayer(this.heading);
    },
    canAssign() {
      return (
        this.selected.length === 1 &&
        !this.isAbout &&
        !this.isFalse &&
        !isUnaware(this.selected[0])
      );
    },
    groups() {
      const teams =
        (ui.compose && ui.compose.isFalse && beliefTeams(this.player.role)) ||
        teamOrder;
      const byTeam = new Map(teams.map((team) => [team, []]));
      this.roles.forEach((role) => {
        if (isIdentity(this.heading) && isUnaware(role)) return;
        if (byTeam.has(role.team)) byTeam.get(role.team).push(role);
      });
      return [...byTeam]
        .filter(([, roles]) => roles.length)
        .map(([team, roles]) => ({ team, roles }));
    },
    canSend() {
      if (this.isAbout) return this.about >= 0 && this.selected.length === 1;
      return !!(
        this.heading.trim() ||
        this.note.trim() ||
        this.selected.length
      );
    },
  },
  watch: {
    "ui.compose"(compose) {
      if (!compose) return;
      this.heading = compose.isFalse ? "You are" : "";
      this.note = "";
      this.selected = [];
      this.assign = false;
      this.about = -1;
      this.$nextTick(() => {
        const field = compose.isFalse ? null : this.$refs.note;
        if (field && !isTouch()) field.focus();
      });
    },
    isAbout(isAbout) {
      if (isAbout) this.selected = this.selected.slice(0, 1);
      else this.about = -1;
    },
    heading(heading) {
      if (!isIdentity(heading)) return;
      this.selected = this.selected.filter((role) => !isUnaware(role));
    },
    assign(assign) {
      if (assign && !this.heading.trim()) this.heading = "You are";
    },
    canAssign(canAssign) {
      if (!canAssign) this.assign = false;
    },
  },
  methods: {
    isPicked(role) {
      return this.selected.includes(role);
    },
    nameOf(index) {
      return seatName(this.players[index], index);
    },
    pickPlayer(index) {
      const { role } = this.players[index];
      this.about = index;
      if (role.id) this.selected = [role];
    },
    toggleRole(role) {
      if (this.isAbout) {
        this.selected = this.isPicked(role) ? [] : [role];
        return;
      }
      this.selected = this.isPicked(role)
        ? this.selected.filter((item) => item !== role)
        : [...this.selected, role];
    },
    close() {
      const [playerIndex, ...queue] = ui.compose.queue || [];
      ui.compose =
        playerIndex === undefined
          ? null
          : { playerIndex, isFalse: true, queue };
    },
    send() {
      if (!this.canSend) return;
      deliver(this.$store, {
        player: this.player,
        heading: this.heading,
        roles: this.selected,
        note: this.note,
        assign: this.assign,
        isFalse: this.isFalse,
        about: this.isAbout ? this.nameOf(this.about) : "",
      });
      this.close();
    },
  },
};
</script>

<style scoped lang="scss">
@use "../vars.scss" as *;

.composer-backdrop {
  align-items: center;
}

.composer {
  width: min(1240px, calc(100vw - 16px));
  max-height: calc(100dvh - 16px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  header {
    padding: 16px 18px 10px;
    .close {
      position: absolute;
      top: 8px;
      right: 10px;
    }
    h3 {
      margin: 0;
      padding: 0 34px;
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
      font-size: 1.4em;
    }
  }
}

.body {
  overflow-y: auto;
  padding: 0 18px 12px;
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 14px 22px;
}

.words {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 72vh;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  padding: 4px 6px 6px;
  margin: 0 -6px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  input,
  textarea {
    font: inherit;
    font-size: max(16px, 0.9em);
    color: white;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(0, 0, 0, 0.35);
    outline: none;
    resize: vertical;
    &:focus {
      border-color: var(--accent);
    }
  }
}

.caption {
  font-size: 0.75em;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.55);
  em {
    font-style: normal;
    text-transform: none;
    letter-spacing: 0;
    color: #6ea8ff;
    margin-left: 6px;
  }
}

.presets {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  button,
  input {
    font: inherit;
    font-size: 0.85em;
    line-height: 1.3;
    text-align: left;
    color: white;
    padding: 6px 10px;
    border: 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 0;
    background: none;
    cursor: pointer;
    &:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    &.active {
      background: var(--accent);
    }
  }
  input {
    font-size: max(16px, 0.85em);
    border-bottom: 0;
    cursor: text;
  }
}

.people {
  display: grid;
  grid-template-columns: 1fr 1fr;
  max-height: 168px;
  overflow: hidden auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  button {
    min-width: 0;
    padding: 6px 10px;
    overflow: hidden;
    font: inherit;
    font-size: 0.85em;
    line-height: 1.3;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: white;
    background: none;
    border: 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    cursor: pointer;
    &:nth-child(odd) {
      border-right: 1px solid rgba(255, 255, 255, 0.12);
    }
    &:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    &.active {
      background: var(--accent);
    }
  }
}

.group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.team {
  font-size: 0.7em;
  text-transform: capitalize;
  opacity: 0.8;
  &.townsfolk {
    color: $townsfolk;
  }
  &.outsider {
    color: $outsider;
  }
  &.minion {
    color: $minion;
  }
  &.demon {
    color: $demon;
  }
  &.traveller {
    color: $traveller;
  }
}

.roles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, clamp(68px, min(7vw, 11vh), 118px));
  gap: 8px;
  li {
    position: relative;
    border-radius: 50%;
    cursor: pointer;
    transition:
      transform 150ms,
      box-shadow 150ms,
      opacity 150ms;
    &:hover {
      transform: scale(1.08);
    }
    &.picked {
      box-shadow:
        0 0 0 3px var(--accent),
        0 0 14px var(--accent);
    }
    :deep(.token) {
      font-size: clamp(0.6em, 1.1vw, 1em);
    }
    :deep(.ability) {
      display: none !important;
    }
  }
  .order {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--accent);
    font-size: 0.7em;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
  }
}

.assign {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.9em;
  cursor: pointer;
  input {
    display: none;
  }
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px 16px;
  border-top: 1px solid var(--panel-border);
}

.dialog-enter-active .composer,
.dialog-leave-active .composer {
  transition: transform 200ms cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.dialog-enter-from .composer,
.dialog-leave-to .composer {
  transform: translateY(12px) scale(0.97);
}

@media (max-width: 700px) {
  .body {
    display: flex;
    flex-direction: column;
  }
  .picker {
    max-height: none;
    overflow: visible;
  }
  .roles {
    gap: 8px;
    grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
  }
}

@media (max-height: 499.98px) {
  .composer header {
    padding: 8px 18px 4px;
  }
  .body {
    grid-template-columns: 260px 1fr;
  }
  .picker {
    max-height: none;
    overflow: visible;
  }
  .actions {
    padding: 8px 18px;
  }
}

@media (hover: none) {
  .presets button {
    min-height: 40px;
  }
}
</style>
