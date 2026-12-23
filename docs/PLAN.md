# Plan and status

| Phase | Content | Status |
|---|---|---|
| 1 | Angular + Phaser, hero system, menu, stadium, movement, ball physics, mathematics penalties, goalkeeper, rewards, saving, keyboard and touch | done |
| 2 | Logic dribbling, Armenian letters, football free kicks, memory, quick targets, coach's board, adaptive difficulty | done |
| 3 | Career, worlds, Armenia map with nine towns, matches, cups, stadiums, achievements, wardrobe | done |
| 4 | 400 questions, sound, voice, parent section, accessibility, tests, deployment | done |

## Decisions

- **Rules live outside Phaser.** `src/game/systems` holds match, shot, memory and platform rules as plain TypeScript, so whole matches run in the unit tests.
- **A miss is not a wrong answer.** Over the bar, wide, post, saved or blocked keeps the same question and does not count in the statistics.
- **Football decides matches.** Answer rings on the pitch give a super shot, and the coach's question at half-time gives speed. The score comes only from goals.
- **One rival setting.** Rivals are one step gentler than the mission unless a parent changes it.
- **Hash routes and relative paths**, so any static host works.

## Known limits

- **Armenian voice.** Browsers rarely have an Armenian voice. Without one the switch is off and everything stays readable on screen.
- **Slide** exists as an animation for the hero, but no control uses it; tackling is automatic when Ashot reaches the ball.
- **Sound** is synthesised. There are no recorded commentators.
- **Progress** belongs to one browser. Private windows and cleared site data lose it; export it first.
- **Accessibility.** Menus and the coach's board work with a keyboard and a screen reader. The pitch itself is visual.
