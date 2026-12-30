# إيجار قديم — The Last Tenant · Roadmap (details for later)

The current build can be played from start to finish locally. These items were set aside to save time.

## Visuals
- More realistic models: place the gilt mirror and plant (already downloaded), and find CC0 models or make detailed ones for the fridge, gas range, beds, desk and gaming chair, and the bathroom fittings (Poly Haven has none of these).
- Photo-scanned CC0 materials for the marble floor, wall paint, curtains and rugs (Poly Haven textures).
- Profile frame rate with the new models: the browser pane measured ~23 fps in the corridor, and the game drops to Low quality on its own when it's slow.
- Real ambient occlusion. three r188 dropped GTAOPass, so the options are `n8ao` (MIT) or a small custom SSAO pass. Blob contact shadows stand in for now.
- Curtains you can open and close, moonlight shafts through them, and dust motes.
- Hand-tuning each room against FLAT.md: furniture positions, clutter density, exposure.
- Better door and drawer animation curves, plus a cloth sim for the curtains.

## Gameplay / story
- The old cook and the kitty (`app/src/game/friends.ts`):
  - the kitty walks through furniture instead of hopping onto it;
  - the cook, the riders and the lady have no collision, so you can walk through them;
  - mid-task states (carrying the kitty, the cook baking, a delivery in progress, the lady out of bed) aren't saved: loading puts the kitty back on the loose unless she was already baked.
- The interior doors were removed so every room is visible from the hallway, so door puzzles and door noises no longer apply.
- DESIGN.md with a spoiler warning: the full puzzle graph, each thief's timeline, and the conditions for every ending.
- A different act-3 twist for each thief (right now the twist is shared and the thief's tells differ).
- More events where the flat changes on its own (lights flicker, a tap drips, the TV switches on).
- More dialogue lines and trust reactions for each suspect.

## QA
- Automated tests: a headless solvability walk for every thief and code seed, a save/load round-trip, and a check that every ending can be reached.
- Screenshot QA for each room using the `window.__tlt.teleport` dev hook.
- Performance profiling on a low-end laptop GPU.

## Assets & sources
- See CREDITS.md. Some furniture comes from CC0 Poly Haven models. Everything else, including all sound, is generated in code. No video frames are used.
- Libraries: three.js (MIT), Vite (MIT), TypeScript (Apache-2.0).
- The fonts are system fonts.

## Rules kept
- The code is on GitHub (public), but the game isn't hosted anywhere. Private files (the source video, photos, personal media) and copyrighted files stay on this PC only (see .gitignore).
- No people are modelled. Suspects appear only as voice and text.
- No addresses, documents or private details from the video.
