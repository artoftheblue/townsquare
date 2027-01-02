<template>
  <div v-if="visible" ref="root" class="notes">
    <button
      class="chip notes-chip"
      :class="{
        open: ui.notesPanel,
        filled: isFilled,
      }"
      title="Notes"
      aria-label="Notes"
      @click="toggle"
    >
      <font-awesome-icon icon="pen-to-square" />
    </button>

    <Transition name="pop">
      <div
        v-if="ui.notesPanel"
        class="notes-panel panel"
        @keydown.esc.stop="isAdding ? stopAdding() : close()"
      >
        <header>
          <h4>
            <font-awesome-icon icon="pen-to-square" />
            Notes
          </h4>
          <CloseButton @click="close" />
        </header>
        <div class="book">
          <div class="side">
            <div
              ref="tabs"
              class="tabs"
              role="tablist"
              aria-orientation="vertical"
            >
              <button
                v-for="item in tabs"
                :key="item.key"
                type="button"
                role="tab"
                :title="item.title"
                :aria-selected="!isAdding && item === tab"
                :class="{ active: !isAdding && item === tab }"
                @mousedown.prevent
                @click="select(item.key)"
              >
                {{ item.title }}
              </button>
            </div>
            <button
              type="button"
              class="add"
              :class="{ active: isAdding }"
              title="Add a tab"
              aria-label="Add a tab"
              @click="isAdding ? stopAdding() : startAdding()"
            >
              <font-awesome-icon icon="plus" />
            </button>
          </div>
          <form v-if="isAdding" class="page adding" @submit.prevent="create">
            <div class="title">
              <input
                ref="title"
                :value="title"
                type="text"
                maxlength="40"
                placeholder="Title"
                aria-label="Title"
                autocomplete="off"
                spellcheck="false"
                @input="title = $event.target.value"
              />
              <button
                class="btn icon primary"
                :disabled="!title.trim()"
                aria-label="Add"
              >
                <font-awesome-icon icon="check" />
              </button>
            </div>
          </form>
          <div v-else-if="tab.rows" class="page">
            <NoteList :key="tab.key" :rows="tab.rows" @write="writeRow" />
          </div>
          <div v-else class="sheet">
            <div class="page paper" :class="{ numbered }">
              <div v-if="numbered" class="numbers" aria-hidden="true">
                <div ref="numbers">
                  <p
                    v-for="(line, index) in tab.text.split('\n')"
                    :key="index"
                    :data-line="index + 1"
                    v-text="line || '\u200b'"
                  ></p>
                </div>
              </div>
              <textarea
                ref="text"
                :value="tab.text"
                spellcheck="false"
                :aria-label="tab.title"
                @input="write($event.target.value)"
                @scroll="alignNumbers"
              ></textarea>
              <button
                v-if="tab.key || tab.text"
                ref="trash"
                type="button"
                class="trash"
                :title="tab.key ? 'Delete tab' : 'Clear'"
                :aria-label="tab.key ? 'Delete tab' : 'Clear'"
                @click="tab.key ? remove() : clear()"
              >
                <font-awesome-icon icon="trash-can" />
              </button>
            </div>
            <button
              type="button"
              class="divider"
              title="Line numbers"
              aria-label="Line numbers"
              :aria-pressed="numbered"
              @mousedown.prevent
              @click="toggleNumbers"
            ></button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { isTouch, ui, askConfirm } from "../ui.js";
import { seatName } from "../seats.js";
import { newTab } from "../store/notes.js";
import { phaseLabel } from "../phase.js";
import CloseButton from "./CloseButton.vue";
import NoteList from "./NoteList.vue";

const isSame = (a, b) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

const isPhaseNote = ({ phase }) => Number.isInteger(phase);

const textOf = (tab) => (tab ? tab.text : "");

