# Smash Town: current state (short summary, kept up to date)

Details and history: `docs/STATUS_AND_IDEAS.md` (numbered sections). Next steps: `docs/HANDOFF.md` section 5. Original design: `docs/GDD.md` (v3, partly historical). Old roadmap: `docs/ROADMAP.md` (finished).

## What it is
Browser 3D arcade open-world sandbox. Three.js r187, TypeScript (strict), Vite. All models and sound are procedural (plus mocap animation JSON and packed prop/weapon models in `public/models`). English default, Korean selectable. Keyboard/mouse, touch and gamepad. Static site (Render) and Android debug APK (GitHub Actions).

## Size and quality gates
- `src/`: about 150 files, about 32,000 lines (biggest: `game.ts`, `humans.ts`, `world.ts`, `story.ts`, `townsfolk.ts`).
- 30 headless Playwright tests in `tests/`, all listed in `npm test` (10+ minutes on SwiftShader). CI: `.github/workflows/test.yml` (typecheck + full suite).
- Save: 3 slots (`smashtown.save.v1`, `.v1.s2`, `.v1.s3`), versioned migration in `saveMigrate.ts`.
- Nobody dies in any mode; everyone is knocked out and recovers. Kids Mode is a separate no-pedestrian mode.

## Content
Story (8 chapters) and sandbox; regions: city, pine village, willow fields, ski mountain, mine town, desert, Coral Isles, airport and industry. Cars, bikes, buses, taxis, boats, planes, helicopters. 5-star police, heists, gangs, riots, radio (3 stations + lo-fi), weather per region, shops and interiors, achievements, daily challenges.
Radio DJ chatter (`djtalk.ts`), crew heists (`crew.ts`), chain explosions and mass panic (`chaos.ts`), device benchmark (`?bench=1`, `docs/PERFORMANCE.md`).
Living society (`townsfolk.ts`, `society.ts`): 60 named citizens with timetables, bonds, stories, errands, prosperity-driven prices, festivals, elections, newcomers.

## Known gaps
- Performance on real phones and low-end laptops is unmeasured (only a draw-call budget test).
- Runtime randomness goes through `rand01()` (seedable); tests can force it with `setRandomSource`.
- Very large files (`game.ts` 2.4k lines) need splitting.
- Shop interiors have no real simulation; clerks use a generic model.
- No tests yet for citizen muttering bubbles (only icons).
