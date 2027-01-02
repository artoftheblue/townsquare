<template>
  <div class="modal-backdrop" @click="close">
    <div
      class="modal"
      :class="{
        maximized: isMaximized,
        scrolled: isScrolled,
        equipped: !!$slots.tools,
      }"
      role="dialog"
      aria-labelledby="modalTitle"
      aria-describedby="modalDescription"
      @click.stop=""
    >
      <div class="bar">
        <div class="tools">
          <slot name="tools"></slot>
        </div>
        <button
          type="button"
          class="bare resize"
          :title="isMaximized ? 'Smaller' : 'Full screen'"
          :aria-label="isMaximized ? 'Smaller' : 'Full screen'"
          @click="isMaximized = !isMaximized"
        >
          <font-awesome-icon :icon="isMaximized ? 'compress' : 'expand'" />
        </button>
        <CloseButton @click="close" />
      </div>
      <div class="slot" @scroll="isScrolled = $event.target.scrollTop > 2">
        <slot></slot>
      </div>
    </div>
  </div>
</template>

<script>
import CloseButton from "../CloseButton.vue";

export default {
  components: { CloseButton },
  emits: ["close"],
  data: function () {
    return {
      isMaximized: false,
      isScrolled: false,
    };
  },
  methods: {
    close() {
      this.$emit("close");
    },
  },
};
</script>

<style lang="scss">
.modal-backdrop {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  background-color: rgba(0, 0, 0, 0.3);
  display: flex;
  justify-content: center;
  align-items: center;
  pointer-events: auto;
  z-index: 100;
}

.modal {
  background: rgba(0, 0, 0, 0.8);
  border-radius: 10px;
  box-shadow: 2px 2px 20px 1px #000;
  display: flex;
  flex-direction: column;
  max-height: 80%;
  max-width: 80%;

  .vote-history &,
  .night-reference &,
  .characters &,
  .editions &,
  .shortcuts &,
  .packed &,
  &.maximized {
    overflow: hidden;
    > .slot {
      min-height: 0;
      overflow: hidden auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
    }
  }

  .editions &,
  .shortcuts &,
  .chooser &,
  .night-reference &,
  .characters & {
    max-height: calc(100% - 24px);
  }

  .chooser &,
  .roles & {
    max-width: min(92%, 1700px);
  }

  .night-reference &:not(.maximized),
  .characters &:not(.maximized) {
    width: min(95%, 1900px);
    max-width: none;
    height: calc(100% - 24px);
  }

  .night-reference &,
  .characters & {
    > .slot {
      flex: 1;
    }
  }

  .roles & {
    max-height: 100%;
  }

  ul {
    list-style-type: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    align-items: center;
    justify-content: center;
    line-height: 100%;
  }

  > .bar {
    position: absolute;
    z-index: 100;
    top: 5px;
    left: 8px;
    right: 8px;
    display: flex;
    pointer-events: none;
    > .tools {
      position: static;
      margin-right: auto;
      display: flex;
    }
    button {
      pointer-events: auto;
    }
  }

  > .slot {
    max-height: 100%;
    padding: 10px 20px;
    > h3:first-child,
    > div > h3:first-child {
      position: sticky;
      top: 0;
      z-index: 10;
      margin: 0;
      padding: 0 76px;
      &:before {
        content: "";
        position: absolute;
        z-index: -1;
        inset: -10px -20px -6px;
        background: rgb(12, 12, 16);
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.6);
        opacity: 0;
        transition: opacity 150ms;
      }
    }
  }

  &.scrolled > .slot {
    > h3:first-child:before,
    > div > h3:first-child:before {
      opacity: 1;
    }
  }
}

.maximized {
  background: rgba(0, 0, 0, 0.95);
  border-radius: 0;
  height: 100%;
  width: 100%;
  max-width: 100%;
  max-height: 100%;
  display: flex;
  align-content: center;
  justify-content: center;
  .roles &,
  .characters & {
    max-width: 100%;
  }
}

.modal-backdrop {
  animation: modal-fade 0.2s ease;
}

@keyframes modal-fade {
  from {
    opacity: 0;
  }
}

@media screen and (max-width: 767.98px), (max-height: 499.98px) {
  .modal-backdrop .modal {
    width: auto;
    max-width: calc(100vw - 16px);
    max-height: calc(100dvh - 16px);
    overflow: hidden;
    background: rgba(10, 10, 14, 0.94);
    > .slot {
      min-height: 0;
      padding: 12px 12px 14px;
      overflow-y: auto;
      overscroll-behavior: contain;
      > h3:first-child,
      > div > h3:first-child {
        min-height: 40px;
        padding: 0 44px 6px 4px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        text-align: left;
        line-height: 1.15;
        &:before {
          inset: -12px -12px 0;
        }
      }
    }
    &.equipped > .slot {
      > h3:first-child,
      > div > h3:first-child {
        padding-right: 88px;
      }
    }
    > .bar {
      top: 8px;
      right: 6px;
      > .tools {
        margin: 0 0 0 auto;
      }
      .resize {
        display: none;
      }
    }
  }
  .night-reference,
  .characters {
    .modal:not(.maximized) {
      width: calc(100vw - 16px);
      height: calc(100dvh - 16px);
    }
  }
  .maximized {
    width: 100%;
  }
}
</style>
