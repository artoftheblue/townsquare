<template>
  <Transition name="dialog">
    <div
      v-if="ui.dialog"
      :key="ui.dialog.id"
      class="dialog-backdrop"
      @mousedown.self="cancel"
    >
      <form
        class="dialog panel"
        :class="{ danger: ui.dialog.danger }"
        role="dialog"
        aria-modal="true"
        @submit.prevent="submit"
        @keydown.esc.stop.prevent="cancel"
      >
        <h3>{{ ui.dialog.title }}</h3>
        <p v-if="ui.dialog.message">{{ ui.dialog.message }}</p>
        <textarea
          v-if="ui.dialog.input === 'long'"
          ref="field"
          v-model="value"
          rows="4"
          :placeholder="ui.dialog.placeholder"
          @keydown.enter.ctrl.prevent="submit"
        ></textarea>
        <input
          v-else-if="ui.dialog.input"
          ref="field"
          v-model="value"
          type="text"
          :placeholder="ui.dialog.placeholder"
        />
        <div v-if="ui.dialog.stepper" class="setting">
          <span>{{ ui.dialog.stepper.label }}</span>
          <span class="stepper">
            <button type="button" aria-label="Less" @click="nudge(-1)">
              <font-awesome-icon icon="minus" />
            </button>
            <output>
              {{ ui.dialog.stepper.value }} {{ ui.dialog.stepper.unit }}
            </output>
            <button type="button" aria-label="More" @click="nudge(1)">
              <font-awesome-icon icon="plus" />
            </button>
          </span>
        </div>
        <div class="actions">
          <button
            v-if="ui.dialog.cancel"
            type="button"
            class="btn ghost"
            @click="cancel"
          >
            {{ ui.dialog.cancel }}
          </button>
          <span v-if="ui.dialog.choices" ref="choices" class="choices">
            <button
              v-for="choice in ui.dialog.choices"
              :key="choice.value"
              type="button"
              class="btn"
              :class="choice.kind || 'primary'"
              @click="choose(choice.value)"
            >
              <font-awesome-icon v-if="choice.icon" :icon="choice.icon" />
              {{ choice.label }}
            </button>
          </span>
          <button
            v-else
            ref="confirm"
            type="submit"
            class="btn"
            :class="ui.dialog.danger ? 'danger' : 'primary'"
          >
            {{ ui.dialog.confirm }}
          </button>
        </div>
      </form>
    </div>
  </Transition>
</template>

<script>
import { ui, closeDialog } from "../ui.js";

export default {
  data() {
    return { ui, value: "" };
  },
  watch: {
    "ui.dialog"(dialog) {
      if (!dialog) return;
      this.value = dialog.value || "";
      this.$nextTick(() => {
        const target =
          this.$refs.field ||
          this.$refs.confirm ||
          (this.$refs.choices && this.$refs.choices.querySelector("button"));
        if (!target) return;
        target.focus();
        if (this.$refs.field && this.$refs.field.select) {
          this.$refs.field.select();
        }
      });
    },
  },
  methods: {
    submit() {
      if (this.ui.dialog.choices) return;
      closeDialog(this.ui.dialog.input ? this.value : true);
    },
    nudge(direction) {
      const { stepper } = this.ui.dialog;
      const value = stepper.value + direction * stepper.step;
      stepper.value = Math.min(stepper.max, Math.max(stepper.min, value));
    },
    choose(value) {
      closeDialog(value);
    },
    cancel() {
      closeDialog(this.ui.dialog.input ? null : false);
    },
  },
};
</script>

<style lang="scss">
.dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(2px);
}

.dialog {
  width: min(420px, 100%);
  padding: 18px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  h3 {
    margin: 0;
    font-family: PiratesBay, sans-serif;
    font-weight: normal;
    font-size: 1.3em;
    line-height: 1.2;
  }

  p {
    margin: 0;
    text-align: center;
    color: rgba(255, 255, 255, 0.8);
    line-height: 1.35;
  }

  input,
  textarea {
    width: 100%;
    font: inherit;
    color: white;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    padding: 8px 10px;
    outline: none;
    resize: vertical;
    &:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(31, 101, 255, 0.3);
    }
  }

  .setting {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .stepper button {
    width: 36px;
    height: 36px;
  }

  .actions {
    display: flex;
    justify-content: center;
    gap: 8px;
  }

  .choices {
    display: contents;
  }
}

@media (max-width: 600px), (max-height: 499.98px) {
  .dialog-backdrop:not(.composer-backdrop) {
    align-items: flex-start;
    padding-top: 14dvh;
  }
}

.dialog-enter-active,
.dialog-leave-active {
  transition: opacity 160ms ease;
  .dialog {
    transition: transform 200ms cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
}
.dialog-enter-from,
.dialog-leave-to {
  opacity: 0;
  .dialog {
    transform: translateY(12px) scale(0.96);
  }
}
</style>
