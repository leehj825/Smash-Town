# 🚗 Smash Town

Instant, zero-install arcade GTA in your browser: a stylized low-poly coastal city built **100% procedurally in code** (no model files) with Three.js + TypeScript + Vite. English is the default language; Korean (`한국어`) is switchable in the Pause/Settings menu.

Implements all four phases of the Game Design Document, the v2 on-foot combat update, and the post-GDD roadmap in [`docs/ROADMAP.md`](docs/ROADMAP.md) (economy, guns, tougher police, rooftops and shops, more story, radio and weather).

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production bundle in dist/
```

## Controls

| Context | Input | Action |
| --- | --- | --- |
| Driving | `W A S D` / arrows | Drive |
| Driving | `Space` / `Shift` | Handbrake drift / Nitro |
| Both | `F` (or `E`) | Enter / exit vehicle (3.2 m scan, hijacks traffic & police cars) |
| On foot | `W A S D` | Camera-relative walk (4.5 m/s); `Shift` sprints (8.2 m/s) |
| On foot | Left click / `J` | Punch 3-hit combo, or weapon swing (buffered in the last 0.12 s of recovery) |
| On foot | Right click / `Q` / `K` | Power kick (huge knockback; smashes props) |
| On foot | `Space` | Dodge roll in combat (i-frames), otherwise jump; `Ctrl`/`Alt` always dodge, `C` always jumps |
| On foot | `1` / `2` / `3` / `4` | Draw a slot: melee (again to put away) / sidearm / main gun / throw or tool |
| On foot | `5` (or `U` donut, `I` armour) | Eat a donut when hurt, otherwise put on body armour |
| On foot | wheel / `V` | Cycle through what you carry |
| On foot | `G` (touch: `BAG`, or hold a slot) | Open the bag: everything you own, with ammo and upgrades |
| On foot | `Z` | Use the chosen tool (smoke grenade, C4, spike strip) |
| On foot | Left click (hold) / `R` | Fire a gun (automatic guns repeat) / reload |
| On foot, gun out | Right mouse (hold) | Zoom: a closer over-the-shoulder camera and a tighter crosshair (right click kicks only with fists). `Shift` sprints and lowers the gun |
| On foot | `F` at a ladder or shop door | Climb to a rooftop, or walk into a shop (doors are locked while the police are after you) |
| On foot | Mouse (click to capture) / drag | Orbit camera; auto-aligns behind you while sprinting |
| Always | `T` / `R` / `N` / `Esc` | Time of day / reset car (driving) or reload (on foot) / next radio station or off / pause & settings |
| Always | `M` (or the map button on touch) | Big map: your position, the story goal with its road route, garages, jobs, golden stars and the chapter checklist |
| Touch | left stick / buttons | On foot: analog stick (forward, back, strafe) + KICK / DODGE / JUMP / WPN / F / HIT; driving: steer arrows + gas, nitro, drift; drag the canvas to orbit |

### Gamepad (Xbox / PlayStation / most standard controllers)

Plug in or pair a controller, then press any button; the on-screen hints switch to controller wording (and back when you touch the keyboard or mouse). Controllers vibrate on crashes, hits and smashes where the browser supports it.

| Context | Controller | Action |
| --- | --- | --- |
| Driving | RT / LT | Gas / brake and reverse |
| Driving | Left stick | Steer |
| Driving | A (hold) / RB (hold) | Handbrake drift / Nitro |
| On foot | Left stick / Right stick | Move (camera-relative) / Orbit camera |
| On foot | X / RB | Punch or weapon swing / Kick |
| On foot, gun out | RT (hold) / LT (hold) | Fire / Zoom (L3 sprints) |
| On foot | A / B | Jump (or dodge in a fight) / Dodge roll |
| On foot | LT or L3 (hold) / LB | Sprint / Switch weapon (D-pad left / right also cycle) |
| Always | Y | Enter / exit vehicle (also advances story conversations, as do A and Start) |
| Always | Start / Back / D-pad up | Pause / Reset car / Time of day |
| Always | Right-stick click (R3) | Big map |
| Menus | D-pad + A, B or Start | Move the highlight and press, go back |

## What's in the game

- **First day:** a new story is taught by doing (one line of help and a blinking button, $60 in small rewards). The phone lists three **things to do today** and guides you there.
- **Your house:** buy furniture and a gun rack at home (`L` or the on-screen button); each piece adds a little armour when you rest.
- **Neighbourhood standing:** from hero (15% off) to feared (Main Street shops refuse you).
- **Weapon feel:** the bat launches, the baton stuns, paintball blinds police and gangs.

- **City:** a ~600 × 580 m procedurally generated road network (alleys, streets, avenues, a coastal highway, pedestrian streets, dead ends) with Sunset Beach, Old Town (lit `24h MOTEL` / `DONUTS` signboards), Downtown with a fountain plaza, suburbs with houses and a lake, a Harbor with a boat basin, parks, a river crossed by bridges, forest corners and mountains. Instanced palms, trees, lamps, hydrants, benches, newsstands and trash cans.
- **Vehicles:** 12 procedural vehicles - eight player cars (sports, sedan, taxi, pickup, muscle, supercar, limo, monster truck) plus police cruiser, interceptor, SWAT van and armored truck - with arcade drift physics, nitro, damage stages (sparks → smoke → flames → explosion) and ramp jumps.
- **On-foot combat:** blocky humanoid rig on the same 15-joint skeleton as [`model_check`](https://github.com/leehj825/model_check) (`hips, torso, head, hip/knee/ank, sh/el/wr`, left = +x, right-hand weapon socket), animated with the **motion-capture clips from `model_check`** (idle, walk, run, strafe, backpedal, punch ×3, kick, bat swings, dodge roll, hit react, knockdown/get-up, jump), time-warped so each strike lands in the GDD's active window. Hit-stop, screen shake, slash trails and comic `POW!` / `WHAM!` / `SMASH!` popups (localized `퍽!` / `쾅!` / `박살!`).
- **Smash combos:** hydrants (5 s water spray), lamps, palms, benches, newsstands and trash cans tumble away as pooled physics bodies; combo multiplier ×1–×10 with a 4 s timer.
- **Living city:** waypoint civilian traffic that stops for people in the road, pooled walking/fleeing pedestrians. Hijacking a car makes its driver (civilian or cop) climb out.
- **Nobody dies:** defeated cops, citizens and the player are only knocked out and recover.
- **Wanted 1–5★** (1 / 3 / 5 / 8 / 10 police cars): patrol cruisers with PIT ramming, roadblocks, interceptors, SWAT vans with predictive steering, armored units, and foot cops that exit cruisers, surround you and melee with batons.
- **Pay & Spray garages:** repair (also fixes shredded tyres), Quick Respray to clear the heat ($500 per star, not while police are close), a vehicle shop (eight cars including a stretch limo and a monster truck), per-car tuning (engine, nitro, armor, tyres), paint and neon, on-foot training and an Arms tab. Money, upgrades, guns and ammo persist in `localStorage`; bail is free under $500 so you can never be locked out.
- **Guns:** pistol (unlimited spare ammo), SMG, shotgun, rocket launcher, a harmless paintball gun and grenades with magazines, real reload and throw animations, soft aim assist, tracers and blasts. Hits stun instead of kill. Firing adds heat. You take one sidearm and one main gun; the others stay in storage and are swapped at home, in the garage or at the Gun Shop. Getting knocked out or busted costs half the spare ammo you were carrying.
- **Crosshair:** with a gun out there is a crosshair in the middle of the screen; the camera tightens over the shoulder, the body keeps facing where you look, and shots go to the point under the crosshair (over low props and roofs, up at the helicopter). It turns red over cops, police cars and the helicopter, flashes on a hit, and shows a lock box for rockets.
- **Pickups:** health packs, armor, cash, ammo and burger stands ($15, full health) on the pavements, plus drops from police.
- **Tougher police:** riot cops with shields (4+ stars), a searchlight helicopter at 5 stars (a rocket brings it down for a bounty) and spike strips ahead of roadblocks.
- **Rooftops and shops:** ladders to the roofs of eight old-town buildings, rooftop golden stars, the Rooftop Dash gig, and five walk-in shops (donuts, guns, clothes, arcade, motel); three of them can be bought for passive income.
- **More to do:** a second story arc (chapters 6-8), festival flags and fireworks after the first arc, taxi fares and a thief chase, 12 achievements, 3 daily challenges and a stats panel.
- **Radio and weather:** three procedural radio stations (`N`), and auto/clear/rain/fog/storm weather that dims the sky, thickens fog and loosens tyre grip.
- **Story + freedom:** "Save Old Town" in eight chapters with short bilingual conversations, a limo mission, harbor crates and two fireworks finales - optional, with a gold arrow, a road route on the minimap and a big map (`M`) to follow. Gigs, 16 golden stars and free roaming stay available the whole time.
- **Quick gigs:** Defeat the Police (brawl), Smash Rampage, Hot Delivery, Grand Hijack.
- **Controls:** keyboard + mouse, touch (analog stick + buttons) and **gamepad** (analog driving, on-foot combat, menu navigation, rumble).
- **Presentation:** 2-light rig, player-following texel-snapped shadows, ACES + selective bloom, day/sunset/night cycle with glowing windows/lamps/signs/headlights, procedural Web Audio (engine, tire screech, siren, footsteps, whooshes, impacts), rotating minimap with blips, EN/KO i18n, High/Medium/Low quality, mobile touch controls.

## Outbreak (zombie modes)

Pick **OUTBREAK** on the title screen (or `?mode=zombie&z=wave|week|night|turf|taxi`). The infected are neighbours with a fever: they are knocked out or cured, never killed. These modes have their own save and never touch a story slot.

| Mode | What you do | Ends when |
|---|---|---|
| Wave defence | Hold the plaza; shop and build between waves | you go down (best wave is kept) |
| Seven days | Search supply crates by day, hold the motel by night, one meal each dawn | the boat at the harbour after night 7 (saved every dawn) |
| Old Town Night | A six-chapter story: rescue Donna and Grandma May, make the vaccine, broadcast from City Hall | the vaccine rain (the chapter reached is saved) |
| Take back the city | Three nests in each of seven districts: beat the guards, stand on the nest | all districts are free (saved per district) |
| The last taxi | Pick up survivors and take them to City Hall | the clock or the taxi runs out (best is kept) |

**Part two of the story:** after the ending, the phone brings an infection alert, and the five outbreak modes play as five acts (Old Town Night, three days at the motel, rescuing 8 people by taxi, five waves at the plaza, taking back three districts). Your money, guns and friends come with you, and the story keeps what you earn when an act is won. **Ads (Android app only):** rewarded ads, always your choice, at most 5 a day: get back up once a run after being knocked out, double a wave's pay, or (in town, after the story's opening) have a fine for an arrest, a knock-out or a wreck handed back. The app carries Google's test ad ids; put your own in `android/app/build.gradle` before a release, and add a consent form and a privacy policy first. Knocking out or curing the infected pays $8 to $60 (in the modes with a shop). Keys: `6` vaccine bomb, `7` barricade (first press shows where it will stand, second builds; `Esc` cancels), `8` supplies (the same as the buttons on the left), `F` get in/out and search crates.

## Android debug APK

`android/` wraps the production build in a full-screen WebView (the Android back button acts as Escape / pause). The workflow `.github/workflows/android-debug.yml` runs `npm ci && npm run build`, builds a debug APK with Gradle, and publishes it as a **pre-release** on this repository (one per branch, tag `apk-<branch>`, replaced by every build). Pull requests only build it. Download `smash-town-<branch>-debug.apk` from the repo's Releases page and open it on a phone (allow installs from your browser/file manager), or use `adb install`.

To build it yourself you need Node 20+, JDK 17, the Android SDK (platform 34) and Gradle 8.9: `npm run build && cd android && gradle assembleDebug`. Debug builds allow `chrome://inspect` to inspect the game from a computer.
