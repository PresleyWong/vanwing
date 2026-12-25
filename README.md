# Vanwing: Fleet Commander

A turn-based space tactics game for the browser: twelve ships, eleven enemies, seventeen battles. It can be installed as an app and plays offline. The ships are made in `../3D-ship-forge`.

Run `python3 serve.py`, then open <http://localhost:8100/>. It needs only Python. Don't open `index.html` by double-clicking it: browsers then block the ship files.

| Folder or file | What it is |
|---|---|
| `index.html`, `main.js` and the other files at the top | The game |
| `levels/`, `looks/`, `scenery/` | Battles, their pictures in the menu, and extra models |
| `shared/ships/` | Exported ships. Don't edit: `python3 forge.py export <ship or all>` in 3D-ship-forge replaces them |
| `shared/code/ships.js` | Ship loader; how to use it is at the top of the file |
| `shared/vendor/` | Three.js 0.170 and the fonts |
| `manifest.webmanifest`, `icons/`, `app.js`, `sw.js` | The app: name and icons, Install and Update buttons, offline play |
| `build.mjs` | Makes `dist/`, the folder to publish |

## Publish on GitHub Pages
1. Put this folder in a GitHub repository, with `main` as its branch.
2. In the repository, open Settings > Pages and set Source to **GitHub Actions**.
3. Push to `main`. `.github/workflows/pages.yml` builds the game and publishes it at `https://<your name>.github.io/<repository>/`. Every later push updates it. If the first run failed because step 2 came after it, start it again under Actions.

Players get an "Update the game" button when a new version is ready. `npm run preview` builds the game and shows it on this computer exactly as published. For another web host, run `SITE_URL=https://your.address/ node build.mjs` and upload `dist/`; it must be served over https.

Offline play works only in the built game, so while you edit files here the browser never shows an old copy. A new kind of file or folder must be added to the list in `build.mjs`.

## Each ship
`high.glb` (2,600-158,000 triangles, 1-6 MB) for close-ups (not used by the game, so not published or kept in git), `mid.glb` (30,000, about 1 MB) for normal play, `low.glb` (10,000, about 0.3 MB) for far away or crowds, `icon.webp` (clear background) and `ship.json`: size, glow colour, engine and gun positions. Nose +Z, up +Y, one unit is 3 metres. Guns marked `assumed` (Corsair) are stand-ins, as that model shows no guns.

Health, speed and weapons are in `ship-stats.json`.

