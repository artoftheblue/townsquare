<template>
  <div class="list-zoom">
    <font-awesome-icon icon="magnifying-glass" />
    <RangeSlider
      :model-value="grimoire.listZoom"
      :min="LIST_ZOOM.min"
      :max="LIST_ZOOM.max"
      :step="LIST_ZOOM.step"
      :text="`${grimoire.listZoom}%`"
      label="Zoom"
      @update:model-value="setListZoom"
    />
  </div>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import RangeSlider from "./RangeSlider.vue";
import { LIST_ZOOM } from "../layout.js";

export default {
  components: { RangeSlider },
  computed: {
    LIST_ZOOM: () => LIST_ZOOM,
    ...mapState(["grimoire"]),
  },
  methods: mapMutations(["setListZoom"]),
};
</script>

<style lang="scss" scoped>
.list-zoom {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 170px;
  padding: 0 8px;
  pointer-events: auto;
  svg {
    flex: none;
    width: 16px;
    height: 16px;
    opacity: 0.8;
  }
}

@media screen and (max-width: 999.98px) and (min-height: 500px) {
  .list-zoom {
    position: absolute;
    top: 44px;
    left: 0;
    right: 0;
    width: auto;
    max-width: 320px;
    margin: 0 auto;
  }
}
</style>
