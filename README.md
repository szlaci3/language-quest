# Language Quest

Explore a fictional Amsterdam neighborhood on foot. The first challenge asks an English speaker to find a bakery using a Dutch direction and local shop signs.

## Run locally

With Node 22.12 or newer, run `npm ci`, then `npm run dev`. Use `npm run build` for a type-checked production build and `npm run preview` to serve it.

Use W/S or the up/down arrows to walk. Hold A/D or the left/right arrows to turn and release to stop at any heading. Drag to look around. Touch users can hold a movement button and drag the street with another finger.

## Scene and assets

React owns the journal, challenge state and controls. Opening the challenge loads a Three.js renderer. The camera stays at walking height. Movement follows horizontal yaw, and a radius around the player prevents entry into building footprints. The renderer wakes for input, resizes and texture loads, then rests when the scene settles.

The building builder in `src/city/buildings.ts` emits the facade, body, roof, awning and footprint together. The street layout in `world.ts` places buildings and shared street furniture. Instance batches group repeated geometry and materials. Shadows are calculated once for the static city.

The six entries in `src/city/facades.ts` currently generate their own shop elevations. To use an image, put it in `public/facades/` and set that entry’s `image` to its root-relative URL. A facade image fills the rectangular front from ground to eaves. The roof and collision footprint are independent. Match the builder’s width-to-eaves-height ratio to the final art to preserve its proportions.

## Cloud checks

Run `three-check` for the independent WebGL reference scene and TLS fixture. With the dev server running on port 5173, run:

```sh
three-check app 'http://127.0.0.1:5173/?check' ./tests/navigate.cjs
```

The check uses live keyboard and pointer input, samples intermediate camera poses, tests arrival and collision at the bakery, and saves screenshots and browser diagnostics. The query parameter enables pose sampling for the scenario.

The journal cover is an [Amsterdam canal photograph from Unsplash](https://images.unsplash.com/photo-1534351590666-13e3e96b5017), used under the [Unsplash License](https://unsplash.com/license).
