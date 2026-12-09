# Defending Utopia

**Play now, free in your browser:** <https://metaskepsis.com/bullethell/>

A satirical 1990s-anime bullet hell. It is the year 2199, Earth has achieved full communism, and a fleet of capitalist alien robots arrives to charge subscription fees for sunlight. Karl Marx, Vladimir Lenin, Mao Zedong, Rosa Luxemburg and Albert Camus climb into transforming mechas to stop them.

- Four levels, each with its own enemies and mid-boss specials, and a New Game+ with two paths
- Spaceplane and giant-robot forms, shield parries, perks and summoned comrades
- Gamepad, keyboard and touch
- 18 songs in eight languages (pick the ones you like), and several hundred voiced lines

The game is free. **The best way to support it is to ⭐ star this repo.**

## What is in here

The complete game code: plain JavaScript on a canvas, with no framework and no dependencies.

| File | What it does |
|---|---|
| `game/src/engine.js` | Deterministic 60 Hz simulation: player, enemies, bosses, levels |
| `game/src/specials.js` | Enemy sets, parries, mid-boss special attacks |
| `game/src/renderer.js`, `stageart.js` | Drawing |
| `game/src/story.js`, `herolines.js` | Story scenes and one-liners |
| `game/src/audio.js` | Music shuffle, voices, synthesized effects |
| `game/src/main.js` | Menus, input, main loop |

The artwork, music and voice files are **not** in this repo, so a local copy runs without them. To try it, serve the `game` folder (`python3 -m http.server -d game`) and open the page it prints.

## About the content

This is parody. The heroes' lines are jokes written for the game, not quotations. The artwork, songs and voices were made with AI tools.

## License

Code: [PolyForm Noncommercial 1.0.0](LICENSE).
