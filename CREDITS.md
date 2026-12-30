# Credits & asset sources

## 3D models — Poly Haven (CC0, public domain, no attribution required)
Downloaded from https://polyhaven.com at 1k texture resolution and stored in `app/public/models/`.
The game recolours some of them when it loads (crimson velvet with a gilded frame, mauve, beige).

| Model | Used as |
|---|---|
| ArmChair_01 | gilded crimson armchairs (salon), mauve armchair (family area) |
| Sofa_01 | gilded crimson sofa (salon) |
| sofa_03 | mauve sofas (family area) |
| throw_pillows_01 | orange cushions on the family sofas |
| Chandelier_03 | crystal chandeliers (reception, lounge) |
| dining_chair_02 | dining chairs (beige and dusty pink) |
| vintage_cabinet_01 | china cabinet (vitrine) |
| ClassicConsole_01 | corridor console under the phone |
| ornate_mirror_01, potted_plant_01 | downloaded but not placed yet |

## Photo textures — Poly Haven (CC0, public domain, no attribution required)
Scanned surfaces downloaded from https://polyhaven.com at 1k (colour, normal and roughness maps), stored in `app/public/textures/` (21 files, 12.4 MB).

| Texture | Used as |
|---|---|
| asphalt_02 | the city's roads and the car parks |
| interlocking_concrete_pavers | pavements and open squares |
| white_plaster_02 | the plaster on sand and cream building fronts; the fine plaster relief on the flat's painted walls and ceiling (the paint colours stay the flat's own) |
| brushed_concrete | the plaster on grey and ochre building fronts |
| worn_plaster_wall | the older dusty-rose blocks |
| marble_01, yellow_plaster_02 | downloaded, not used |

The building fronts (`app/src/world/facades.ts`) are painted by the game's code on top of these photos: windows, wooden shutters, balconies, AC units, satellite dishes, grime, and a street-level row of small shops with plain Arabic shop-type names (pharmacy, bakery, koshary…). They are not copies of real buildings or real shops.

