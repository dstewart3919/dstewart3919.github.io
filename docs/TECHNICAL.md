# Busy Bee — technical reference

Kindergarten and first grade, in your hand. Busy Bee is a single-page educational app: hear it, trace it, count it, and play it. It is built for a phone held in one hand, with a grown-up nearby for the few topics that need one.

This document describes the app as it exists in the `main` branch of [dstewart3919/busy-bee](https://github.com/dstewart3919/busy-bee), and summarizes the product conversations that produced it. It is a source document, not a public page.

## 1. What it is

Busy Bee is a large set of short games for ages about 5 to 7. Almost every activity speaks. A correct answer gets a sound and, on the tracing games, confetti. A miss shakes, says what to try, and does not advance the score.

The home screen is a scrolling garden of game cards. Each card can play a short looping clip of that game. The rest of the screen is a fixed pattern background that does not move when the list scrolls.

Two builds of the same app are published:

| Place | What it is |
| --- | --- |
| `dstewart3919/busy-bee` | Private source. TypeScript, routes, art, and this document. |
| `dstewart3919.github.io` | Public static site. Built HTML, JavaScript, pictures, and clips. |

## 2. Stack

| Piece | Choice |
| --- | --- |
| App framework | TanStack Start (`@tanstack/react-start` ~1.168.60) and TanStack Router file routes |
| UI | React 19, Tailwind, a small `Button` and shared `PlayHud` |
| 3D | Three.js r185 for space, planets, moon, globe, maze, cups, and a few fields |
| 2D play | Canvas 2D for most action games |
| Voice | `speechSynthesis` in `src/lib/speech.ts`, unlocked on the first tap |
| Sound | Web Audio oscillators and baked pad buffers in `src/lib/sfx.ts` |
| Memory | `localStorage` progress in `src/lib/progress.ts`. No account is required to play |
| Pictures | `public/images/…` |
| Clips | `public/videos/…` |
| Build | Vite. Production output is `.vercel/output`. GitHub Pages is a static export of that output plus one HTML file per route |
| Typecheck | `npx tsc --noEmit` |

Routes live in `src/routes/*.tsx`. Each file calls `createFileRoute`. The generated tree is `src/routeTree.gen.ts`. Shared play code lives in `src/components`. Word lists, mazes, orbits, and progress live in `src/lib`.

The root layout (`src/routes/__root.tsx`) sets the viewport so the page does not zoom, loads Fredoka and Nunito, mounts the preview bridge, and watches for a new build so a published copy can refresh.

`SiteShell` is the frame around a game: the back-to-home control, the title, and the scroll behavior. `PlayHud` is the strip most games share: title, a spoken prompt, a Hear button, and rounds or score.

## 3. How a session works

1. The child opens the home screen.
2. The first tap unlocks speech and sound. Browsers will not speak or beep until then.
3. A game card loads only the clip that is on screen. Clips are stored in the Cache API under `busy-bee-menu-loops`, and only a few stay decoded at once, so the home screen does not start every video at the same time.
4. Inside a game, progress is written on a real success: a finished trace, a finished round, or a new high score. A wrong tap does not add a round.
5. Leaving a game returns home. The shell scrolls to the top only when a new page mounts, not when the same page renders again.

Progress keys cover letters, numbers, words, spellings, phrases, names, traced shapes, math adds and subtracts, the Honey Blaster high score, and a `play` record of rounds or best times per game id.

A few topics (faith, some history) sit behind a grown-up gate. The gate is a local check, not an account.

## 4. Home menu

The home list is two groups.

**Core games** are declared in `src/routes/index.tsx` as `CORE_GAMES`. They are the original tracing, speaking, counting, and hunting games.

**Garden games** are `NEW_GAMES` in `src/lib/games-catalog.ts`. They are grouped into Learn, Think, and Action. The card copy in that file is the one-line description the child sees.

Redirects, not separate games:

| Path | Goes to |
| --- | --- |
| `/ages` | Story Time ages |
| `/history` | Story Time history |
| `/timeline` | Story Time timeline |

`/privacy` is the privacy note, not a game.

## 5. Shared play rules

These rules were applied across many games and should stay consistent.

- A miss shakes the wrong choice, speaks a short retry line, and keeps the same question.
- Success speaks the answer and plays the success sound. Tracing games also throw confetti, using Letter Trail as the reference.
- Rapid taps must register. Hunt games must not ignore a second correct tap that comes immediately after the first.
- Hint pulses: after about three seconds with no touch, the right piece can glow and grow slightly (Number Blocks, Letter Blocks, Size Sort).
- Spoken prompts repeat on a timer when the child may have missed them (Money, Moon Phases, direction).
- The back control at the top of the shell says Home and the whole top band is tappable.
- Game screens use a themed pattern background, fixed while content scrolls, matching the home screen idea. The globe does not use that pattern. Its globe view is black with stars.
- Lists that used to be crushed onto one phone screen (holidays, myths, animals, faith, story books) keep a large picture on the top two-fifths and scroll the choices underneath.
- Enemy, shot, gem, and spark objects in Hive Horde are reused. They are not allocated and thrown away every frame.

## 6. Core games

| Path | Name | What it does |
| --- | --- | --- |
| `/letters` | Letter Trail | Trace capital and lowercase A to Z. The list says the letter. Tracing says uppercase or lowercase. Leaving the path resets the stroke. Confetti on a finished letter. |
| `/numbers` | Number Trail | Trace 0 through 100. A one is a single up-and-down stroke. Same out-of-bounds and confetti behavior as letters. |
| `/words` | Word Trace | A picture, a spoken word, then the child traces the word. The word is spoken again when the trace is finished. |
| `/spell` | Spell and Say | The same pictures as Word Trace, plus words pulled from Inventions, Animals, and about 150 more. Hear it, say it, then spell it. The letters are shown. |
| `/phrases` | Phrase Say | Hear a short everyday line and say it back. No spelling. Hundreds of lines. |
| `/names` | Name Trace | A kid, a spoken name, then trace the name. David is first. The name is spoken again at the end. |
| `/shape-trace` | Shape Trace | Trace circle, oval, triangle, square, and on through the octagon. The prompt is “trace the (shape name)”, not a generic “trace the shape”. Same success and out-of-bounds behavior as letters. |
| `/blaster` | Honey Blaster | A side-view bug blaster. Solve a problem to earn shots, then fly and fire. The bee can move up and down so shots can be dodged. Four difficulties: Easy hears a number and the child picks 0–10. Medium math stays inside 0–5, positive only, plus easy hearing questions. Hard is positive 0–10 math, and the hearing range can run 0–100. Super Hard is the original game: plus and minus from −10 to 10, and hearing from −100 to 100. A loss says “Nice try”. |
| `/dinos` | Dino Count | Count small dinosaurs in a meadow. Tap to tally, then pick the number. Lower dinosaurs draw in front. The count ring sits on the dinosaur, not above it. |
| `/cars` | Car Count | Hear a color. Count 0 to 5 cars of that color. Cars rock slightly so the row does not look frozen. |
| `/colors` | Color Hunt | Hear a color and tap it. Red, yellow, green, blue, orange, purple, and pink. Fast repeat taps must count. |
| `/num-hunt` | Number Hunt | Hear a number and tap it. Easy is 0–10. Hard is 0–100. Same fast-tap rule as Color Hunt. |
| `/wheel` | Color Wheel | Primary colors are three slices of one wheel (red, yellow, blue), not three separate circles. The next wheel adds the secondary mixes. |
| `/shapes` | Shape Hunt | Hear a shape and tap it. Stars, triangles, circles, squares, and the rest. Same fast-tap rule. |

## 7. Learn games

From `NEW_GAMES` where `section` is `learn`.

| Path | Name | What it does |
| --- | --- | --- |
| `/abc` | Letter Song | Was two YouTube embeds. Both were blocked by the video owners and the “Watch on YouTube” link left the site. The intended replacement is an in-app ABC song with our own audio and a letter that lights up as it is sung. That replacement is not built yet. |
| `/count` | Count Along | Two counting songs, same “keep it inside the app” goal as Letter Song. |
| `/days` | Days of the Week | Tap a day to hear it. Today blinks. The child can recite Monday through Sunday. |
| `/calendar` | Yearly Calendar | Tap a date. Hear the weekday and the month. Holidays wear a sticker. |
| `/seasons` | Four Seasons | Tap Spring, Summer, Fall, or Winter. Hear the name and watch the scene change. |
| `/holidays` | Holidays | A large animated picture stays fixed on top. The holiday list scrolls underneath. Tap one to hear the name and watch the sky. |
| `/stories` | Story Time | Picture books: tales, world history, the timeline, and the ages of the world. The book list scrolls. Each row is tall enough to see the picture and the title. Ages, history, and timeline routes redirect here. |
| `/body` | Body Parts | Touch a part and hear its name. Simple view, smaller parts, or the skeleton. |
| `/family` | Family Tree | Mom and Dad, and each of their parents. Hear a name and touch that person. The tree is a teaching picture, not a form. |
| `/kingdoms` | Kingdoms | Egypt, Greece, Rome, castle times, and votes. Tap a row to hear who stood where. Built for an older grade than kindergarten: small labels, abstract words, and blank Egypt icons were called out for a grades 2–3 move. Still in this app. |
| `/myths` | Myth Stories | Nine story lands: Egypt, India, Greece, China, Japan, Native America, the Aztec world, Norse lands, and Africa. Big picture fixed on top, list scrolls below. |
| `/animals` | Animals | Pets, farm, ocean, or dinosaurs. Watch the scene. Touch one animal to hear its name. Same fixed-picture plus scrolling list. |
| `/inventions` | Inventions | Hundreds of everyday things, simple ones first. Touch a picture and hear what it does. A set of pictures was corrected so they are the real object (a cooking pan, a doorbell, blinds, a floss box, a spool of thread, a thermostat, an extension cord, swim flippers, a walking cane) rather than a creature. |
| `/faith` | World Religions | Tap a faith. Hear a short, calm description and watch the scene. Same large clip on top and scrolling list below, so the full loop stays visible. Behind the grown-up gate. |
| `/globe` | Globe and Maps | A globe you can turn. Tap a continent, an ocean, or a state and hear its name. The globe view is black with stars, not a patterned page background. A live feed opens full screen and closes back to the globe. |
| `/pledge` | Pledge Garden | Hear the Pledge of Allegiance, then meet presidents and each service. Switching tabs must not jump the page back to the top. Air Force, Navy, and Army stay put together. Space Force, National Guard, and Coast Guard stay put together. Crossing between those groups, or to the president tab, was the bug. |
| `/galaxy` | Milky Way | Zoom a glowing galaxy and its black hole. Tap the name to hear it. |
| `/solar` | Solar System | Tilt and zoom the planets. A time slider runs from frozen to years passing. Reset puts the planets where they are today. Tapping a named body speaks it and, after every named body, counts a round. |
| `/moon` | Moon Phases | A 3D moon lit by the sun. Quiz is the default. The prompt says “find (phase)” and repeats about every five seconds. A toggle turns quiz mode off. Quiz choices are 3D buttons around the moon, like a clock, with the phase icon and the words still shown. A wrong choice flashes red. The non-quiz view uses the same ring of phases. |
| `/day` | Day and Night | Stand on the ground facing north. The sun rises in the east and sets in the west. The moon is in the sky as well. Dawn, day, dusk, and night. |
| `/money` | Money | Dollar, quarter, dime, nickel, and penny. Plus and minus until the amount asked for is made. The request is spoken again about every six seconds. |
| `/scale` | Gram Scale | An Egyptian scale with two pans. Drag gram weights until both sides match. Whole numbers up to 10 grams. The view is zoomed out slightly on a phone. |
| `/straight` | Straight Math | Every plus and minus whose answer is 0 to 10. Add and Subtract stay in order. Random is the default: the list is shuffled, 0+0 and 0−0 are removed, and the first problem is an easy one. A wrong tap shakes, says “Try again”, shows dots for both numbers, and does not count as a round. Only a right answer does. |
| `/vehicles` | Vehicle Yard | Turn a car, truck, bike, boat, plane, rocket, and more. Tap a part and it says the name. |

## 8. Think games

| Path | Name | What it does |
| --- | --- | --- |
| `/eggs` | Dino Eggs | Eggs fall into the nest, hatch, and sometimes walk away. The child says how many dinosaurs. Grass sits at the bottom. Dinosaurs are much smaller than the first version so they fit the nest. |
| `/fingers` | Bug Fingers | Centipedes, worms, and caterpillars on two logs, like fingers. Count them. Some crawl away. Count what is left. |
| `/sorter` | Shape Holes | Drag each shape into the hole that matches. |
| `/rings` | Size Sort | Tap spheres, squares, or stars from smallest to biggest, or the other way. After about three seconds the next correct one pulses. |
| `/abc-blocks` | Letter Blocks | Drag three letter blocks into ABC order. Faded neighbors show what comes before and after. Hint pulse after about three seconds. |
| `/letter-find` | Letter Find | Hear one letter and tap it. The alphabet stays in order. Uppercase, lowercase, or mixed. |
| `/num-blocks` | Number Blocks | Drag four number blocks from smallest to biggest. Faded neighbors show the numbers beside them. Hint pulse after about three seconds. |
| `/cubes` | Block Count | A number made of blocks. Tap each block to count it, then pick 1 to 10. Same star-field look and bloom as Block Add. |
| `/cube-add` | Block Add | Two groups of blocks. The digit glows above each group (so 3+3 shows the numeral 3 over three blocks). Tapping still counts the blocks one by one, and that counting is unchanged. The total never goes past 10. Same star field as Block Count. |
| `/simon` | Bee Says | Flowers light in a sequence. The child repeats it. The flower clips loop. The game’s own presses are held a little longer so the color sequence is easier to see. A miss explains instead of only flashing. |
| `/cups` | Cup Dino | 3D cups on a lit table (`src/components/cup-dino.tsx`). The dinosaur is a flat picture standing under the cup, not a second 3D model, and it is hidden during the shuffle. Cups swap in near and far arcs. The child guesses which cup hides the dinosaur. Picture cups (2D) stand in when WebGL is missing. |
| `/pairs` | Find Pairs | Flip two cards. Match the pictures. A small burst plays when a pair is found. |

## 9. Action games

| Path | Name | What it does |
| --- | --- | --- |
| `/ants` | Ant Stack | A falling-block game. Drag to slide, tap to turn, tap the bottom edge to drop. A full row clears. |
| `/fly` | Bee Flight | Tap to flap through flowers and grab honey. Gaps stay wide. The bee should disappear after a loss. Vertical lift per tap was increased about 60 percent. The sprite is meant to match the Honey Blaster bee. |
| `/jump` | Dino Hop | Tap to hop rocks and grab eggs. The count is spoken as eggs are collected. The ground sits a little lower than the earlier raised version. The jump is about 50 percent higher so the larger dinosaur still clears the rocks. |
| `/den` | Dino Den | Walk halls and zap dinosaurs. If one tags you, solve four plus or minus problems. Known remaining work from review: a longer safe moment after getting up, dinosaurs placed at least four tiles away, a miss that keeps the same question and says “Almost! Count the dots”, no 0±0 problems, the zap control renamed to an egg, and brighter art. |
| `/pop` | Dino Pop | Dinosaurs pop from holes. Tap one to count. The camera can tilt about 20 degrees and zoom slightly. Side dinosaurs were getting cropped; the sprites need to stay inside the frame. |
| `/command` | Honey Commander | A bee cannon shoots falling honey balls. The number is the size. Even balls can split in half. |
| `/cannon` | Cannon Brawl | Pull back, aim, and let go. The on-screen word is Power, not acceleration. A dotted preview of the shot is always visible while aiming, even at low power. Honey hits are round dots. Terrain deformation is about two and a half times stronger than the first version. Turns say “Your turn” and “Their turn”. |
| `/horde` | Hive Horde | Fly and dodge. Stings fire on their own. Grab gems, pick powers, and last until the bell. The run is 3 minutes, not 30. A fall opens five questions. A wrong answer explains the right one and stays on that question. It does not end the run. The page has a real title. Bugs, shots, gems, puddles, sparks, and zap chains are taken from pools and reused. The hero is still the knight sheet, and the enemies are still the monster sheets. Replacing those with a bee and cute bugs, and the full Hive Horde rebuild prompt, were not done. |
| `/invaders` | Number Invaders | Still a Space Invaders-style scene: numbers on the aliens, bunkers, and a ship that moves and fires from the same tap. The planned rework is Number Drops: numbered raindrops, the voice says a number, the child taps that drop, and there is no shooting, no bunkers, and no “game over”. |
| `/galactic` | Galactic Dino Blaster | Look through a cockpit window and tap dino ships. Ten shots, then a plus or minus problem reloads them. Easy no longer ends by itself with no ships on screen: ships stay inside the glass, Easy moves and shoots more slowly, and there is a short grace after start. Nothing starts until Go. Level buttons sit on the Go card, not on the lip of the window. A shot says “Hit!” or “Miss” and shows the shots left. The rename to Star Collector and the 0–5 / 0–10 level cap were not done. |
| `/tictac` | Tik Tak Toe | You are X. Neon squares. The first tap is captured even if the canvas is not ready yet, and the hit test uses the cell on screen rather than a warped solver. Easy, medium, and hard sometimes play a random square. Perfect always plays the best move. The prompt keeps a reserved height so the board does not jump. A loss still counts as a round. |
| `/puffer` | Puffer Commander | Hold to pump a puffer fish. It grows and counts up. At ten it pops. The reef is what you guard. |
| `/tower` | Bee Tower | One lane. Unlock rows, grow the castle, and solve math for a boost. Ten coins combine. Review verdict was to take it off the kindergarten menu and keep it for grades 4–6. It is still linked. |
| `/castle` | Castle Defense | Add troops and send them. One soldier stops one enemy. The numbers add and subtract as they fight. Known remaining work: always send 1 to 5 enemies, never 0; ask “How many are left?” with three choices; a clear win or lose line; reset and cap totals at 10; draw every figure, not only eight. |
| `/tomato` | Tomato Patch | Grow three tomato plants. Dig, seed, cover, water, and watch. Pick the red ones. No score. |
| `/camp` | Campfire | Toss sticks from a pile, strike the flint, and keep the fire going. The flame and the bar shrink as the fire dies. More wood raises the fire gradually. It does not jump back to full from one stick, and it does not snap to empty. Roast a marshmallow while it is burning. |
| `/compass` | Find Direction | Hear a direction, such as northeast. Turn until that way sits at the top. The round does not start on south, because that would complete itself, and it does not start until the phone compass is on. |
| `/drive` | Stop and Go | Stop signs and lights. Red means stop. Green means go. Then pick a way. |
| `/maze` | Crystal Maze | A bee wizard looks for a crystal. Hear up, down, left, right, forward, or back. Each maze is harder. |

## 10. Art and clips

- Game card stills live in `public/images/games/`.
- Menu loops live in `public/videos/menu/`. A card image `foo.jpg` looks for `foo.mp4`. The loop is built to play forward and then back.
- Story, animal, myth, faith, holiday, and Simon clips live under `public/videos/` in matching folders.
- Sprite masters for dinosaurs, cars, and blocks also exist under `assets/sprites/`. The running app uses the copies in `public/images`. The car color experiments in `assets/sprites/cars/work` were scratch and have been removed.
- Hive Horde and Bee Tower still draw the knight and monster walk cycles from `public/images/tower/walk/`. The logic names are bug names. The pictures are not.

## 11. Performance notes

- Home clips load only when the card is in view, then sit in the Cache API. Starting every clip at once made the home screen hitch.
- Hive Horde preallocates foes, bolts, drops, puddles, sparks, slashes, and zap chains. Spawning writes into a free slot. Death marks the slot free. The hot loop does not `filter` those arrays into new ones.
- Final-boss style moments in Honey Blaster were hitching on stacked shader effects. The practical fix used elsewhere is to reuse objects and to avoid allocating inside the frame, not to remove the mechanic.
- The globe’s extra generated background was removed. Stars stay.

## 12. Build, check, and publish

```bash
npx tsc --noEmit
node scripts/with-app-env.mjs ./node_modules/vite/bin/vite.js build
```

The Pages export serves that build and writes one `index.html` per route:

```bash
node scripts/with-app-env.mjs ./node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 8081
PAGES_ORIGIN=http://127.0.0.1:8081 node scripts/export-pages.mjs
```

The export directory is `/tmp/busy-bee-pages` unless `PAGES_OUT` is set. It includes `.nojekyll` so GitHub Pages serves the files as they are.

Do not publish a TanStack Start version below 1.168.60. Older builds are refused because of a framework security issue.

## 13. Conversation summary

This is the product history of Busy Bee from the working sessions that built and reviewed it. Personal conversations that are not about the app are not recorded here.

### Early shape

The app started as a small set of tracing and speaking games for a kindergarten child: letters, numbers, words, names, shapes, then counting and color games. The brief stayed the same the whole way: short, spoken, touch-first, and honest when the child is wrong.

Art requests ran alongside the code. Game cards, flashcards, icons, and looping clips were generated to match each activity. A fixed pattern background was added on the home screen, then the same idea was asked for the games so they would not sit on a blank cream page.

### Making it fit a phone

A long stretch of work was about the phone frame. Full-page scrolls were cutting off the big picture. Holidays, myths, animals, faith, and Story Time were changed so the picture stays fixed at the top, about two-fifths to half the screen, and the choices scroll underneath. Story Time’s book list had been crushed into unreadable rows. It was opened back up and allowed to scroll.

The home control at the top had become an invisible tap target. It was supposed to say Home and accept a tap anywhere in that band.

Hunt games (color, number, and shape) were dropping fast taps. A second correct press, made immediately, did nothing. That was treated as a bug, not as a built-in delay.

### Game-by-game polish

A master review (the Hivekins notes of 10 November 2026) listed every game with a verdict and numbered steps. The working rule was strict: show the steps, then change only the numbers that were named. “Next” meant leave that game and read the following one. “All” or a list of numbers meant do those steps and nothing else.

What that pass changed, in the order it was done:

- Tik Tak Toe: the first tap was being lost, and the board jumped when the prompt changed. The tap is stored until the canvas is ready, the cell is chosen in screen space, and the prompt keeps its height. A loss counts as a round. The opponent’s easy mode can blunder.
- Cannon Brawl: the aim guide is always drawn, shots are round honey dots, and the word on screen is Power.
- Honey Blaster: “Nice try” replaces a harsh game-over line. Easy, Medium, Hard, and Super Hard were added with the ranges in the core-games table. Super Hard is the old game.
- Straight Math: the first problem is no longer 0+0. A miss shows dots and does not count.
- Hive Horde: 3 minutes, a real title, a math miss that explains and retries, and object pools for enemies and particles.
- Galactic Dino Blaster: ships stay in the window, the round waits for Go, level buttons moved off the glass, and a shot announces hit or miss.

Games whose steps were read and then skipped, or only partly done, are called out in the tables above. Dino Den, Castle Defense, Kingdoms, Bee Tower, Number Invaders, and Letter Song still have open review items.

### Other fixes that came in beside the checklist

These were direct play notes, not checklist steps.

- Honey Blaster’s bee needed to move vertically so the child could dodge, and the final boss needed more health, faster spawns, and less hitching when many hits landed.
- Dino Count’s dinosaurs were scaled, then scaled back down when they spawned off screen. More flyers were requested. Draw order follows height.
- Cup Dino went through several wrong interpretations of “3D”. The cups are real 3D with light. The dinosaur is a flat sprite standing under the cup.
- Dino Hop’s jump was too short after the scene was scaled up. Dino Eggs’ dinosaurs were far too big and the grass was too high. Dino Pop’s side sprites were cropped, and a small camera tilt was added.
- Day and Night lost the sun and moon during an orbit fix. They were required back, rising in the east.
- Compass must not auto-complete, and must wait until the device compass is actually on.
- Campfire must accept wood, shrink as it burns, and recover gradually.
- Block Add keeps tap-to-count and adds a glowing numeral above each group.
- Money repeats its request. Moon Phases repeats “find (phase)” and quizzes from buttons around the moon.
- Globe and Maps opens a clip full screen and closes cleanly. The generated page background behind the globe was removed. Stars stay.
- Pledge Garden was jumping to the top on some tab changes and not others.
- Menu clips were only partly generated when image usage ran out. They should cache, and they should not all decode at once.

### Cleanup and backup

A cleanup pass removed the review document, old preview screenshots, the last local build output, and unused car color tests, then packed the git store. A code pass removed helpers nothing called: the old Honey Blaster `speakMath`, unused Simon WAV beeps, the unused maze `OPPOSITE` map, and a few unused locals.

The source was pushed to `busy-bee`. A production build was exported and pushed to `dstewart3919.github.io`. Pages can take a minute to show a new commit.

## 14. What is still open

From the last unread or unfinished review items:

1. Letter Song still needs an in-app song. The YouTube embeds are the known broken page.
2. Dino Den still needs the longer respawn grace, the kept question on a miss, no zero problems, an egg instead of a zap gun, and friendlier art.
3. Castle Defense can still send zero enemies, does the math itself, and does not show a clear win or loss.
4. Kingdoms is still in the kindergarten list and still has blank Egypt pictures and tiny labels.
5. Bee Tower is still in the kindergarten list.
6. Number Invaders is still a shooter. Number Drops is the intended game.
7. Hive Horde still uses the knight and the monster pictures.
8. Galactic Dino Blaster was not renamed, and its harder levels were not capped at 0–10.

Those eight are the honest leftover list. Everything else in the tables is either done or was explicitly skipped.
