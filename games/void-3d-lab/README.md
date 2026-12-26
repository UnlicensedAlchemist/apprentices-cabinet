# Insatiable Void — 3D Gravity Lab

This **unlisted, disposable test page** adapts the gravity prototype Jade approved after the in-chat playtests. It is not a replacement for the Cabinet's live game. The Cabinet bookshelf, its 2D game, artwork, and saved progress are untouched.

## Playtest

Open `index.html` directly in a browser. The playground fills the available viewport and has no external libraries, artwork downloads, ads, timers, or enemies.

- Drag anywhere on the field to steer; lift your finger to stop.
- Tap a destination for automatic travel. A new touch interrupts the previous destination.
- Keyboard: arrow keys or WASD.
- Refill restores the same arrangement of 536 objects. Progress in this experimental board is not persisted.
- The small FPS counter measures rendered frames per second (not physics ticks), so Jade and Rory can report whether motion is smooth when sweeping through dense piles. A mobile browser's own toolbar may remain visible.

## What is being tested

Movement speed and camera zoom, dense collectible arrangements, ordered stacks, collision impulses, tipping and gravity-driven falling, progress ring and eight growth stages. The low-poly vertices are projected in a lightweight software 3D renderer; contact and collision handling are simplified rather than a full rigid-body GPU physics engine. The art is deliberately provisional.

The version in this directory preserves the approved gravity prototype's geometry and motion rules. Standalone changes are limited to full-viewport layout, safe-area-aware controls, robust touch capture, pausing in the background, a 60 Hz fixed physics step with a bounded catch-up window, and the FPS readout.

## Automated checks

`node --test games/void-3d-lab/tests/play.test.cjs`

Checks include drag and tap interaction, reset, finite projected geometry at mobile/tablet viewport dimensions, equivalent simulated motion at different frame rates, visibility pause/resume, continuous gravity on capture, and a full board clear. The tests use a simulated DOM/canvas; they are not a claim of real iPad rendering or measured device FPS.

## Open questions

- Is the app responsive and smooth on Rory's iPad, in portrait and landscape?
- Do the dropping, collision, and stacking effects remain satisfying at full-screen scale?
- Is camera zoom comfortable and does the screen show enough nearby objects?
- If frame rate is inadequate, should we optimize CPU geometry/physics or move rendering to WebGL before producing final art?
