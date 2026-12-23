# ⚽ Ֆուտբոլիստ Աշոտ · Footballer Ashot

**«Սովորի՛ր, խաղա՛, հաղթի՛ր»**: a football adventure game in Eastern Armenian for children aged 7–10. Ashot, number 20, dribbles, shoots, passes, keeps goal, travels through Armenia and wins cups. Mathematics, logic, Armenian, geography and science are part of the football, not a quiz next to it.

It runs in any modern browser on a computer, a tablet or a phone. There is no server, no account, no advertising, no tracking and nothing to buy.

## What is inside

| | |
|---|---|
| **Football** | 1×1, 2×2 and 3×3 matches with half-time and golden goal, penalties, free kicks over a moving wall, shootouts where Ashot is also the goalkeeper |
| **Learning modes** | Mathematics penalties · logic gates · Armenian letters and words · football knowledge · memory training · quick targets · nine Armenian towns · the coach's board (matching, ordering, memory cards) |
| **Questions** | 400 in Armenian, ten subjects, three levels; the arithmetic is checked by the tests |
| **Career** | 8 levels, 6 worlds, 38 missions, 6 cups, 15 achievements, 6 kits, balls, boots, socks, gloves, armbands, stadium decorations |
| **Help** | Difficulty follows the child, hints and explanations, second tries, no timer unless you switch it on, rewards are never taken away |
| **Parents** | Progress by subject and level, often missed questions, daily play limit, export and import, reset |

## Start

You need Node.js 24.15 or newer (`nvm install` reads `.nvmrc`).

```bash
npm install
npm start
```

Open <http://localhost:4200>.

| Command | What it does |
|---|---|
| `npm start` | Development server |
| `npm test` | Unit tests (Vitest) |
| `npm run build:pages` | Production build with relative paths, in `dist/footballer-ashot/browser` |
| `npm run e2e` | Plays the production build in a real browser (Playwright). Run `build:pages` first. `PW_CHANNEL=chrome` uses the installed Chrome. |
| `npm run build:private` | Build that contains the personalised hero, in `dist/private/browser`. **Do not publish it.** |
| `npm run hero` | Makes the personalised hero pack from the concept sheet (macOS) |

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | Arrows or W A S D | Joystick |
| Shoot | Hold and release Space | Hold and release «Հարված» |
| Pass | E | «Փոխանցում» |
| Sprint | Shift | «Արագ» |
| Jump (Armenia adventure) | ↑ or W | «Թռիչք» |
| Pause | Esc | ⏸ |

Penalties: point at the goal, hold for power, let go.

## The hero and privacy

The public version draws its own Ashot in code. The personalised hero is a picture of a real child, so it is **not in this repository**. A parent can import it on each device under *Ծնողների բաժին → Անհատական հերոս*. It then stays in that browser only. [docs/HERO_ASSETS.md](docs/HERO_ASSETS.md) explains the format and how to replace it.

The game sends no data anywhere. Progress lives in the browser's LocalStorage. It is **not** synchronised between devices; use export and import to move it.

## Deployment

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) tests, builds and publishes every push to `main`. Once per repository: **Settings → Pages → Source: GitHub Actions**. The game is then at `https://USERNAME.github.io/footballer-ashot/`.

| Problem | Reason and solution |
|---|---|
| Blank page, 404 for `.js` files | The build was made without `--base-href ./`. Use `npm run build:pages`. |
| 404 after reloading an inner page | Addresses must contain `#/`, for example `…/footballer-ashot/#/map`. |
| *deploy* fails with "Pages not enabled" | Choose *GitHub Actions* as the Pages source, then run the workflow again. |
| The old version is still shown | Pages caches for up to ten minutes. Reload without cache. |
| "A personalised hero pack was committed" | Remove the file from the commit. The check protects the child's picture. |

## How it is built

Angular 22 (standalone components, signals, hash routes, lazy pages) shows menus and the match display. Phaser 3 runs the pitch and loads only when a game starts.

```
src/app/core      models, settings tables, services, texts (i18n/hy.json)
src/app/features  one folder per page
src/app/shared    common components
src/game          art, scenes, entities, systems (pure rules without Phaser)
src/game/events   GameBus: every message between Angular and Phaser, typed
public/assets     questions (JSON), icons
e2e, tools, docs
```

- **Tune the economy** in `src/app/core/constants/rewards.ts`.
- **Add a question** to a file in `public/assets/questions/`; `npm test` checks it.
- **Change a text** in `src/app/core/i18n/hy.json`; unknown keys do not compile.

[docs/PLAN.md](docs/PLAN.md) lists what is done and the known limits.

## Licences

Noto Sans Armenian: SIL Open Font License. Phaser and Angular: MIT. All drawings, music and sounds are made by the code in this repository. The teams are fictional.
