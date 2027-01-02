# Town Square — self-hosted fork

A fork of [bra1n/townsquare](https://github.com/bra1n/townsquare), the unofficial Blood on the Clocktower grimoire behind clocktower.online.

**Play:** https://artoftheblue.github.io/townsquare/

## What this fork adds

- **Works on phones.** Seats spread into an oval that fills the screen, and every menu and dialog fits upright and sideways.
- **A new menu.** Everything sits in one drawer. Players get two tabs, Game and Settings; the Storyteller also gets Players and Characters. Browser pop-ups are replaced by in-app dialogs and short notices.
- **One game, one link.** The site is a single game for one group. Opening the link joins it as a player. There is always one Storyteller. While nobody is, anyone can take the seat from **Menu → Be the Storyteller**. Otherwise the entry reads **Request Storyteller**, and the current Storyteller decides whether to hand over. If the Storyteller's connection drops, their place is kept for 2 minutes. The Storyteller's controls only show for the person who took that seat; they come back by themselves after a refresh, or when a closed tab is opened again within 10 minutes. Everyone else is asked to take a seat.
- **Spectators.** **Join as a spectator**, in the middle of the circle or in the menu, shows the entire grimoire once the Storyteller sends the characters, and keeps it up to date. Spectators have no seat, can't change anything, and see nothing of the next game until its characters are sent. The Storyteller gets a notice when someone starts to spectate. **Join as a player** goes back and wipes the grimoire. The Storyteller chooses in the Players tab what spectators may do: **Can play** lets them take a seat at any time, **Watch only** keeps those who saw the grimoire out of the seats until the next game, and **Blocked** lets nobody spectate.
- **Timer.** The Storyteller starts a countdown (Discussion, Nominations, or any label). Pick 5, 10 or 15 minutes, or type any length. Every player sees it in the top bar, or large in the middle of the circle: pick **Middle** or **Minimized** beside the title. It chimes when time is up and then keeps counting below zero until the Storyteller stops it. Open it from the stopwatch button or press **T**.
- **Day and night counter.** The top bar shows Day before the game starts, then Night 1, Day 1 and so on. The Storyteller moves it on with the arrows beside it or **S**, and back with **Shift S**; nightfall clears the execution mark. The moon changes every night over a 28-night cycle. **Menu → New game** resets characters, deaths, votes, the count and everyone's notes, and players keep their seats.
- **Quick start.** Before the first night, the middle of the circle offers the next step: add players, choose the script, assign characters, send them to everyone, go to sleep. **Players → Seats** sets the number of seats with a slider. Seats start without a name; players type their own once they sit down.
- **Character counts.** Some characters change how many Townsfolk, Outsiders, Minions or Demons are in play. The Storyteller clicks a count in the middle of the circle and picks a number, drags across several for a range such as 0–2, or picks **?**. Townsfolk follow the other counts unless they are set too, and every player sees the result.
- **Announce the winner.** Menu → **Announce the winner**, then pick the Good or the Evil token. Every screen counts down, shows the winning team, then reveals the players one at a time from the Storyteller's grimoire: each character appears in the centre, then flies to the player who has it. Any key or a tap moves on to the next step. The same window shows the players in the order they will be revealed: drag a character to move it. Two buttons sort them, **Dead > Alive** and **Good > Evil**; click one to turn it round, or the arrows between them to swap which counts first. Players who tie are in random order, and the Demon is always at the evil end. Everyone keeps the revealed grimoire until **New game**.
- **Player menu.** Click a name to open it, or hold a character on a touch screen. **Name and pronouns** lets you type both right under the character, and players can change their own. A player without a seat gets this menu, with **Claim this seat**, when they click a character too. The Storyteller can mark or unmark a player for execution at any time; the mark also clears when the marked player dies. **Kill**, **Revive** and the dead vote are there too, and a dead vote is used up once a count finishes. **Send their character** sends one player their current character with a "You are" card, for example after a character change. **Kill banners** in the Settings tab lets the Storyteller kill and revive by clicking the banner over a character; it is off at first.
- **Reminder tokens.** Add one from the player's menu, or with the plus that appears over a character. A character's tokens sit in a small pile on the edge of its circle; hover over the pile, or tap it, to spread them out. Drag one onto another character to hand it over, or drop it back on its own pile to put it on top. Custom text grows or shrinks to fit its circle.
- **Alignment.** **Make evil** and **Make good** in a player's menu change their side. Their token changes colour, and **Send their character** tells them; nobody else is told until the winner is announced.
- **Private messages.** **Send a message or character** in a player's menu sends text, characters, or both, with a heading such as "You are" or "These characters are not in play". **This player is** shows a chosen player's character with their name below it. Only that player sees the card, and the Storyteller gets a notice once they've read it. Only a player's starting character makes a sound. A single character can also be made the player's new character. If nobody is connected in the seat, the card opens full screen on the Storyteller's own screen so they can show it in person. Players can re-read everything from the envelope button.
- **Secret characters stay secret.** The Drunk, the Lunatic, the Marionette and any homebrew character that doesn't know what it is are never sent as "You are". When characters go out, the Storyteller picks the false character for each of them instead.
- **Raise your hand.** A seated player raises a hand from the button in the middle of the circle, from their menu or with the space bar. Everyone sees it on their token. **Players → Lower all hands** clears them.
- **Secret votes and two votes.** **Secret vote** in the Players tab hides who voted from everyone but the Storyteller. **Voting twice** lets the Storyteller give a player two votes, so their hand goes up once, then twice.
- **Kept seats.** A player who loses the connection keeps their seat, shown in red, and gets it back when they return. Nobody else can take it until the Storyteller picks **Empty the seat**.
- **Night order.** The list runs from dusk to dawn and shows the bluffs, the minions' information and a script's own night order. The Storyteller can tick off each character that has acted; the ticks clear at the next nightfall.
- **More characters and scripts.** Every official character up to now, Loric included, with a search field in the character and reminder windows. The Djinn and the Bootlegger join by themselves when a script needs them. The scripts of the Carousel collection and the Teensyville scripts are under **Custom script**.
- **Merged with [clocktower.live](https://clocktower.live).** The features of [nicholas-eden/townsquare](https://github.com/nicholas-eden/townsquare), the actively developed version, are part of this fork up to 2.22.8.
- **Keyboard shortcuts.** Press **?** for the list. They work with any keyboard layout.
- **Notes.** Every player and the Storyteller has a private notepad, the pencil button in the top bar. It saves on their own device and is never sent anywhere, and a new game clears it. It has a General tab, a Players tab with a note for each player and a Days tab where each night and day gets its note once it comes; the plus adds a tab with any title. A player's note stays with them when seats change, and becomes a tab of its own if they are removed.
- **One link for the whole game,** when you host from your own PC (see below).

## Hosting from your own PC

The page works on its own through the public clocktower.online relay. To run the game through your own PC instead:

1. Install [Node.js](https://nodejs.org) (once).
2. Double-click `host.bat` (or run `npm run host`).
3. The game page opens. Open the menu, then **Be the Storyteller**. **Copy player link** in the same menu gives you the link to send round.
4. Keep the window open during the game. Close it, or press Ctrl+C, to stop hosting.

The relay runs on your PC and reaches players through a free tunnel. The default tunnel is [Microsoft Dev Tunnels](https://learn.microsoft.com/azure/developer/dev-tunnels/overview), free up to 5 GB a month. The window downloads it on first use and opens a GitHub sign-in page then, and again whenever the sign-in runs out. It keeps the same tunnel address between runs. If Dev Tunnels is unavailable or slow, the window uses [localhost.run](https://localhost.run) over `ssh`, which is built into Windows 10 and 11. Its addresses change between runs and can change mid-game, and it can be slow. It checks each tunnel the way a browser would, because some free tunnels (such as Pinggy) show browsers a warning page that the game cannot get past.

**Stable link.** If the host window finds a GitHub login for the account that owns the site, it keeps the current relay address in a public gist called `townsquare-relay.json`. The page reads that gist; its ID goes in `.env` as `VITE_RELAY_GIST`, so visitors skip GitHub's limit of 60 lookups an hour per address. Players then join at `https://<owner>.github.io/townsquare/`, which stays the same every time. If the tunnel moves, everyone reconnects by themselves. The login comes from `GH_TOKEN` / `GITHUB_TOKEN`, or from the [GitHub CLI](https://cli.github.com) (`gh auth login`; on Windows it also tries `gh` inside WSL). The token needs the `gist` scope. Without a login the player link carries the tunnel address instead, and when the tunnel moves the window prints a new link to send round.

| Option | |
| --- | --- |
| `--tunnel localhost.run` | Skip Dev Tunnels and its sign-in |
| `--tunnel cloudflare` | Use a Cloudflare quick tunnel instead (downloaded on first use) |
| `--public-url wss://…` | Skip the tunnel and use your own public address |
| `--no-stable-link` | Don't publish the gist; put the tunnel address in the player link |
| `--no-tunnel` | Relay for this PC only, for testing |
| `--port 8090` | Use another local port |
| `--no-open` | Don't open the browser |

## Development

Needs Node.js 20.19 or newer.

```sh
npm install
npm run dev      # local dev server
npm run lint     # ESLint + Prettier check
npm run build    # production build in dist/
```

Built with Vue 3, Vuex 4 and Vite. Icons are imported one by one in `src/icons.js`; add any new Font Awesome icon there. Pushing to `main` lints, builds and publishes the site through GitHub Actions.

Rules, night order and icons of the newer characters come from The Pandemonium Institute's [botc-release](https://github.com/ThePandemoniumInstitute/botc-release). Some Loric icons come from [botc-icons](https://github.com/tomozbot/botc-icons). The Carousel scripts come from the Carousel Script Collection; each script names its author.

---

# Blood on the Clocktower Grimoire & Town Square

![social](https://user-images.githubusercontent.com/325521/102897760-d1147b00-4468-11eb-9d7b-63a204bc9fc1.png)

This is an unofficial online tool to run Blood on the Clocktower games through Discord or other digital means.
It is supposed to aid storytellers and players by allowing them to quickly set up games, run votes and much more.

[You can try it online!](https://clocktower.live)

If you want to learn more about how to use the app as a player, [JayBotC](https://www.youtube.com/channel/UCNZy-4Rp877XtTHaIZdWYFQ) kindly created two tutorial videos.

### How to host a game
[![How to host a game](https://img.youtube.com/vi/lVRJPBXfqxg/0.jpg)](https://www.youtube.com/watch?v=lVRJPBXfqxg)

### How to play a game
[![How to play a game](https://img.youtube.com/vi/VCpFnJFiCbk/0.jpg)](https://www.youtube.com/watch?v=VCpFnJFiCbk)

## Features

- Public Town Square and Storyteller Grimoire (toggle with **shortcut \[G\]**)
- Supports custom script JSON generated by the [Script Tool](https://bloodontheclocktower.com/script)
- Live Session for Storyteller / Players including live voting and character distribution!
- Includes all 3 base editions, Travellers, Fabled and Loric plus all experimental characters!
- Night sheet and reminder text for each character ability to help storytellers
- Full homebrew support for hosting and playing games with your own sets of characters
- Many other customization options!

### Custom Script Support

Any custom script generated by the official [Script Tool](https://script.bloodontheclocktower.com/) is supported out of
the box and you only need to upload it to get the selected set of characters into your grimoire. If you want to customize
your script further, there is an additional `"_meta"` object that you can add/edit in the script JSON, with the following optional properties:

```json
[
  {
    "id": "_meta",
    "name": "Custom Script Name",
    "author": "Author's Name",
    "logo": "https://example.com/logo.png",
    "hideTitle": false,
    "background": "https://example.com/background.png",
    "bootlegger": ["Bootlegger rule 1", "Bootlegger rule 2", "etc"],
    "firstNight": ["dusk","minioninfo","demoninfo","poisoner","...","dawn"],
    "otherNight": ["dusk","poisoner","...","dawn"]
  }
]
```

This will provide your local Grimoire (and those of your live session players) with more information to show about
your custom script - instead of "Custom Script" it would show "Deadly Penance Day" on the character reference sheet,
for example. The logo will be shown to your players after they have enabled custom images in the menu's Settings tab.

### Custom Character Support

In order to add custom characters to your local Grimoire, you need to create a JSON definition for them,
similar to what is provided in the [`roles.json`](https://github.com/bra1n/townsquare/blob/main/src/roles.json) for the 3 base editions. Here's an example of how such a character
definition file might be written:

```json
[
  {
    "id": "acrobat",
    "image": "https://github.com/bra1n/townsquare/blob/main/src/assets/icons/acrobat.png?raw=true",
    "edition": "custom",
    "firstNight": 0,
    "firstNightReminder": "",
    "otherNight": 18,
    "otherNightReminder": "The Acrobat points to a player. If that player is or becomes drunk or poisoned tonight, the Acrobat dies.",
    "reminders": [
      "Chosen",
      "Dead"
    ],
    "remindersGlobal": [],
    "setup": false,
    "name": "Acrobat",
    "team": "townsfolk",
    "ability": "Each night*, choose a player: if they are or become drunk or poisoned tonight, you die."
  },
  "investigator",
  "imp"
]
```

This definition JSON includes a custom character, the Acrobat, and 2 base game characters, the Investigator and the Imp.
For base game characters, it is sufficient to provide only the ID as a string, similar to what you get from the Script Tool.

**Required properties:** `id`, `name`, `team`, `ability`

- **id**: the internal ID for this character, without spaces or special characters<br>
  _Note_: this ID needs to be unique and can't be the same as any ID already used by an existing character, otherwise the custom character will be overwritten with the existing role!
- **image**: a URL to a PNG of the character token icon (should have a transparent background!)<br>
  _Note_: custom images will only be visible after enabling them in the menu's Settings tab!
- **edition**: the ID of the edition for this character. can be left blank or "custom"
- **firstNight** / **otherNight**: the position that this character acts on the first / other nights, compared to all
  other characters<br>
  _Note_: must be a positive number or zero, with zero being treated as "does not act during the night"
- **firstNightReminder** / **otherNightReminder**: reminder text for first / other nights
- **reminders**: reminder tokens, should be an empty array `[]` if none
- **remindersGlobal**: global reminder tokens that will always be available, no matter if the character is assigned to a player or not
- **setup**: whether this token affects setup (orange leaf), like the Drunk or Baron
- **name**: the displayed name of this character
- **team**: the team of the character, has to be one of `townsfolk`, `outsider`, `minion`, `demon`, `traveller`, `fabled` or `loric`<br>
  _Note_: if you create a custom Fabled or Loric character, it will be automatically added to the game when the custom script is loaded
- **ability**: the displayed ability text of the character

For further details on the JSON structure, see the official app's [JSON Schema](https://github.com/ThePandemoniumInstitute/botc-release/blob/main/script-schema.json)

## [Code of Conduct](CODE_OF_CONDUCT.md)

## [Contributing](CONTRIBUTING.md)

## Acknowledgements and Copyrights

* [Blood on the Clocktower](https://bloodontheclocktower.com/) is a trademark of Steven Medway and [The Pandemonium Institute](https://www.thepandemoniuminstitute.com/)
* Night reminders and other auxiliary text written by [Ben Finney](http://bignose.whitetree.org/projects/botc/diy/)
* Iconography by [Font Awesome](https://fontawesome.com/)
* Background image copyright and permission granted by [Ryan Maloney](https://www.artstation.com/maloney94)
* Webfonts by [Google Fonts](https://fonts.google.com/) and [Online Web Fonts](https://www.onlinewebfonts.com/)
* All other images and icons are copyright to their respective owners

This project and its website are provided free of charge and not affiliated with The Pandemonium Institute in any way.

## Credits
* [nicholas-eden/townsquare](https://github.com/nicholas-eden/townsquare) and its contributors for [clocktower.live](https://clocktower.live)
* Bra1n for building the original tool
* Artemis Feidenheimer for this fork, since 2026
