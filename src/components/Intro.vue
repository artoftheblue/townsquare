<template>
  <div class="intro">
    <img :src="'static/apple-icon.png'" alt="" class="logo" />
    <div>
      Welcome to the (unofficial)
      <b>Virtual Town Square and Grimoire</b> for Blood on the Clocktower!
      <template v-if="!session.sessionId">
        Open the
        <span class="button" @click="toggleMenu">
          <font-awesome-icon icon="bars" /> Menu
        </span>
        and choose <b>Join the game</b> or <b>Be the Storyteller</b>.
      </template>
      <template v-else-if="session.isSpectator">
        You're in the game. The town appears once the Storyteller sets it up. To
        run the game yourself, open the
        <span class="button" @click="toggleMenu">
          <font-awesome-icon icon="bars" /> Menu
        </span>
        and choose <b>Be the Storyteller</b>.
      </template>
      <template v-else>
        Add players through the
        <span class="button" @click="$emit('players')">
          <font-awesome-icon icon="bars" /> Menu
        </span>
        on the top right or by pressing <b>[A]</b>.
      </template>
      <br />
      <div class="footer">
        This project is free and open source and can be found on
        <a href="https://github.com/bra1n/townsquare" target="_blank">GitHub</a
        >. It is not affiliated with The Pandemonium Institute. "Blood on the
        Clocktower" is a trademark of Steven Medway and The Pandemonium
        Institute.
      </div>
    </div>
    <a
      v-if="language === 'zh-CN'"
      class="redirect"
      href="https://clocktower.gstonegames.com"
    >
      <img src="../assets/gstone.webp" class="gstone" alt="" />
      你想使用中文版魔典吗？
    </a>
  </div>
</template>

<script>
import { mapMutations, mapState } from "vuex";

export default {
  emits: ["players"],
  data() {
    return {
      language: window.navigator.userLanguage || window.navigator.language,
    };
  },
  computed: mapState(["session"]),
  methods: mapMutations(["toggleMenu"]),
};
</script>

<style scoped lang="scss">
// Intro
.intro {
  text-align: center;
  width: min(640px, 92vw);
  font-size: 120%;
  position: absolute;
  padding: 10px;
  background: rgba(0, 0, 0, 0.5);
  border: 3px solid black;
  border-radius: 10px;
  z-index: 3;
  display: flex;
  justify-content: center;
  a {
    color: white;
  }
  a.redirect {
    display: block;
    text-decoration: none;
    position: absolute;
    top: 100%;
    margin-top: 2vh;
    padding: 10px;
    background: rgba(0, 0, 0, 0.5);
    border: 3px solid black;
    border-radius: 10px;

    &:hover {
      color: red;
    }
    img {
      width: 120px;
      display: block;
      margin: auto;
      margin-bottom: 1vh;
    }
  }

  img.logo {
    position: absolute;
    bottom: 100%;
    width: 25vh;
    margin-bottom: 2vh;
    max-width: 192px;
    border-radius: 50%;
    box-shadow: 0 0 10px black;
    border: 3px solid black;
  }
  .footer {
    font-size: 60%;
    opacity: 0.75;
  }
}

@media (max-width: 600px) {
  .intro {
    font-size: 100%;
  }
}
</style>
