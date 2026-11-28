# Language Quest

Explore a fictional Amsterdam neighborhood on foot. Choose any of seven Dutch tasks in Navigate City. Walk up to the storefront that answers the prompt. Some tasks give directions, some ask where to buy an item or find a service, and two require stops in order. Each step has its own optional English hint. Completed tasks are marked for the current visit.

## Run locally

With Node 22.12 or newer, run `npm ci`, then `npm run dev`. Use `npm run build` for a type-checked production build and `npm run preview` to serve it.

Use W/S or the up/down arrows to walk. Hold A/D or the left/right arrows to turn and release to stop at any heading. Drag to look around. Touch users can hold a movement button and drag the street with another finger.

The prompts, hints and ordered destinations live in `src/city/tasks.ts`. Building placement registers each shop entrance with the task system. An everyday clue accepts any matching storefront, while the left-turn route specifies the bookshop in the western side street.

## Scene and assets

React owns the journal, challenge state and controls. Opening the challenge loads a Three.js renderer. The camera stays at walking height. Movement follows horizontal yaw, and a radius around the player prevents entry into building footprints. The renderer wakes for input, resizes and texture loads, then rests when the scene settles.

The building builder in `src/city/buildings.ts` emits the facade, body, roof, awning and footprint together. The street layout in `world.ts` places buildings and shared street furniture. Instance batches group repeated geometry and materials. Shadows are calculated once for the static city.

The six entries in `src/city/facades.ts` currently generate their own shop elevations. To use an image, put it in `public/facades/` and set that entry’s `image` to its root-relative URL. A facade image fills the rectangular front from ground to eaves. The roof and collision footprint are independent. Match the builder’s width-to-eaves-height ratio to the final art to preserve its proportions.

## Cloud checks

Run `three-check` for the independent WebGL reference scene and TLS fixture. With the dev server running on port 5173, run:

```sh
three-check app 'http://127.0.0.1:5173/?check' ./tests/navigate.cjs
three-check app 'http://127.0.0.1:5173/?check' ./tests/tasks.cjs
```

The check uses live keyboard and pointer input, samples intermediate camera poses, tests arrival and collision at the bakery, and saves screenshots and browser diagnostics. The query parameter enables pose sampling for the scenario.

The journal cover is an [Amsterdam canal photograph from Unsplash](https://images.unsplash.com/photo-1534351590666-13e3e96b5017), used under the [Unsplash License](https://unsplash.com/license).
