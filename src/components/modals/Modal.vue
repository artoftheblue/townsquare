<template>
  <div class="modal-backdrop" @click="close">
    <div
      class="modal"
      :class="{ maximized: isMaximized }"
      role="dialog"
      aria-labelledby="modalTitle"
      aria-describedby="modalDescription"
      @click.stop=""
    >
      <div class="top-right-buttons">
        <button
          class="top-right-button resize"
          :aria-label="isMaximized ? 'Smaller' : 'Full screen'"
          @click="isMaximized = !isMaximized"
        >
          <font-awesome-icon :icon="isMaximized ? 'compress' : 'expand'" />
        </button>
        <button class="top-right-button" aria-label="Close" @click="close">
          <font-awesome-icon icon="xmark" />
        </button>
      </div>
      <div class="slot">
        <slot></slot>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  emits: ["close"],
  data: function () {
    return {
      isMaximized: false,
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
  padding: 10px 20px;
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
  .shortcuts & {
    overflow-y: auto;
  }

  .editions &,
  .shortcuts & {
    max-height: calc(100% - 24px);
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  }

  .roles &,
  .characters & {
    max-height: 100%;
    max-width: 60%;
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

  > .top-right-buttons {
    position: absolute;
    z-index: 100;
    top: 10px;
    right: 12px;
    display: flex;
    gap: 6px;
    > .top-right-button {
      width: 32px;
      height: 32px;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.8em;
      color: white;
      cursor: pointer;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.15);
      background: rgba(255, 255, 255, 0.08);
      transition: background 150ms;
      &:hover {
        background: rgba(255, 255, 255, 0.2);
      }
    }
  }

  > .slot {
    max-height: 100%;
    position: initial;
    > h3:first-child {
      padding: 0 72px;
      @media (max-width: 600px) {
        padding: 0 76px 0 4px;
        text-align: left;
      }
    }
  }
}

.maximized {
  background: rgba(0, 0, 0, 0.95);
  padding: 0;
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
    padding: 10px;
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
    padding: 0;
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
        padding: 0 48px 6px 4px;
        display: flex;
        align-items: center;
        text-align: left;
        line-height: 1.15;
      }
    }
    > .top-right-buttons {
      top: 8px;
      right: 8px;
      .top-right-button {
        width: 42px;
        height: 42px;
        font-size: 1em;
        background: rgb(44, 44, 52);
      }
      .resize {
        display: none;
      }
    }
  }
  .maximized {
    width: 100%;
  }
}
</style>
