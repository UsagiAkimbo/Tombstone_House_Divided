# Tombstone: House Divided 3.9: public launch review

Reviewed 2026-12-23 from `Tombstone-HouseDivided-3.9.zip`. No game code was changed.

## Where things stand

The game is close in systems but not ready for the public yet. Everything the design names exists in the code and works in the simulation: AoE-style economy and building, Defilade-style combat, the Prologue, Mission 1, Free Play on State, Region and Nation maps, the 11 states, Homesteaders, terrain bonuses, notables, the tech tree and unit lines, scientists, monuments, the five kinds of computer power, and all four victories. The computer powers use nearly every system too. All 12 browser-free test suites pass and the Prologue balance is the same as 3.6 (98 wins of 144).

What stops a public launch is not missing systems. It is these things:

1. A crash freezes the page with no message.
2. Culture victory can end a game in 12 minutes, with no warning to the player.
3. A new player gets no explanation of any Free Play system.
4. Late Nation games stutter.
5. Starting a new game quietly deletes your save.
6. The campaign stops after Mission 2 with no ending, and Mission 2 isn't in Mississippi.
7. Phones and tablets load a game that can't be played on them.
8. Nobody has played it in a real browser yet.

Security is in good shape for a single-player game. It has no network code, no third-party scripts, no `eval`, and reads no web-address input. The prepared Vercel settings include a strict content security policy.

## What was checked and how

