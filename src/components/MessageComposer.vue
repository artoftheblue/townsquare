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
          <h3>{{ connected ? "Send to" : "Show to" }} {{ player.name }}</h3>
          <small>
            {{
              connected
                ? "Only they will see this."
                : "Nobody is connected in this seat, so it opens full screen here for you to show them."
            }}
          </small>
        </header>

        <div class="body">
          <section class="field">
            <span class="caption">Heading</span>
            <div class="choices">
              <button
                v-for="preset in headingPresets"
                :key="preset"
                type="button"
                :class="{ active: heading === preset }"
                @click="heading = heading === preset ? '' : preset"
              >
                {{ preset }}
              </button>
            </div>
            <input
              ref="heading"
              v-model="heading"
              type="text"
              maxlength="80"
              placeholder="Or write your own"
            />
          </section>

          <section class="field">
            <span class="caption">
              Characters
              <em v-if="selected.length">{{ selected.length }} chosen</em>
            </span>
            <div v-if="!showRoles" class="add-roles">
              <button type="button" class="btn ghost" @click="showRoles = true">
                <font-awesome-icon icon="masks-theater" />
                Add characters
              </button>
            </div>
            <template v-else>
              <div v-for="group in groups" :key="group.team" class="group">
                <span class="team" :class="group.team">{{ group.team }}</span>
                <ul class="roles">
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
            </template>
          </section>

          <section class="field">
            <span class="caption">Note</span>
            <textarea
              ref="note"
              v-model="note"
              rows="3"
              maxlength="600"
              placeholder="Anything else they should know"
              @keydown.enter.ctrl.prevent="send"
              @keydown.enter.meta.prevent="send"
            ></textarea>
          </section>

          <label v-if="selected.length === 1" class="assign">
            <span
              class="switch"
              :class="{ on: assign }"
              role="switch"
              :aria-checked="assign"
            ></span>
            <input v-model="assign" type="checkbox" />
            <span>
              Make {{ selected[0].name }} {{ player.name }}’s character
              <small>
                {{
                  connected
                    ? "Changes it in the grimoire and on their screen"
                    : "Changes it in the grimoire"
                }}
              </small>
            </span>
          </label>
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
import Token from "./Token.vue";
import { ui } from "../ui.js";
import {
  headingPresets,
  teamOrder,
  isConnected,
  deliver,
} from "../messages.js";

export default {
  components: { Token },
  data() {
    return {
      ui,
      headingPresets,
      heading: "",
      note: "",
      selected: [],
      assign: false,
      showRoles: false,
    };
  },
  computed: {
    ...mapState(["roles", "session"]),
    ...mapState("players", ["players"]),
    player() {
      return ui.compose ? this.players[ui.compose.playerIndex] : null;
    },
    connected() {
      return isConnected(this.$store, this.player);
    },
    groups() {
      const byTeam = new Map(teamOrder.map((team) => [team, []]));
      this.roles.forEach((role) => {
        if (byTeam.has(role.team)) byTeam.get(role.team).push(role);
      });
      return [...byTeam]
        .filter(([, roles]) => roles.length)
        .map(([team, roles]) => ({ team, roles }));
    },
    canSend() {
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
      this.heading = compose.mode === "characters" ? "You are" : "";
      this.note = "";
      this.selected = [];
      this.assign = false;
      this.showRoles = compose.mode === "characters";
      this.$nextTick(() => {
        const field = compose.mode === "characters" ? null : this.$refs.note;
        if (field) field.focus();
      });
    },
    selected(selected) {
      if (selected.length !== 1) this.assign = false;
    },
  },
  methods: {
    isPicked(role) {
      return this.selected.includes(role);
    },
    toggleRole(role) {
      this.selected = this.isPicked(role)
        ? this.selected.filter((item) => item !== role)
        : [...this.selected, role];
    },
    close() {
      ui.compose = null;
    },
    send() {
      if (!this.canSend) return;
      deliver(this.$store, {
        player: this.player,
        heading: this.heading,
        roles: this.selected,
        note: this.note,
        assign: this.assign,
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
  width: min(640px, calc(100vw - 16px));
  max-height: calc(100dvh - 16px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  header {
    padding: 16px 18px 10px;
    h3 {
      margin: 0;
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
      font-size: 1.4em;
    }
    small {
      color: rgba(255, 255, 255, 0.6);
      font-size: 0.8em;
    }
  }
}

.body {
  overflow-y: auto;
  padding: 0 18px 8px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  input,
  textarea {
    font: inherit;
    font-size: 0.9em;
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

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  button {
    font: inherit;
    font-size: 0.78em;
    color: white;
    padding: 4px 11px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.06);
    cursor: pointer;
    &:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    &.active {
      background: var(--accent);
      border-color: transparent;
    }
  }
}

.add-roles .btn {
  font-size: 0.85em;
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
  &.traveler {
    color: $traveler;
  }
}

.roles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  gap: 6px;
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
      font-size: 0.6em;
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
  small {
    display: block;
    font-size: 0.8em;
    color: rgba(255, 255, 255, 0.55);
  }
}

.switch {
  flex: none;
  width: 36px;
  height: 20px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  position: relative;
  transition: background 150ms;
  &:after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: white;
    transition: transform 150ms;
  }
  &.on {
    background: var(--accent);
    &:after {
      transform: translateX(16px);
    }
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

@media (max-width: 600px) {
  .roles {
    grid-template-columns: repeat(auto-fill, minmax(54px, 1fr));
  }
}
</style>
