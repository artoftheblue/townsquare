<template>
  <div v-if="visible" ref="root" class="notes">
    <button
      class="chip notes-chip"
      :class="{ open: ui.notesPanel, filled: !!text.trim() }"
      title="My notes"
      aria-label="My notes"
      @click="toggle"
    >
      <font-awesome-icon icon="pen-to-square" />
    </button>

    <Transition name="pop">
      <div
        v-if="ui.notesPanel"
        class="notes-panel panel"
        @keydown.esc.stop="close"
      >
        <header>
          <h4>
            <font-awesome-icon icon="pen-to-square" />
            My notes
          </h4>
          <small>Saved on this device · nobody else sees them</small>
        </header>
        <div v-if="players.length" class="names">
          <button
            v-for="player in players"
            :key="player.name + player.id"
            type="button"
            :class="{ me: player.id && player.id === session.playerId }"
            @mousedown.prevent
            @click="insert(`${player.name}: `)"
          >
            {{ player.name }}
          </button>
        </div>
        <textarea
          ref="text"
          v-model="text"
          spellcheck="false"
          placeholder="Claims, votes, suspicions…"
          @input="save"
        ></textarea>
        <footer>
          <span class="count">{{ lines }}</span>
          <button
            class="btn ghost"
            :disabled="!text.trim()"
            type="button"
            @click="clear"
          >
            <font-awesome-icon icon="trash-can" />
            Clear
          </button>
        </footer>
      </div>
    </Transition>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { ui, askConfirm } from "../ui.js";

export default {
  data() {
    return {
      ui,
      text: localStorage.getItem("notes") || "",
    };
  },
  computed: {
    ...mapState(["session"]),
    ...mapState("players", ["players"]),
    visible() {
      return this.players.length > 0 || !!this.session.sessionId;
    },
    lines() {
      const count = this.text.split("\n").filter((line) => line.trim()).length;
      return count ? `${count} ${count === 1 ? "line" : "lines"}` : "";
    },
  },
  watch: {
    "ui.notesPanel"(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
      if (open) {
        ui.timerPanel = false;
        this.$nextTick(() => {
          const field = this.$refs.text;
          if (!field) return;
          field.focus();
          field.setSelectionRange(field.value.length, field.value.length);
          field.scrollTop = field.scrollHeight;
        });
      }
    },
    "ui.timerPanel"(open) {
      if (open) ui.notesPanel = false;
    },
  },
  beforeUnmount() {
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
  },
  methods: {
    toggle() {
      ui.notesPanel = !ui.notesPanel;
    },
    close() {
      ui.notesPanel = false;
    },
    closeOnOutside(event) {
      if (ui.dialog) return;
      if (this.$refs.root && !this.$refs.root.contains(event.target)) {
        this.close();
      }
    },
    save() {
      if (this.text) {
        localStorage.setItem("notes", this.text);
      } else {
        localStorage.removeItem("notes");
      }
    },
    insert(snippet) {
      const field = this.$refs.text;
      const start = field ? field.selectionStart : this.text.length;
      const end = field ? field.selectionEnd : this.text.length;
      const before = this.text.slice(0, start);
      const prefix = before && !before.endsWith("\n") ? "\n" : "";
      const value = prefix + snippet;
      this.text = before + value + this.text.slice(end);
      this.save();
      this.$nextTick(() => {
        if (!field) return;
        const caret = start + value.length;
        field.focus();
        field.setSelectionRange(caret, caret);
      });
    },
    async clear() {
      const sure = await askConfirm("Clear your notes?", {
        message: "This can’t be undone.",
        confirm: "Clear",
        danger: true,
      });
      if (!sure) return;
      this.text = "";
      this.save();
    },
  },
};
</script>

<style scoped lang="scss">
.notes {
  position: relative;
}

.notes-chip {
  width: 40px;
  height: 40px;
  padding: 0;
  justify-content: center;
  font-size: 1em;
  position: relative;
  &.filled:after {
    content: "";
    position: absolute;
    top: 7px;
    right: 7px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--warn);
  }
  &.open {
    background: rgba(40, 40, 52, 0.95);
  }
}

.notes-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: min(380px, calc(100vw - 16px));
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transform-origin: top right;
  z-index: 95;
  header {
    h4 {
      margin: 0;
      font-size: 1em;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    small {
      color: rgba(255, 255, 255, 0.55);
      font-size: 0.75em;
    }
  }
}

.names {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  button {
    font: inherit;
    font-size: 0.72em;
    color: white;
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.06);
    cursor: pointer;
    &:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    &.me {
      border-color: var(--accent);
    }
  }
}

textarea {
  font: inherit;
  font-size: 0.9em;
  line-height: 1.45;
  color: white;
  height: min(45vh, 360px);
  min-height: 120px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(0, 0, 0, 0.35);
  outline: none;
  resize: vertical;
  &:focus {
    border-color: var(--accent);
  }
}

footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  .count {
    font-size: 0.75em;
    color: rgba(255, 255, 255, 0.5);
  }
  .btn {
    font-size: 0.8em;
    padding: 4px 12px;
  }
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 150ms,
    transform 150ms;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-4px);
}

@media (max-width: 600px) {
  .notes-panel {
    position: fixed;
    top: calc(max(8px, env(safe-area-inset-top)) + 48px);
    right: 8px;
  }
  textarea {
    height: 40dvh;
  }
}
</style>
