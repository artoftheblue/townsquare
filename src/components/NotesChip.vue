<template>
  <div v-if="visible" ref="root" class="notes">
    <button
      class="chip notes-chip"
      :class="{ open: ui.notesPanel, filled: tabs.some((tab) => tab.isFilled) }"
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
        </header>
        <div v-if="tabs.length > 1" ref="tabs" class="tabs" role="tablist">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="tab.seat === seat"
            :class="{
              active: tab.seat === seat,
              filled: tab.isFilled,
              me: tab.isMe,
            }"
            @mousedown.prevent
            @click="select(tab)"
          >
            {{ tab.label }}
          </button>
        </div>
        <textarea
          ref="text"
          :value="text"
          spellcheck="false"
          :aria-label="label"
          @input="write($event.target.value)"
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
import { isTouch, ui, askConfirm } from "../ui.js";
import { seatName } from "../seats.js";

export default {
  data() {
    return { ui, open: 0 };
  },
  computed: {
    ...mapState(["session"]),
    ...mapState("players", ["players"]),
    seat() {
      const { seatNotes } = this.session;
      const seat = seatNotes.findIndex(({ key }) => key === this.open);
      return seat < this.players.length ? seat : -1;
    },
    text() {
      const { notes, seatNotes } = this.session;
      return this.seat < 0 ? notes : seatNotes[this.seat].text;
    },
    label() {
      return this.tabs[this.seat + 1].label;
    },
    tabs() {
      const { notes, seatNotes, playerId } = this.session;
      return [
        { key: 0, seat: -1, label: "General", isFilled: !!notes.trim() },
        ...seatNotes
          .slice(0, this.players.length)
          .map(({ key, text }, seat) => ({
            key,
            seat,
            label: seatName(this.players[seat], seat),
            isFilled: !!text.trim(),
            isMe: !!playerId && this.players[seat].id === playerId,
          })),
      ];
    },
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
        this.showTab(!isTouch());
      }
    },
    seat() {
      if (ui.notesPanel) this.showTab(false);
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
    showTab(isFocused) {
      this.$nextTick(() => {
        const { text, tabs } = this.$refs;
        if (!text) return;
        if (isFocused) text.focus({ preventScroll: true });
        text.setSelectionRange(text.value.length, text.value.length);
        text.scrollTop = text.scrollHeight;
        const active = tabs && tabs.querySelector(".active");
        if (active)
          tabs.scrollLeft =
            active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
      });
    },
    select({ key }) {
      const { text } = this.$refs;
      const isTyping = document.activeElement === text;
      text.blur();
      this.open = key;
      if (isTyping || !isTouch()) text.focus({ preventScroll: true });
      this.showTab(false);
    },
    write(value) {
      const { seatNotes } = this.session;
      if (this.seat < 0) {
        this.$store.commit("session/setNotes", value);
      } else {
        this.$store.commit(
          "session/setSeatNotes",
          seatNotes.map((note, seat) =>
            seat === this.seat ? { ...note, text: value } : note,
          ),
        );
      }
    },
    async clear() {
      const { open } = this;
      const title =
        this.seat < 0
          ? "Clear your general notes?"
          : `Clear your notes on ${this.label}?`;
      const sure = await askConfirm(title, {
        message: "This can’t be undone.",
        confirm: "Clear",
        danger: true,
      });
      if (!sure || (open && this.seat < 0)) return;
      this.write("");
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
  max-height: calc(100dvh - 72px);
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
  }
}

.tabs {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 5px;
  button {
    position: relative;
    flex: none;
    max-width: 10em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: inherit;
    font-size: 0.75em;
    color: rgba(255, 255, 255, 0.7);
    padding: 3px 10px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.06);
    cursor: pointer;
    transition:
      color 150ms,
      background 150ms;
    &:hover {
      color: white;
      background: rgba(255, 255, 255, 0.14);
    }
    &.me {
      border-color: var(--accent);
    }
    &.filled {
      padding-right: 19px;
      &:after {
        content: "";
        position: absolute;
        top: calc(50% - 3px);
        right: 8px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--warn);
      }
    }
    &.active {
      color: white;
      background: var(--accent);
      border-color: var(--accent);
    }
  }
}

textarea {
  font: inherit;
  font-size: max(16px, 0.9em);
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

@media (max-height: 499.98px) {
  .notes-panel {
    position: fixed;
    top: 8px;
    right: calc(56px + env(safe-area-inset-right));
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
    width: min(520px, calc(100vw - 72px));
    padding: 10px 14px;
  }
  .notes-panel header {
    display: none;
  }
  textarea {
    height: 40dvh;
    min-height: 90px;
  }
}

@media (hover: none) {
  .tabs {
    flex-wrap: nowrap;
    gap: 7px;
    margin: 0 -14px;
    padding: 0 14px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    button {
      min-height: 38px;
      padding: 4px 13px;
      font-size: 0.85em;
      &.filled {
        padding-right: 24px;
        &:after {
          right: 11px;
        }
      }
    }
  }
}
</style>