- **Browser-free test suites:** simtest, battletest, covertest, homesteadtest, notabletest, victorytest, aidiplotest, factiontest, garrisontest, interiortest, techtest and montest all pass. The Prologue balance runs are `balance.mjs 1` (Harlan's Ridge, 54/72) and `balance.mjs 2` (Ashby Crossing, 44/72).
- **Browser suites not run this time:** menu, ui, pad, tutorial, restart, select, econ, union, works and terrain. They need packages (jsdom, gl and the rest in package.json) that aren't installed in this workspace. The 3.9 build notes say they passed when 3.9 was made.
- **Long games:** I ran my own tests with the computer playing your side at 60 steps a second. That was one State game (Mississippi, seed 7) and three Nation games (Virginia seed 31, Georgia seeds 11 and 52), each for up to 40 minutes. I measured step time, save size, save and load time, and memory.
- **Damaged saves:** I loaded 12 damaged or edited saves and ran each for 20 seconds. I also checked that a save without the 3.7 to 3.9 fields still loads (it does).
- **Code read:** the shell (main.js), HUD and panels (ui.js), tutorial, controller, save and load, CSP and deploy files.
- **Can't check from here:** anything in a real browser (looks, GPU frame rate, sound, controllers), and whether the claude.ai game page is suitable public hosting.

---

## Must fix before launch

### 1. A crash freezes the game with no message (small to medium)
- `src/main.js` `constructor` loop: `frame()` runs inside `requestAnimationFrame` with no `try`. Any error in `sim.step`, the UI or the renderer stops the loop for good, and the page freezes on the last frame.
- The page has no `window.onerror` or `unhandledrejection` handler and no error screen. There is also no `webglcontextlost` handler, so when the GPU driver resets (common on laptops), the screen goes black and stays black.
- Seen in testing: a save with one damaged squad loads fine, then crashes during play (`s.m is not iterable`), which would freeze the page.
- Fix: catch errors in the loop. Show a screen that says something went wrong, with Return to menu, Reload, and Copy error details. Keep the last good autosave. Handle WebGL context loss and restore.

### 2. Culture victory ends games far too early, without warning (medium)
- `src/fpvictory.js`: sway starts at 5 minutes (`CULT_START = 300`), builds at `SWAY_K = 0.06` of the culture gap a second, and needs `100 + 40 per seat + 15 per notable`. None of this scales with map size.
- In my test games the culture victory came first every time a game ended early:
  - Nation, Virginia, seed 31: your side was won over and **lost at 12.0 minutes**.
  - Nation, Georgia, seed 52: your side won by culture at 15.7 minutes.
  - State, Mississippi, seed 7: your side won by culture at 23.3 minutes.
  - The 3.6 notes say the same thing: culture ended the computer-played State games at 21 to 25 minutes.
- The player gets no warning before losing this way. Diplomacy has warnings and a countdown box (3.6), and so does a rival train (3.8). For culture, the only sign is a red line inside the Victory panel (`ui.js cultureHtml`) and then the defeat message.
- Fix: a later start and a slower rate that scale with map size (State, Region, Nation). Add warnings at 50% and 80% of a rival's sway on you, a top-left box like the one for conventions, and one line on what to do about it.

### 3. No help or tips for any Free Play system (medium)
- `src/tutorial.js` has 17 tips: camera, selection, orders, gathering, building, training, cover, suppression, flanks, digging in, hiding, garrisons, headquarters, Hollow raids, diplomacy, the Black Noon and the controller. The Help panel (F1, `ui.js renderPanel 'help'`) covers the same ground.
- Neither one says anything about: the tech tree (F4), research buildings, unit lines and refits, scientists, Homesteaders (F), terrain bonuses, renown and notables (N), Capitols and winning towns with influence, the Freedom Decree, culture and sway, the railroad, heavy rail and the through train, monuments (T), conventions and votes, or non-aggression agreements. The field journal is about cover only.
- In-game messages and button tooltips explain some of this when it happens. A first-time player still has no way to learn the four roads to victory before they matter.
- Fix: about 12 new tips that fire in Free Play when each system first becomes relevant. Add a Free Play section to Help with one paragraph per system and its key, and a short first-game card on the four victories.

### 4. Late Nation games stutter (medium to large)
- `src/sim.js` `step()`: the logic tick (`TICK = 0.1`) updates every squad, building and computer power in one frame. Squad AI work is batched, but squad updates aren't.
- Nation game, Georgia seed 11, at 28 to 31 minutes (about 470 squads, 1,050 men, 1,000 buildings): **384 frames in 3 minutes took over 16.7 ms in the simulation alone**, about 2 a second, at 17 to 36 ms. The average step was 3.2 ms, the slowest 1 in 100 took 24 ms, and the worst took 150 ms. Rendering cost comes on top of this.
- The profile puts most of the time in `updateSquads` (32%), `moveSquads` (25%), the computer powers (12%), vision (7%) and gathering (9%).
- State maps are healthy. Over 23 minutes the average step was 0.5 to 1.0 ms, the slowest 1 in 100 was at most 6.5 ms, and the worst was 30 ms.
- The autosave runs every 60 s and takes 19 to 26 ms on a big Nation game (save about 1 MB). That's one small hitch a minute.
- Fix: spread the tick over frames (update a sixth of the squads each frame, and stagger vision and the computer powers). Consider a unit or population cap on Nation maps, and run the autosave in a quiet moment. Moving the simulation to a Web Worker is the bigger version of this fix.
- Your F3 check on your PC is still needed. It's the only real measure of rendering.

### 5. Starting a new game deletes your save with no warning (small)
- `src/main.js` `startFreePlay()` and `newCampaign()` both call `store.set('save', null)`. One save slot is shared by Free Play and the campaign missions. So pressing Free Play > Begin deletes a Mission 1 game in progress, and New Campaign deletes a Free Play game and resets the campaign, all without asking.
- A failed Continue also deletes the save (`store.set('save', null)` after the alert), so a save the next build can't read is lost instead of kept.
- Fix: at least a confirm box ("This replaces your saved game"). Better: separate campaign and Free Play slots and keep a backup of the last save.

### 6. The campaign ends abruptly and Mission 2 doesn't match the design (small for an ending, large for new missions)
- The campaign is the Prologue (3 battles), then Mission 1 Homecoming (Mississippi, the only authored mission), then "Mission 2: The Ash Frontier". Mission 2 is the old continent-wide sandbox (`main.js startSandbox({campaign:true})`). It has the old factions and the Lodestar Engine, it isn't in Mississippi, and it doesn't use any Free Play system.
- That conflicts with your Dec 22 design: "Campaign = tutorial + missions, always Mississippi".
- Winning Mission 2 shows the generic "Military victory" screen. There's no campaign ending or epilogue, the campaign is never marked finished, and Continue offers Mission 2 again.
- This needs your decision. Either launch with the Prologue plus Homecoming and a proper campaign ending (small), or make Mission 2 and later missions Mississippi missions (large, mostly content).

### 7. Touch devices can't play (small)
- There's no touch input anywhere. The game only listens for mouse, keyboard and gamepad. A public link opened on a phone or tablet loads and then can't be played.
- Fix: detect a touch-only device and show "This game needs a mouse and keyboard, or a controller", with a Continue anyway option.

### 8. Decisions and checks before going public (yours; no code)
- **Hosting:** `web/vercel.json` and `DEPLOY.md` are ready for Vercel, with a strict CSP, nosniff, frame protection and HSTS. The claude.ai game page is a separate question. It's private until you share it, and claude.ai sets its own page rules. From here I can't tell whether saves (browser storage) persist there or how it behaves for strangers. Vercel is the setup the game was prepared for.
- **Real-browser pass:** for every build the in-browser look, sound and F3 frame rate are unchecked. Before launch, play a short Free Play game in Chrome, Firefox, Edge and Safari, with a big army zoomed in and at default zoom, using the F3 readout.

---

## Should fix

| What | Where | Size |
|---|---|---|
| The frame-rate readout is on by default (`#fps` has no `hidden` class), so every player sees "60 FPS · ms · draws". Hide it until F3. | `web/index.html` `#fps` | Small |
| Main menu Options has no sound or music sliders (only the pause menu does). There's no key rebinding, no UI or text scale (HUD text is 11 to 13 px) and no colour-blind option for team colours. | `index.html #mOpts`, `main.js menuOptions`, `ui.js onKey` | Medium |
| A tooltip stays on screen when the command card redraws under the mouse (the old button is removed, so `mouseleave` never fires). It also stays up when you leave to the menu. Hide it in `renderCard()` and `destroy()`. | `ui.js renderCard`, `UI.destroy` | Small |
| Saves carry `v: 1`, never bumped. Old saves load today only because the code is forgiving (a save without the 3.7 to 3.9 fields loads and plays). Record the build version, add a small migration step, and say so plainly when a save is too old. | `sim.js serialize/load` | Small to medium |
| Dynamic text goes into `innerHTML` without escaping: faction, notable and scientist names in the Diplomacy, Victory and Tech panels and the top-left warning box. Only someone editing their own save can exploit it, and only against themselves. Escape it anyway. | `ui.js` (14 `innerHTML` uses), `main.js` briefing | Small |
| Free Play setup has no difficulty choice (it's under Options). Game speed is only "hold +" for double speed. Add difficulty to the setup screen and a 1x/2x/3x speed control. | `main.js menuFree`, `main.js frame` | Small to medium |
| Declare war takes effect on one click with no confirm. | `ui.js renderPanel 'diplo'` | Small |
| The menu shows no build number and there's no way to report a problem. Add the version and "copy error details" (ties in with must-fix 1). | `index.html` menu footer | Small |
| The controller has no way to "start now" in the tech tree (it's Shift+click on a mouse). | `gamepad.js`, `ui.js` tech panel | Small |
| The computer powers never build Lunette Batteries or Bombproofs and don't dig in on purpose. They do garrison towers and forts, and use every Free Play system. | `ai.js` build orders | Small |

## Nice to have

- An end-of-game score screen (AoE style: army, economy, research, culture over time) and a Resign button.
- Named save slots and manual saves in the campaign battles.
- A loading progress bar. The page is 2.1 MB compressed (3.5 MB raw, mostly embedded models), and today it shows "Loading…" only.
- Credits screen.
- Pause sound when the tab is hidden (the game already stops, but the ambience keeps playing).
- Unit voice and acknowledgement sounds. Sound is fully procedural today and works, but has no voices.

## Security and stability summary

- **Network:** none. There are no `fetch`, WebSocket or third-party scripts or CDNs, and no URL parameters are read. Nothing in the bundle calls outside the page.
- **Code:** there's no `eval` or `new Function`. The terrain worker is built from a `blob:` address, which the CSP allows.
- **Player input:** the only typed input is the map seed number.
- **Saves:** stored in each player's own browser storage. A broken save is refused at load in most cases (7 of 12 damaged cases). One damaged case crashes during play (must-fix 1). Huge or wrong resource values don't crash.
- **Memory:** the shared WebGL renderer is reused across restarts and models are disposed. In the simulation, memory grew only with the number of units (35 to 95 MB over 40 minutes of a Nation game), with no sign of a leak. A 40-minute game saved and reloaded correctly at every check.
- **Privacy:** no cookies, analytics or accounts, so no consent banner is needed.

## Performance summary (your 60 FPS rule)

- State maps: fine in the simulation (see must-fix 4).
- Nation maps after about 25 minutes: the simulation alone misses the 16.7 ms frame budget about twice a second. This is the main performance risk.
- Draw calls were 37 at 3.9. GPU cost can't be measured here, so your F3 check on your PC is still open.

## Suggested next build (4.0, for your yes)

The must-fix list in this order:
1. Error screen and context-loss recovery.
2. Culture pacing and warnings.
3. Free Play tips and Help.
4. Spread the logic tick over frames.
5. Save confirm and separate slots.
6. A campaign ending, or your call on Mission 2.
7. Touch-device notice.

Plus the small should-fix items: hide the FPS readout, the tooltip fix, sound settings on the main menu, escaping, the version number and the war confirm.
