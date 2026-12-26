# Cosmic Playground — 3D

Second production variation of The Insatiable Void. Jade approved the first 3D orchard after playtesting, asked for beautiful themed worlds with more unusual objects, and chose Cosmic Playground next because Rory loves eating planets.

## Design and implementation

- 536 collectibles and 21 distinct original 3D model types on a quiet midnight-indigo surface. Gold stars and stacked mission badges, cratered moons, meteors, icy comets, satellites, rockets, capsules, saucers, telescopes and space stations. All eight planets plus Pluto appear both in mixed groups and at larger sizes. Earth has colored continent facets, Jupiter has bands and red spots, Saturn and Uranus have actual modeled annular rings. The final collectible is a single giant Sun. No living characters.
- Visual sizes and positions are playful game proportions, not a scientifically scaled solar system. Planet models have distinct colors/forms rather than text labels. More varied footprints/heights are supplied through the theme, normalized to the same collision envelope.
- One shared CPU projection/physics runner (`../orchard-3d/play.js`) selects a theme config, instead of duplicating the renderer or changing the approved movement, collision, camera and falling logic. Orchard palette, ordered slots, physical heights and save key remain unchanged. The original illustrated six worlds and the gravity lab remain unchanged.
- Independent versioned saves: `insatiableVoid3DV1:space`. The existing shared tired-mode preference is respected, with drag-anywhere, keyboard and optional tap-to-collect. Settings pause physics and confirm refill, completion offers another deterministic board. The Cabinet's explicitly confirmed Void reset clears both 3D boards along with the original worlds.
- Reuses existing Cabinet home/gear/portal assets. No network runtime dependencies; browser offline caching is not guaranteed by this change.

## Test record

```sh
node --test games/insatiable-void/space-3d/tests/play.test.cjs games/insatiable-void/orchard-3d/tests/play.test.cjs games/insatiable-void/tests/*.js games/void-3d-lab/tests/*.cjs
```

46 automated tests passed during integration, with the 16 shared-engine/3D tests rerun after the final space proportion refinement. All pass. The actual physics clears all 536 space items including the Sun; tests verify nine distinct planets, real Saturn ring bands, finite model corners within bounds, portrait/landscape projection, pointer/tap behavior and independent progress restore. Projected drawing traces inspected at 390x820 and 1024x768, including the larger planets; these are not screenshots from an actual browser. Real iPad visual review, touch and frame rate remain to be checked by Jade/Rory. The initial board is silent and repeats its layout.

The first sculpted graphics pass upgrades Earth, Jupiter and Saturn using actual geometry and painted textures derived from Jade's approved Blender samples. Other planet and spacecraft models retain their established silhouettes with the shared new lighting renderer. See the shared orchard renderer documentation for the GPU layer, selectable Classic graphics and save-preserving fallback. Real iPad performance is unverified.
