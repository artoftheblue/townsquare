import { createApp } from "vue";
import App from "./App.vue";
import store from "./store";
import { iconUrl, editionUrl } from "./assets";
import "./theme.scss";
import { library } from "@fortawesome/fontawesome-svg-core";
import { fas } from "@fortawesome/free-solid-svg-icons";
import { fab } from "@fortawesome/free-brands-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";

library.add(fas, fab);

const app = createApp(App);
app.config.globalProperties.$iconUrl = iconUrl;
app.config.globalProperties.$editionUrl = editionUrl;
app.use(store).component("font-awesome-icon", FontAwesomeIcon).mount("#root");
