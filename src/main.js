import { createApp } from "vue";
import App from "./App.vue";
import store from "./store";
import { iconUrl, editionUrl } from "./assets";
import "./theme.scss";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import "./icons.js";

const app = createApp(App);
app.config.globalProperties.$iconUrl = iconUrl;
app.config.globalProperties.$editionUrl = editionUrl;
app.use(store).component("font-awesome-icon", FontAwesomeIcon).mount("#root");
