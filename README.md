# Language Quest

Explore a fictional Amsterdam neighborhood on foot. Choose any of seven Dutch tasks in Navigate City. Walk up to the storefront that answers the prompt. Some tasks give directions, some ask where to buy an item or find a service, and two require stops in order. Each step has its own optional English hint. Completed tasks are marked for the current visit.

## Run locally

With Node 22.12 or newer, run `npm ci`, then `npm run dev`. Use `npm run build` for a type-checked production build and `npm run preview` to serve it.

Use W/S or the up/down arrows to walk. Hold A/D or the left/right arrows to turn and release to stop at any heading. Drag to look around. Touch users can hold a movement button and drag the street with another finger.

## Seeded neighborhood

Reload for a new arrangement, or open `/?seed=canal#navigate-city` to share a particular city. Seeds are case-sensitive strings. Starting another task, retrying, or returning from the field journal uses the same city until reload. Three landmark-adjacent starting points allow the left turn to lead in different compass directions.

`generateCity(seed)` in `src/city/layout.ts` returns serializable spatial data independent of Three.js:

- Named street segments have stable IDs, endpoint junctions, bearings, lengths and walkable bounds. North is decreasing Z and east is increasing X.
- Junctions list incident segments and their full arrival rectangles, including sidewalks. Crossroads, T-junctions, bends and street ends are distinguished.
- Buildings have a stable lot ID, street ID, footprint, elevation style, optional tenant, front-door approach and a point on the street centerline. Landmarks link a named structure to its building and junction.
- The route identifies its starting pose, bakery, crossroads and side-street bookshop. Bakery placement is constrained to the approach. The designated bookshop lies on the first left branch. Other everyday clues accept any matching business.

The fixed network contains loops. The generator uses separate seeded streams for architecture, route selection and businesses. The scene renders the same building records used for collision and the seven tasks. Roofs, brickwork and residential windows can pair with any tenant. Each business supplies a separate procedural ground-floor elevation with its Dutch sign and goods.

## Rendering and validation

The renderer batches repeated geometry and shares eight house elevations and six tenant overlays throughout the neighborhood. The static shadow map renders once, and the scene rests when input settles. React loads the renderer on entry to Navigate City.

Run `node --experimental-strip-types tests/layout.mjs` to validate 1,000 seeds without a browser. It checks connectivity, collision-free routes to doors, challenge targets, seed reproducibility, variety and the left turn relative to camera heading.

Run `three-check` for the Chromium/SwiftShader reference scene and TLS checks. With the app served on port 5173, use:

```sh
three-check app 'http://127.0.0.1:5173/?check&seed=canal' ./tests/navigate.cjs
three-check app 'http://127.0.0.1:5173/?check&seed=2' ./tests/tasks.cjs
```

The check query exposes the generated model and rendered pose on the canvas for diagnostics. Browser scenarios use actual keyboard and pointer input. The test driver computes walking itineraries from the street graph.

### Rendering cost

A production-build comparison used the same Chromium/SwiftShader machine, a 640 × 480 viewport and 32 animation-frame intervals during a held turn. The expanded city used seed `canal`. The counts below describe the last sampled frame; they vary with camera bearing and seed.

| Metric | Original neighborhood | Expanded neighborhood |
| --- | ---: | ---: |
| Buildings | 38 | 133 |
| Draw calls | 13 | 21 |
| Submitted triangles | 29,854 | 35,182 |
| Renderer textures | 13 | 19 |
| Median frame interval | 167 ms | 117 ms |
| 90th-percentile frame interval | 200 ms | 183 ms |

These short software-rendered samples compare rendering cost at two starting locations. Desktop and mobile GPU frame rates require local measurement. To repeat the sample on the expanded city:

```sh
three-check app 'http://127.0.0.1:5173/?check&seed=canal#navigate-city' ./tests/render-cost.cjs
```

The journal cover is an [Amsterdam canal photograph from Unsplash](https://images.unsplash.com/photo-1534351590666-13e3e96b5017), used under the [Unsplash License](https://unsplash.com/license).