export default {
  components: { CloseButton, NoteList },
  data() {
    return {
      ui,
      open: 0,
      isAdding: false,
      title: "",
      numbered: !!localStorage.getItem("noteNumbers"),
    };
  },
  computed: {
    ...mapState(["session"]),
    ...mapState("players", ["players"]),
    tabs() {
      const { notes, noteTabs } = this.session;
      return [
        { key: 0, title: "General", text: notes },
        ...(this.players.length
          ? [{ key: "players", title: "Players", rows: this.playerRows }]
          : []),
        { key: "days", title: "Days", rows: this.dayRows },
        ...noteTabs.filter((tab) => !tab.seat && !isPhaseNote(tab)),
      ];
    },
    tab() {
      return this.tabs.find(({ key }) => key === this.open) || this.tabs[0];
    },
    isFilled() {
      const { notes, noteTabs } = this.session;
      return [notes, ...noteTabs.map(({ text }) => text)].some((text) =>
        text.trim(),
      );
    },
    playerRows() {
      const { noteSeats, noteTabs } = this.session;
      return this.players.slice(0, noteSeats.length).map((player, index) => {
        const { key: seat } = noteSeats[index];
        return {
          key: seat,
          seat,
          title: seatName(player, index),
          text: textOf(noteTabs.find((tab) => tab.seat === seat)),
        };
      });
    },
    dayRows() {
      const { phase: now, noteTabs } = this.session;
      const written = noteTabs.filter(isPhaseNote).map(({ phase }) => phase);
      const length = Math.max(now, ...written) + 1;
      return Array.from({ length }, (_, phase) => ({
        key: phase,
        phase,
        title: phaseLabel(phase),
        text: textOf(noteTabs.find((tab) => tab.phase === phase)),
        isCurrent: phase === now,
      })).filter(({ phase, text }) => phase <= now || text);
    },
    visible() {
      return this.players.length > 0 || !!this.session.sessionId;
    },
  },
  watch: {
    "ui.notesPanel"(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
      this.isAdding = false;
      if (open) {
        ui.timerPanel = false;
        this.showTab(!isTouch());
      }
    },
    "ui.timerPanel"(open) {
      if (open) ui.notesPanel = false;
    },
  },
  mounted() {
    window.addEventListener("resize", this.alignNumbers);
  },
  updated() {
    this.alignNumbers();
  },
  beforeUnmount() {
    window.removeEventListener("resize", this.alignNumbers);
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
    toggleNumbers() {
      this.numbered = !this.numbered;
      if (this.numbered) {
        localStorage.setItem("noteNumbers", 1);
      } else {
        localStorage.removeItem("noteNumbers");
      }
    },
    alignNumbers() {
      const { text, numbers, trash } = this.$refs;
      if (!text) return;
      if (trash) {
        trash.style.right = `${text.offsetWidth - text.clientWidth + 5}px`;
      }
      if (!numbers) return;
      numbers.style.width = `${text.clientWidth}px`;
      numbers.style.transform = `translateY(${-text.scrollTop}px)`;
    },
    showTab(isFocused) {
      this.$nextTick(() => {
        const { text, tabs } = this.$refs;
        if (!tabs) return;
        if (text) {
          if (isFocused) text.focus({ preventScroll: true });
          text.setSelectionRange(text.value.length, text.value.length);
          text.scrollTop = text.scrollHeight;
        }
        const active = tabs.querySelector(".active");
        if (active) {
          tabs.scrollTop =
            active.offsetTop - (tabs.clientHeight - active.offsetHeight) / 2;
        }
      });
    },
    select(key) {
      const { activeElement } = document;
      const { text, title } = this.$refs;
      const isTyping =
        !!activeElement && (activeElement === text || activeElement === title);
      if (text) text.blur();
      this.open = key;
      this.isAdding = false;
      this.showTab(isTyping || !isTouch());
    },
    startAdding() {
      this.title = "";
      this.isAdding = true;
      this.$nextTick(() => this.$refs.title.focus({ preventScroll: true }));
    },
    stopAdding() {
      this.select(this.tab.key);
    },
    create() {
      const title = this.title.trim();
      if (!title) return;
      const tab = this.tabs.find((tab) => isSame(tab.title, title));
      if (tab) {
        this.select(tab.key);
      } else {
        this.add(newTab(title));
      }
    },
    add(tab) {
      this.$store.commit("session/setNoteTabs", [
        ...this.session.noteTabs,
        tab,
      ]);
      this.select(tab.key);
    },
    write(value) {
      const { key } = this.tab;
      if (!key) {
        this.$store.commit("session/setNotes", value);
        return;
      }
      this.$store.commit(
        "session/setNoteTabs",
        this.session.noteTabs.map((tab) =>
          tab.key === key ? { ...tab, text: value } : tab,
        ),
      );
    },
    writeRow({ seat = null, phase = null, title }, text) {
      const { noteTabs } = this.session;
      const isRow = (tab) => (seat ? tab.seat === seat : tab.phase === phase);
      const old = noteTabs.find(isRow);
      const others = noteTabs.filter((tab) => tab !== old);
      const row = old ? { ...old, text } : newTab(title, { seat, phase, text });
      this.$store.commit(
        "session/setNoteTabs",
        text ? [...others, row] : others,
      );
    },
    async remove() {
      const { key, title, text } = this.tab;
      if (text.trim()) {
        const sure = await askConfirm(`Delete the ${title} tab?`, {
          message: "This can’t be undone.",
          confirm: "Delete",
          danger: true,
        });
        if (!sure) return;
      }
      const index = this.tabs.findIndex((tab) => tab.key === key);
      if (index < 1) return;
      const { key: next } = this.tabs[index - 1];
      this.$store.commit(
        "session/setNoteTabs",
        this.session.noteTabs.filter((tab) => tab.key !== key),
      );
      this.select(next);
    },
    async clear() {
      const sure = await askConfirm("Clear your general notes?", {
        message: "This can’t be undone.",
        confirm: "Clear",
        danger: true,
      });
      if (sure) this.$store.commit("session/setNotes", "");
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
  --page: #0b0b11;
  --line: rgba(255, 255, 255, 0.2);
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: min(500px, calc(100vw - 16px));
  max-height: calc(100dvh - 72px);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transform-origin: top right;
  z-index: 95;
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: -6px -6px -4px 0;
    h4 {
      margin: 0;
      font-size: 1em;
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }
}

.book {
  position: relative;
  display: flex;
  height: min(48vh, 400px);
  min-height: 120px;
}

.side {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  max-width: 132px;
  margin-right: -1px;
  padding-top: 8px;
  z-index: 1;
  button {
    flex: none;
    max-width: 100%;
    font: inherit;
    font-size: 0.82em;
    line-height: 1.3;
    color: rgba(255, 255, 255, 0.6);
    padding: 5px 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-right-color: var(--line);
    border-radius: 8px 0 0 8px;
    background: none;
    cursor: pointer;
    transition: color 150ms;
    &:hover {
      color: white;
    }
    &.active {
      color: white;
      background: var(--page);
      border-color: var(--line);
      border-right-color: var(--page);
    }
  }
}

.side .add {
  padding: 5px 8px;
}

.tabs {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  max-width: 100%;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  button {
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.sheet {
  position: relative;
  flex: 1;
  min-width: 0;
}

.page {
  flex: 1;
  min-width: 0;
  color: white;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--page);
}

.paper {
  position: relative;
  height: 100%;
  overflow: hidden;
  font-size: max(16px, 0.9em);
  line-height: 1.45;
  textarea,
  .numbers p {
    padding: 0 38px 0 12px;
  }
  &.numbered textarea,
  &.numbered .numbers p {
    padding-left: 42px;
  }
  textarea {
    display: block;
    width: 100%;
    height: 100%;
    font: inherit;
    color: inherit;
    padding-top: 10px;
    padding-bottom: 10px;
    border: 0;
    outline: none;
    resize: none;
    background: none;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  }
}

.trash {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 30px;
  height: 30px;
  padding: 0;
  font: inherit;
  font-size: 17px;
  color: #ff5252;
  background: none;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  &:hover,
  &:focus-visible {
    background: rgba(255, 82, 82, 0.2);
    outline: none;
  }
}

.numbers {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: transparent;
  pointer-events: none;
  user-select: none;
  div {
    padding: 10px 0;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    &:before {
      content: attr(data-line);
      position: absolute;
      left: 0;
      width: 30px;
      font-size: 0.75em;
      line-height: calc(1.45em / 0.75);
      text-align: right;
      font-variant-numeric: tabular-nums;
      color: rgba(255, 255, 255, 0.35);
    }
  }
}

.divider {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -7px;
  width: 13px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  z-index: 2;
  &:after {
    content: "";
    position: absolute;
    inset: 8px 5px;
    border-radius: 2px;
    background: transparent;
    transition: background 150ms;
  }
  &:focus-visible:after {
    background: var(--accent);
  }
  @media (hover: hover) {
    &:hover:after {
      background: var(--accent);
    }
  }
  &:focus-visible {
    outline: none;
  }
}

.adding {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  .title {
    display: flex;
    gap: 8px;
  }
  input {
    flex: 1;
    min-width: 0;
    font: inherit;
    font-size: max(16px, 0.9em);
    color: white;
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: rgba(255, 255, 255, 0.06);
    outline: none;
    &:focus {
      border-color: var(--accent);
    }
  }
  .btn.icon {
    flex: none;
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
    padding: 12px;
  }
  .book {
    height: 48dvh;
  }
  .side {
    max-width: 104px;
  }
}

@media (max-height: 499.98px) {
  .notes-panel {
    position: fixed;
    top: 8px;
    right: calc(56px + env(safe-area-inset-right));
    max-height: calc(100dvh - 16px);
    width: min(560px, calc(100vw - 72px));
    padding: 10px 6px 10px 14px;
    flex-direction: row-reverse;
    gap: 4px;
  }
  .notes-panel header {
    align-items: flex-start;
    margin: -4px 0 0;
    h4 {
      display: none;
    }
  }
  .book {
    flex: 1;
    min-width: 0;
    height: 100dvh;
  }
}

@media (hover: none) {
  .side button {
    min-height: 40px;
  }
  .side .add {
    width: 40px;
  }
  .divider {
    left: -12px;
    width: 23px;
    &:after {
      inset: 8px 10px;
    }
  }
}
</style>
