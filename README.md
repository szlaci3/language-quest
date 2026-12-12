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

The fixed network contains loops. The generator uses separate seeded streams for architecture, route selection and businesses. The scene renders the same building records used for collision and the seven tasks.

Each house and shop image has a fixed frontage and scale wherever it appears. All residential fronts use a 4.90 m frontage and match the Koffiehuis door opening. The opening is measured between the inner jambs and from the sill to the top of the door leaf. Any residential façade can wrap a corner using the same artwork on both walls, oriented so both doors are away from the join. Street blocks pack both sides to their measured widths, with at most one end gap under a metre per block. A red-door house can extend its blank wall at either end of a row to close the gap, while its 4.90 m core and door keep the same scale. The standard extension starts at 20% of the blank wall, and tighter gaps can use a smaller crop. Where a junction has no side street, its houses and the neighboring frontages form one continuous row. Shopfront cornices align at 4.85 m above the street, and the pictured door determines the approach point. For a corner with two image-based walls, open `/?seed=terrace-12#navigate-city` and back up into the nearby intersection.

## Rendering and validation

The renderer batches repeated geometry and shares the same house, corner and shop textures throughout the neighborhood. The static shadow map renders once, and the scene rests when input settles. React loads the renderer on entry to Navigate City.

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

## Programmatic navigation

Open `/?navdev&seed=1#navigate-city` for the developer panel. Choose an example or edit its JSON, then use **Execute**. **Stop now** interrupts movement or rotation immediately. The panel also exposes `window.cityNavigation` in that session. Application code can use the same typed API through `enterStreet(...).navigation`.

| Command | Behavior |
| --- | --- |
| `{"type":"walk"}` | Walk continuously along the exact horizontal camera heading until interrupted or blocked. |
| `{"type":"stop"}` | Halt at the current position and angle. |
| `{"type":"turn","direction":"left"}` | Turn smoothly by 90°. Specify `degrees` as a positive angle and use `"right"` for a clockwise turn. |
| `{"type":"intersection","count":2}` | Align smoothly with the forward street and enter the second crossroads or T-junction. The default count is one. |
| `{"type":"destination","shop":"bakery"}` | Align with the street and stop abreast of the first matching entrance ahead on either side. A specific `buildingId` can replace `shop`. |

`execute(command)` returns an ID and a `done` promise immediately. Each accepted command settles exactly once, including when superseded. Results contain the terminal pose, status, reason, entered junction IDs and the selected destination ID when applicable. Invalid input throws before taking control. Dispatching another command does not require awaiting the previous one.

```ts
const walk = navigation.execute({ type: "walk" });
const turn = navigation.execute({ type: "turn", direction: "right", degrees: 25 });
const turnResult = await turn.done;
const state = navigation.getState();
navigation.execute({ type: "stop" });
```

A turn issued while walking resumes continuous forward movement on the new heading under a fresh walk ID. It replaces the previous route objective. A turn issued from rest ends at rest. A stop during a turn cancels the pending resumption. Manual movement, drag-look, a task restart, loss of focus, or leaving the scene also interrupt active commands.

Route commands use the connected straight street segments in the seeded layout. Between junctions they use the current street. Within a junction they select the cardinal exit closest to the heading. Intersection counting skips the starting junction and counts each subsequent crossroads or T once, at its entrance with enough clearance for a turn. An insufficient count finishes at the end of the straight street with `street-ended` and the list reached. A missing destination returns `no-destination-ahead` immediately. Stopping alongside a shop leaves the original challenge’s doorway arrival rule intact.

`getState()` provides the pose (world units and yaw in radians), compass heading in degrees clockwise from north, current activity, active command and progress, last terminal result, and landmarks within 30 world units with their coordinates and distances.

Run the deterministic executor checks and browser scenario with:

```sh
node --experimental-strip-types tests/navigation.mjs
three-check app 'http://127.0.0.1:5173/?check&navdev&seed=1' ./tests/commands.cjs
three-check app 'http://127.0.0.1:5173/?check&navdev&seed=canal' ./tests/commands.cjs
```

## Voice Navigation

Choose **Start voice navigation**, read the Dutch clue and select **Start microphone**. Speak while the player walks or turns. For example, “Loop verder” continues forward, “Ga naar het tweede kruispunt” counts junctions ahead, and “Stop!” interrupts the current command. To finish a clue, come to rest alongside the correct shop. Reaching the shop wall while walking stops the player and completes the clue automatically. Both challenges stop movement on contact with a wall, including angled approaches. The next clue reuses the same city. Keyboard, drag-look and touch movement are available in Navigate City.

### Netlify and local development

