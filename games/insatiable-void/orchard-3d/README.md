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

## Sculpted graphics (first approved-model increment)

Jade approved the six actual Blender model previews. This increment uses the exact source geometry/materials derived from the packed `void-sculpted-models.blend` in the Game Design Library (source ID `libfile_1710b4aa0c9c81919201e32a61f875ed`), optimized for a shared WebGL2 object layer. Apples, strawberries, pumpkins, Earth, Jupiter and Saturn have the new authored assets. Other collectibles retain their existing models, with selective smooth lighting for round forms. Those objects are candidates for the next asset passes. All art is original. Seed geometry is simplified at tiny game size and the two approved painted textures are resized to 256×128 for runtime use. No approved shape is substituted; the geometry is normalized to each existing collision envelope.

The GPU layer uses the same orthographic projection, shared camera, measured physical radius/height, angular motion, and 60 Hz simulation. GPU depth testing and a fragment-level aperture mask preserve the visible portions of objects above the board and the portions falling through the hole. Meshes are uploaded once, one instanced draw per visible model type, with a cached soft contact-shadow stamp. The six sculpted assets are loaded only in their respective worlds. No external dependencies. Settings offer a graphics toggle using `insatiableVoidGraphicsV1`; the original functioning Canvas renderer is the fallback for unsupported/lost WebGL2 context or failed assets and remains manually selectable (no saved progress changes).

Tests: six source-derived model bounds and indices, material/texture modes, GPU instance layout/batching, context loss, unsupported fallback, shared-runner physics equivalence and quality toggle. Native Mesa GLES 3.2 separately compiled and rendered the actual production shaders and six meshes and verified below-floor aperture masking. This is not an iPad/browser performance measurement. Actual device visual and speed review remains the next gate.

Re-export from the packed Blender master, with Blender and ImageMagick installed:
```sh
blender -b path/to/void-sculpted-models.blend --python games/insatiable-void/orchard-3d/sculpted-tools/export.py -- games/insatiable-void/orchard-3d/sculpted
```
Optional native shader smoke check (Linux Mesa EGL/GLES and Python Pillow):
```sh
python games/insatiable-void/orchard-3d/sculpted-tools/native-smoke.py /tmp/void-sculpted-preview.png
```