## Change the game
| To change | Edit |
|---|---|
| Hull, armor, movement, weapons | `ship-stats.json` (the first line explains the numbers) |
| A battle: map, ships, goal | `levels/<name>.json`. The map is drawn with letters. An enemy with `hold` waits until a target is in reach; one with `guard` stays beside the named ship. `mines` lists tiles that are mined from the start (the battle needs a ship that lays mines). `"place": "city"` draws the map as a city: `#` letters and the rest keep their rules, and `b` is a block of buildings. `bonus` is the most a win pays for keeping the city safe; each miss into a block takes off `HARM` (`rules.js`). `"place"` can also be `jungle` (`f` is tall jungle), `tundra` (`i` is freezing mist), `desert` (`s` is a sandstorm) or `port` (`o` is fuel tanks; the top 5 rows are sea, the last two taxiway and runway); how much each hides a ship is under `cover` in `rules.js` |
| Weather on Earth | `WEATHERS` and `pickWeather` in `rules.js` choose it at random; the look is in `weather.js`. It changes no rules. `?weather=rain` in the address picks one |
| Layouts of a map | The first is the level file itself; `layouts` lists the others, each with its own `map`, `starts` and tiles for `enemy`, `ambush` and `mines`. `layouts.js` picks one at random, often mirrored. `"flip": false`: never mirrored. `?layout=2m` in the address shows number 2 mirrored. New ones: `node ../3D-ship-forge/concepts/maps/source/layouts.mjs <level>` designs, plays and writes them |
| Time of day on Earth | `TIMES` and `pickTime` in `rules.js` choose it at random; the light for each is `HOURS` in `city.js`. `"time"` in a saved battle keeps it |
| Enemy ships | Also in `ship-stats.json`: Andromeda, Corsair, Manta, Outrider, Poseidon, Scythe, Shrike, Siren, Talon, Tina and Vulture. `aura` helps ships near it aim; `plates` makes a ship tough in front and weak behind; `lays` makes it drop mines; `launches` makes it send out new ships; `field` halves the damage near it; `repair` mends a ship next to it; `forms` holds other versions of a ship, picked with `"form"` in a level file (the last Andromeda). The abilities are under "Mines", "Carriers" and "Front plates" in `rules.js`. Update the Raiders table in `index.html` too |
| Add a battle | Add `levels/<name>.json` and put its name in `levels/index.json`. Its card in the battle menu needs a picture, `looks/<name>.webp` (640 x 360) Battles taken out of the game are in `levels/removed/` |
| Upgrades: cost and effect, and what battles pay | `COST`, `TRACKS` and `bounty` in `upgrades.js`; `reward` in `levels/<name>.json` is the pay for winning on Easy, and `NORMAL_PAY` in `upgrades.js` is how much more Normal pays. Also update the table in `index.html` |
| Modules: price and effect | `MODULES` in `upgrades.js`; `module` in `levels/<name>.json` is the one given for the first win. Also update the table in `index.html` |
| Difficulty | `EASY` in `rules.js` is how much weaker enemies are on Easy; Normal is `ship-stats.json` as written |
| Choosing ships | Every ship in `shared/ships/ships.json` that is not an enemy and has stats can be chosen. None is chosen for the player, except a ship the battle is lost without. As many can come as there are enemies on the map (hidden ones count). `starts` in `levels/<name>.json` lists the starting tiles, taken in the order the ships are picked. The rules are in `team.js` |
| Space and air grades | `grades` in `ship-stats.json` gives a ship A, B or C for each; what a grade does is under "Grades" in `rules.js`. A battle with a `place` other than space uses the air grade. Also update the table in `index.html` |
| What the four roles do | `role` in `ship-stats.json` picks a ship's role; the abilities are under "Roles" in `rules.js`. Also update the table in `index.html` |
| Which weapons suit which ship class, and which class hunts which | `MATCH` and `PREY` in `rules.js`; also update the table in `index.html` |
| Hit chance, damage, enemy behaviour | `rules.js` (no graphics in it) |
| Turns, menus, auto play (the computer plays the player's ships) | `main.js` |
| Attack scenes | `duel.js`: camera, timing, short scenes, and `prepare`, which readies everything behind the loading message; `blast.js` has fire, debris and beams, `hull.js` breaks a destroyed ship into pieces. `LIGHT` in `duel.js` is how bright the sky and the sun are in each place in space |
| Damage on the ships | `hull.js`: burns and embers, in scenes and on the map. The smoke on the map is `trail` in `map.js` |
| Your ships in a row at the top (at the bottom on phones) | `line`, `roll` and `call` in `main.js`. `home` in `map.js` places the map so that the row covers none of it |
| Ships in 3D on the front page, in the hangar and in the ship selection | `showcase.js`. The ships fill the empty box `.berth` of each page, so move the box to move the ships |
| Opening and ending of a battle | `opening` and `ending` in `map.js` fly the camera; `curtain` in `main.js` shows the name, the loading message and the black bars |
| Graphics: High, Balanced, Battery saver | `GRAPHICS` in `main.js`. If the player has not chosen, `gauged` turns it down when the game is slow |
| Map, blasts on the map | `map.js`, `effects.js`; the city, its light and its skyline are in `city.js`; the jungle, tundra and desert are in `wilds.js`; the sea port is in `port.js`; Ash island is in `island.js`, the jungle in `jungle.js`, High pass in `highpass.js`, Frozen convoy in `tundra.js`, Desert storm in `dunes.js`, Eye of the storm in `ocean.js`, Harbour blockade in `harbour.js` and City watch in `metro.js` (these two share `built.js`), Glass sky in `garden.js` (its windows in `inside.js`), Moonbase in `lunar.js`, Low orbit in `horizon.js`, Colony run in `habitat.js`, Space fortress in `citadel.js`, Ship graveyard in `wreckage.js`, The Quiet in `brood.js`, and Raiders' nest, The Den and every nebula, rock and far planet in `deepspace.js`, with what they share in `nature.js` (`?old-island`, `?old-jungle`, `?old-mountains`, `?old-tundra`, `?old-desert`, `?old-ocean`, `?old-port`, `?old-city`, `?old-inside`, `?old-moon`, `?old-orbit`, `?old-colony`, `?old-fortress`, `?old-debris`, `?old-alien` or `?old-space` in the address shows the older look) |
| Sound effects and the echo of each place | `sound.js`. All made in code, so there are no audio files. `vol` in each line is its loudness |
| Music | `music.js`: the themes (chords, tunes and drum patterns as lists), which place has which theme (`PLACES`) and when the battle counts as hot (`heat`). `this.music.gain.value` in `sound.js` sets how loud all music is |
| Hints in the first battle | `guide.js`. `HINTS` has the text of each hint and when it shows |

Run `npm test` in this folder after changing stats, levels or rules. It checks the rules, and has the computer play both sides of each battle 60 times and prints how often the player's side wins, which shows if a battle got too hard or too easy. The game saves at the start of each turn, in the browser.
