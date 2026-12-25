<template>
  <TransitionGroup tag="ul" name="toast" class="toasts">
    <li v-for="item in ui.toasts" :key="item.id" :class="['panel', item.kind]">
      <font-awesome-icon :icon="icons[item.kind] || icons.info" />
      <span>{{ item.text }}</span>
    </li>
  </TransitionGroup>
</template>

<script>
import { ui } from "../ui.js";

export default {
  data() {
    return {
      ui,
      icons: {
        info: "circle-info",
        success: "circle-check",
        error: "triangle-exclamation",
        warn: "hourglass-end",
      },
    };
  },
};
</script>

<style lang="scss">
.toasts {
  position: fixed;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 280;
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  width: min(440px, calc(100vw - 24px));

  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    font-size: 0.9em;
    &.success svg {
      color: #3ddc84;
    }
    &.error svg {
      color: #ff5a5f;
    }
    &.info svg {
      color: #6ea8ff;
    }
    &.warn {
      border-color: var(--warn);
      svg {
        color: var(--warn);
      }
    }
  }
}

.toasts {
  @media (max-width: 600px) {
    bottom: auto;
    top: max(64px, calc(env(safe-area-inset-top) + 56px));
    flex-direction: column-reverse;
  }
}

.toast-enter-active,
.toast-leave-active {
  transition: all 250ms ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
</style>