Set `GEMINI_API_KEY` in the Netlify site's environment with **Functions** scope before deploying. Optionally set `GEMINI_LIVE_MODEL` to a supported Gemini Live model ID. Keep both variables server-side. The checked-in Netlify configuration builds with `npm run build`, publishes `dist` and serves the token function at `/api/voice-session`. For local development, use the same variables in the shell or an ignored `.env.local` and run `npm run dev`. Microphone capture requires HTTPS or localhost.

The default is `gemini-3.8-live`. Google's model listing, Live tool documentation and pricing checked on November 29, 2026 showed native audio, asynchronous function calls and free-tier availability for this model, subject to project quota. The broker also supports the synchronous tool protocol of `gemini-3.1-flash-live-preview`. [Live tools](https://ai.google.dev/gemini-api/docs/live-tools) · [Pricing](https://ai.google.dev/gemini-api/docs/pricing)

The function issues a single-use Gemini token constrained to the model, instructions and tool declarations, with a one-minute connection window and 15-minute expiry. The browser streams audio directly to Gemini. Each tool call receives an immediate acknowledgement and navigation snapshot. Final results arrive separately so a second instruction can interrupt the first. Speaking over Gemini cancels queued playback. Ending the session, losing the connection or hiding the page stops the player and releases the microphone. After a disconnect, **Start microphone** opens a fresh session at the current position. [Gemini ephemeral tokens](https://ai.google.dev/gemini-api/docs/ephemeral-tokens)

Input captions use the challenge’s target language (`nl`), Dutch street and shop vocabulary, and Gemini’s `VERBATIM` transcription mode. The browser displays the service’s words, including grammatical mistakes. Interim hypotheses can change while the learner speaks. The model interprets navigation independently. Language and vocabulary are recognition hints, so captions can still contain a misheard word, punctuation or normalized numbers. This integration uses the v1beta REST token endpoint and Live WebSocket directly, with no Gemini SDK dependency. [Live API reference](https://ai.google.dev/api/live)

### Voice checks

```sh
node --experimental-strip-types tests/voice-token.mjs
three-check app 'http://127.0.0.1:5173/?check&seed=canal' ./tests/voice-session.cjs
three-check app 'http://127.0.0.1:5173/?check&seed=1' ./tests/voice-live.cjs
```

The token and disconnect checks run without a Google key. The last command uses project quota and requires a working key and network. It plays short synthesized Dutch clips generated with Gemini TTS into a browser media stream and exercises the production audio worklet, Gemini connection and rendered city. Its report measures the interval from clip end to tool arrival and the time to dispatch the command to the movement engine. Recognition and latency vary between runs. For deployment acceptance, test permission prompts, a spoken interruption during movement, and speaker echo on the target phone or computer using the Netlify HTTPS URL.

A live Chromium/SwiftShader run on seed `1` measured 797 ms from the end of “Stop!” to receipt of the tool call while walking, and 811 ms while turning. Both stop calls reached the local executor within 0.5 ms of receipt. The same run verified a Dutch audio reply and completed the bakery clue. These are individual observations with synthetic input, not latency percentiles.

## Tram Stop recordings

Open the landing page with `?tramTask=rijksmuseum`, then click **Start challenge** on the Tram Stop card to hear the Rijksmuseum recording first. With no parameter, all seven quests shuffle as usual.

The recordings use Gemini TTS with `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName = "Leda"`. To audition a different voice, use the same question from `src/tram/tasks.ts` in [Google AI Studio’s speech tool](https://aistudio.google.com/generate-speech). Ask for a verbatim reading in Netherlands Dutch at a natural, clear pace for learners. Export the take and encode it as an MP3. The current naming convention is `public/tram/audio/<task-id>-leda.mp3`. Check the recording again if the question text changes.

Tram Stop plays the recordings directly and starts loading the next prompt after the current one begins. Playback works without a Gemini session.

```sh
three-check app 'http://127.0.0.1:5173/' ./tests/tram-recorded-audio.cjs
```

## Tram Driver full-ride experiment

Open `/#tram-driver` for the full The Hague cab ride. The YouTube embed requests autoplay with sound. Use the player's Play button if the browser blocks it. The board follows the YouTube playback clock, including after seeking. At a supplied timestamp it shows the arrival for ten seconds, then switches to the next stop until its timestamp. The terminus stays on the board through the end of the video.

Use **Start microfoon** to announce a stop while the video keeps running. The app checks the final transcript automatically when the microphone session ends, using the stop and approach or arrival cue shown when recording started. The exercise uses line 17 as a provisional route cue and preserves the three provisional door sides from the pilot. At other stops the door side is unknown and omitted from grading. Supported browsers provide Dutch speech recognition and may send audio to their recognition provider. The typed fallback is available if recognition is unavailable or permission is denied.

```sh
three-check app 'http://127.0.0.1:5173/' ./tests/tram-driver.cjs
```

The automated scenario substitutes the YouTube playback clock and browser speech recognition events. Check actual YouTube playback with sound and microphone recognition on the deployed HTTPS page.