## Chat AI (runs on this PC, no account, no API key)
- WebLLM 0.2.89 (`@mlc-ai/web-llm`, https://github.com/mlc-ai/web-llm, Apache-2.0) runs the model in the browser on the graphics chip (WebGPU), inside a Web Worker.
- Model: Qwen2.5-0.5B-Instruct by the Qwen team at Alibaba Cloud (Apache-2.0), in MLC's 4-bit build `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f16_1-MLC), with WebLLM's WebGPU runtime `Qwen2-0.5B-Instruct-q4f16_1_cs1k-webgpu.wasm` (binary-mlc-llm-libs, web-llm-models/v0_2_87/base). 18 files, 281.8 MB, stored in `ai/` next to the app and served by the launcher at `/ai/`.
- What you type and what people answer never leaves the computer. Each character's personality and fallback lines are written for the game.

## Health
- Meal calories are approximate typical values per serving, written for the game. Burn rates use a resting rate plus activity, and run on game time (about 36× faster than the clock).

## Everything else
- Walls, floors, fabrics, wood, rugs and the remaining furniture are generated in code (`app/src/world/textures.ts`, `furnish.ts`).
- The old cook in the kitchen, his plate of chicken and the ginger kitty (`app/src/game/friends.ts`) are built in code from simple shapes and canvas textures.
- Most sound is synthesised with WebAudio at runtime, including the cook's bellowing, the screams, the cat's hiss, beeps, jingles and the oven.
- Real recorded sound effects, all by Joseph Sardin from BigSoundBank (https://bigsoundbank.com), CC0 (public domain). They were trimmed to the part the game uses and saved as small mono MP3s in `app/public/sfx/`:
  - `horn1/2/3.mp3`: "Recent car horn #1", "#2" and "#7" (0257, 0258, 0969): your horn, other cars, distant traffic
  - `engine.mp3`: "Small gasoline engine" (0966), 3.5 s of the idle, looped: the car and the scooter
  - `steps.mp3`: "Footsteps, Shoe on Concrete" (0514), cut into single steps
  - `crunch1.mp3`, `crunch2.mp3`: "Eating potato chips #2" (1432) and "Apple crunched #1" (1113): eating
  - `flush.mp3`: "Flush #2" (0141); `tap.mp3`: "Faucet" (0042): the plant and washing your face
  - `fry.mp3`: "Frying pan #3" (0145), looped: frying eggs and the Sizzler steaks
  - `kettle.mp3`: "Whistling kettle #1" (1351); `bikebell.mp3`: "Bell bike #1" (0028): the bikes and the scooter bell
  - `doorbell.mp3`: "Doorbell #2" (0160): the delivery riders
  - `dooropen.mp3`, `doorclose.mp3`: "Apartment Door, Opening #1" and "Closing #1" (1702, 1704)
  - `lock.mp3`: "Interior door lock" (0037): locked doors
  - `punch1.mp3`, `punch2.mp3`: "Punch #4" and "Punch #3" (2459, 0806): hits
  - `clank.mp3`: "Dumbbell, placed #2" (3296): gym weights
- The kitty's meows, kitten mews, purr and angry yowl are real cat recordings by Joseph Sardin from BigSoundBank (https://bigsoundbank.com), all CC0 (public domain). They are kept in `app/public/sfx/cat/`:
  - `meow1`–`meow5.mp3`: "Meow cat #1" to "#5" (sounds 1889–1893)
  - `meow6.mp3`: "Little meow of a cat" (0494)
  - `kitten1.mp3`: "Mewing kitten 3 weeks" (0390); `kitten2.mp3`: "Mewing kitten 2 months" (0372)
  - `purr.mp3`: "Cat Purr" (0436)
  - `roar1.mp3`, `roar2.mp3`: "Cat roar #1" and "#2" (1881, 1882)
- No video frames, photos or people from the home video are used anywhere.
- Libraries: three.js (MIT), Vite (MIT), TypeScript (Apache-2.0), WebLLM (Apache-2.0).
- The delivery riders, Dad (`app/src/game/people.ts`), the screaming lady in the master bed (`lady.ts`) and the angry painter in the study (`girl.ts`) are invented characters built from simple shapes. The talabat and 4 Seeds names appear only in their dialogue; no logos or brand artwork are used. Every character's voice is a text-to-speech voice. With internet, the game uses Microsoft Edge's natural (neural) online voices, one per character: the line being spoken is sent to Microsoft's speech service, and nothing else. Without internet, or if an online voice fails, it switches back to your computer's built-in voices.
- The night out, the city drive, the APEX 7★ gym and everyone in them (`outing.ts`, `city.ts`, `gym.ts`, `lifter.ts`, `brawl.ts`, `extras.ts`) are built in code from simple shapes and canvas textures. The car screen, maps, story screen and HUDs are drawn by the game. They are generic and carry no CarPlay, Google, Instagram or McDonald's logos or artwork; those names appear only in text.
- The gym bros are invented muscular characters who only share names with the user's friends. They are not modelled on anyone.
- The mirror pic is a screenshot of the game's own 3D scene. "Save photo" downloads it to your computer. "Post to story" happens only inside the game; nothing is uploaded.
- Music: the in-game music library plays only the songs you put in `app/public/music` (or `app/dist/music`) yourself, plus any file you add from your own computer (kept in this browser only). No music is bundled with the game.
- Omar (`omar.ts`) is an invented muscular character built from simple shapes. His computer-engineering slides (K-map, pipeline, CMOS inverter, Big-O, FSM, memory hierarchy, Verilog, Fourier) are drawn by the game's own code.
- Sizzler (`sizzler.ts`) is a made-up five-star dining room built in code; the Sizzler name appears only in text and on a plain painted sign, with no logos or brand artwork. Its diners, waiters and chefs are generic shapes.
- Sizzler menu, calories and macros: a selection from Sizzler's menu. Figures from dishcript.com/sizzler-menu (2026 table, citing Sizzler's own menu PDF), CalorieKing (Steak & Malibu Chicken, Classic Steak Trio) and FatSecret (Steak & Lobster). The calories match the menu PDF at sizzler.com. Prices are shown in Egyptian pounds at roughly 50 EGP to the dollar.
- Family TV time (`den.ts`): Mom, Karma, Omar and the kitty sometimes come to the TV sofas, watch together and chat. Every line is written for the game.
- Dad and Omar on outings: the same invented models come along on the stairs, the street, the family car, the scooter club, McDonald's, Sizzler, Seoudi Market and the gym (Omar trains with the bros; the family watches from a bench). Omar can also ride shotgun when you drive Mom's car to the gym.
- Seoudi Market (`seoudi.ts`) is a supermarket built in code and modelled on how a big Cairo branch is laid out. The Seoudi Market name appears only in text and on plain painted signs, with no logos or brand artwork. Shoppers, cashiers, the butcher, the baker and the chef are generic shapes. Layout research (hot-food counters, a bakery baking fresh bread twice a day, butchery and fresh counters, household goods): Enterprise (enterpriseam.com, Oct 2024, "Our favorite grocery store now has hot meals"), Cairo360 (cairo360.com), Lebensmittel Zeitung's photo tour of the Madinaty store (lebensmittelzeitung.net), and the Seoudi app's App Store listing. Grocery prices are rough Cairo supermarket prices in EGP, written for the game. Hot-food calories and macros are typical values per serving for each dish; Seoudi doesn't publish nutrition for its hot food.
- Your phone (`phone.ts`, `phoneapps.ts`, `social.ts`, `phone.css`): an original "Pro Max"-style phone drawn entirely in HTML/CSS. Every app icon is drawn for the game as a simple SVG. Phone, Messages, Camera, Photos, Maps, Music, Weather, Clock, Calculator, Notes, Settings, Instagram and Snapchat appear only as plain text names, with no Apple, Instagram or Snapchat logos, fonts or artwork. Every post, reel and story in the social apps is a scene drawn by the game's own canvas code (gym bars, food, cars, cats, Cairo views, Karma's rainbows). They contain no real photos and no people. The accounts and handles are made up. Phone numbers are invented 555 numbers. Ringtones, the reel beats and the camera shutter are synthesised with WebAudio. Photos you take are screenshots of the game's own 3D scene, kept only in this browser (localStorage). Posting, snaps and stories happen only inside the game; nothing is uploaded. Call and text lines are written for the game and spoken with the same voices as everyone else.
- Ringtones (Daybreak, Ripple, Lagoon, Hilltop, Night Owl, Lantern, Old Phone) are original melodies written for the game and synthesised live with the Web Audio API (marimba, bell, pluck and bell-phone sounds). They are not recordings and not copies of any phone maker's ringtones. The car's seatbelt and door chimes and its reversing beeps are synthesised the same way.
- Your own ringtones: audio files you put in `app/public/ringtones` show up under MY RINGTONES in the phone's Settings › Ringtone and ring when someone calls. They are the player's own files, kept on this PC; they are not part of the game, not made for it, and not covered by this list. Don't share or publish a copy of the game with them inside.
- Street violence in the drive (`brawl.ts`): the blood pools, splatters and banknotes are plain coloured shapes made in code. There are no textures or photos, and the people are the same generated models as the rest of the street.
- Passers-by, diners, shop staff and waiters (`extras.ts`) are invented people generated in code: jointed limbs, faces, hair, beards, hijabs and glasses, in everyday clothes. Nobody real is modelled.
- The city sky, sky light and colour grading (`sky.ts`, `post.ts`) are made in code: a gradient sky dome that lights and reflects in the street, bloom, anti-aliasing, a vignette and film grain.

## Network
- Every sky in the game follows Cairo's clock (Africa/Cairo time zone, worked out on your computer): the flat's window views, the street, the scooter club, the drive-thru, the drive, the city, and the windows of the gym and Sizzler, and the car park outside Seoudi Market. The flat's wall clock and the HUD show Cairo time too.
- The live Cairo weather comes from Open-Meteo (https://open-meteo.com, free, no account, CC BY 4.0 data). The game sends only Cairo's fixed coordinates (30.04 N, 31.24 E). It asks at most once every 15 minutes. Offline, the time still follows Cairo and the weather falls back to clear.
