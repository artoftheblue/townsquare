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
        <CloseButton @click="cancel" />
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
        <div v-if="ui.dialog.slider" class="setting">
          <span>{{ ui.dialog.slider.label }}</span>
          <RangeSlider
            v-model="ui.dialog.slider.value"
            :min="ui.dialog.slider.min"
            :max="ui.dialog.slider.max"
            :step="ui.dialog.slider.step"
            :label="ui.dialog.slider.label"
          />
          <output>
            {{ ui.dialog.slider.value }} {{ ui.dialog.slider.unit }}
          </output>
        </div>
        <div v-if="ui.dialog.segments" class="segments">
          <button
            v-for="option in ui.dialog.segments.options"
            :key="option.value"
            type="button"
            :class="{ active: ui.dialog.segments.value === option.value }"
            :aria-pressed="ui.dialog.segments.value === option.value"
            @click="ui.dialog.segments.value = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <div class="actions">
          <button
            v-if="ui.dialog.cancel"
            ref="cancel"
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
import CloseButton from "./CloseButton.vue";
import RangeSlider from "./RangeSlider.vue";

export default {
  components: { CloseButton, RangeSlider },
  data() {
    return { ui, value: "" };
  },
  watch: {
    "ui.dialog"(dialog) {
      if (!dialog) return;
      this.value = dialog.value || "";
      this.$nextTick(() => {
        const target =
          (dialog.isCareful && this.$refs.cancel) ||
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

  > .close {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 1;
  }

  h3 {
    margin: 0;
    padding: 0 30px;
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

  input[type="text"],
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
    gap: 12px;
    span {
      flex: none;
    }
    output {
      flex: none;
      min-width: 3em;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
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

@media (hover: none) {
  .segments button {
    min-height: 40px;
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
