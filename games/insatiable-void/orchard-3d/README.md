# Enchanted Orchard — 3D

First styled production variation of The Insatiable Void, based on the user-playtested 3D Gravity Lab. Access from the world picker via the extra Enchanted Orchard 3D button. The original six 2D worlds and physics sandbox remain accessible and unchanged in behavior.

## Confirmed design and implementation

- No ads, timers, enemies, external runtime dependencies, or living animals to swallow.
- The 536 original lab slots, size/weight curve, smooth camera and gravity physics are retained. Fruit and harvest objects replace the lab's placeholder shapes: strawberries, blueberries, sliced apples, plums, pears, apples, pumpkins, stacked crates and baskets. Rounded faceted geometry, muted matte colors, sage ground and subtle contact shadows. The final collectible is a giant pumpkin.
- Drag anywhere in standard mode. The hand button selects Rory's tap-to-collect option, using the same saved preference as the 2D game. Tap a fitting visible model to travel to it; oversized objects prompt the player to grow. Keyboard arrows/WASD also work. The gold ring fills toward the next size.
- Home returns to the world picker. Settings pause physics; restarting needs confirmation. After clearing, the arrow refills the deterministic board for another round.
- Autosave uses the independent versioned key `insatiableVoid3DV1:orchard`. Eaten IDs, object positions, hole position, orientation, and round are saved. Falling objects that have not yet been collected are restored safely above ground. Invalid or future-format saves are retained without overwriting; storage failures show a message. The Cabinet's existing explicitly confirmed Void reset includes the 3D key.
- CPU projection and simplified contact physics, not a rigid-body engine. Static mesh transformation, depth sorting, and shading are cached per object; falling mesh pieces are clipped against the ground as in the lab. No external art or music is used; the approved Cabinet controls are reused.

## Testing and status

```sh
node --test games/insatiable-void/orchard-3d/tests/play.test.cjs games/insatiable-void/tests/*.js games/void-3d-lab/tests/*.cjs
```

41 automated tests passed, including full-board clearance, contact and fall continuity, saved state isolation/restoration, touch and mode switching, background pause, settings, simulated portrait/landscape projection, model bounds, refresh-rate independence, and regression tests for six 2D worlds and the lab. Projected canvas geometry was inspected as rasterized drawing traces at 390×820 and 1024×768; those are not real browser screenshots or device measurements.

Outstanding: Jade/Rory's actual iPad run of the styled board, visual approval, and feedback on fruit recognizability, camera, touch behavior and FPS. This first 3D board repeats the same layout and is silent, matching the lab baseline; variable layouts and sound effects are separate future considerations. It is locally self-contained but browser offline caching is not guaranteed by this change.

## Shared engine

Cosmic Playground 3D loads this same `play.js` and CSS with its own `VoidWorld3D` theme (palette, mesh catalog, population, optional per-type height and ground colors). No changes to orchard layout, assets, save key, growth or physics tuning.
