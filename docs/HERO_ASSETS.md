# The personalised hero

## Three sources, in this order

1. **Imported** by a parent in *Ծնողների բաժին → Անհատական հերոս*. Kept in IndexedDB of that browser.
2. **Published** with the game: `public/assets/hero/ashot.heropack.json`.
3. **Drawn** by `src/game/art/rig.ts`, when no pack can be loaded.

The pack was published by the parent's decision. It contains the cartoon pictures only. The original concept sheet stays in `private/`, which git ignores, because its logo shows the child's full name; the deploy workflow stops if it is committed.

To take the avatar off the site, delete `public/assets/hero/ashot.heropack.json` and push. The drawn hero takes over. Copies in the git history and in other people's caches are not removed by that.

## Making the pack from the concept sheet

macOS 14 or newer, Python with Pillow and numpy:

```bash
python3 -m pip install pillow numpy
npm run hero
```

`tools/hero/build_pack.py` cuts the poses out of `private/hero-sheet.webp` with the on-device Vision framework. Nothing is uploaded. It aligns the frames and writes `public/assets/hero/ashot.heropack.json`.

## Format

| Field | Meaning |
|---|---|
| `format`, `version`, `number` | `footballer-ashot-heropack`, `1`, `20` |
| `frame` | Every frame is 280 × 312 px, two pixels per game unit. The anchor is between the feet at (140, 300). |
| `atlas`, `frames` | One WebP or PNG as a data URL, and the top-left corner of each frame |
| `heads` | `front`, `side`, `happy`: head pictures with the neck joint, used with the drawn body |
| `portrait`, `kits` | Pictures for the menus |

## Which picture belongs to which animation

The red home kit uses the pictures. Other kits, boots, socks, gloves and armbands use the drawn body with the same head, so the face never changes. The frame names per animation are the `sheet` lists in `src/game/art/poses.ts`:

| Animation | Frames | Note |
|---|---|---|
| idle | `cel0`, `cel1` | The larger standing poses are sharper than the first row |
| walk, dribble | `dribble0–3` | No walking poses in the sheet |
| run, sprint | `run0–4` | Sprint plays faster |
| jump | `jump0–3` | |
| pass, shoot | `kick0–3` | |
| slide | `kick0`, `slide0` | `slide0` is a rotated kick; **worth replacing** |
| celebrate, victory, trophy | `cel2–4` | |

To replace one: draw a 280 × 312 px frame with the feet at (140, 300), put it into the atlas, and add its corner to `frames`. The sheet is 1199 px wide, so the figures are about 120 px tall; a larger sheet would look sharper on big screens.
