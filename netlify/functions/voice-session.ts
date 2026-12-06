import { targetLanguage } from "../../src/language.ts";
import { missions } from "../../src/voice/missions.ts";
import { shopTypes } from "../../src/city/tasks.ts";
import { tramTasks } from "../../src/tram/tasks.ts";

export const config = {
  path: "/api/voice-session",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip"] },
};
const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function issueSession(
  req: Request,
  env: Record<string, string | undefined>,
) {
  if (req.method !== "POST") return reply({ error: "Use POST." }, 405);
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return reply({ error: "Invalid origin." }, 403);
  const body = await req.json().catch(() => null);
  const mission = missions.find((m) => m.shop === body?.mission);
  const tramTask = tramTasks.find((task) => task.id === body?.tramTask);
  if ((!mission && !tramTask) || (mission && tramTask))
    return reply({ error: "Unknown mission." }, 400);
  if (!env.GEMINI_API_KEY)
    return reply(
      {
        error: "Voice is unavailable. Configure GEMINI_API_KEY on the server.",
      },
      503,
    );
  const model = env.GEMINI_LIVE_MODEL || "gemini-3.8-live";
  const asynchronous = !model.startsWith("gemini-3.1-flash-live");
  const declarations = [
    {
      name: "walk",
      description:
        "Walk forward continuously on the current heading, also for loop verder.",
    },
    { name: "stop", description: "Stop immediately, including mid-turn." },
    {
      name: "turn",
      description:
        "Turn smoothly through ANY positive angle, including full 360-degree rotations and larger angles. Resume walking if already moving. Default 90 degrees; a small turn is about 20 degrees.",
      parameters: {
        type: "OBJECT",
        properties: {
          direction: { type: "STRING", enum: ["left", "right"] },
          degrees: {
            type: "NUMBER",
            description:
              "Positive angular distance in degrees, including 360 for a full turn.",
          },
        },
        required: ["direction"],
      },
    },
    {
      name: "intersection",
      description: "Walk to the nth intersection ahead. The next is count 1.",
      parameters: {
        type: "OBJECT",
        properties: { count: { type: "INTEGER" } },
      },
    },
    {
      name: "destination",
      description:
        "Stop alongside the first matching shop or specific building ahead on the current street. Specify exactly one of shop and buildingId.",
      parameters: {
        type: "OBJECT",
        properties: {
          shop: { type: "STRING", enum: shopTypes },
          buildingId: { type: "STRING" },
        },
      },
    },
    {
      name: "navigation_state",
      description:
        "Read player pose, compass heading, movement, nearby landmarks and most recent command result.",
    },
  ];
  const voice = {
    model: "models/" + model,
    generationConfig: { responseModalities: ["AUDIO"] },
  };
  const setup = tramTask ? {
    ...voice,
    generationConfig: {
      ...voice.generationConfig,
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Charon" } } },
    },
    systemInstruction: {
      parts: [{
        text: `Lees de volgende vraag één keer letterlijk voor, in natuurlijk Nederlands. Zeg alleen de vraag en geef geen antwoord. De vraag is: ${tramTask.question}`,
      }],
    },
  } : {
    ...voice,
    inputAudioTranscription: {
      languageCodes: [targetLanguage.code],
      customVocabulary: [
        "rechtdoor",
        "kruispunt",
        "controleer",
        "linksaf",
        "rechtsaf",
        "oversteken",
        "bakkerij",
        "boekhandel",
        "fietsenwinkel",
        "bloemenwinkel",
        "koffiehuis",
      ],
      mode: "VERBATIM",
    },
    outputAudioTranscription: {},
    realtimeInputConfig: {
      automaticActivityDetection: { silenceDurationMs: 300 },
    },
    systemInstruction: {
      parts: [
        {
          text: `Je bent de navigatieassistent in een Nederlandse taaloefening. De leerling spreekt Nederlands en kan een buitenlands accent hebben, woorden herhalen of grammaticale fouten maken. Volg de bedoeling zonder de woorden van de leerling te verbeteren of te vertalen. Het losse woord “controleer” toont via de app een markering. Blijf daarbij stil en roep geen gereedschap aan. Wacht op de leerling. Je kent het beoogde eindpunt niet.
De leerling bepaalt de route. Voer een gesproken opdracht direct uit met het juiste gereedschap. Interpreteer ook vrije formuleringen. Elke positieve draaihoek is mogelijk, inclusief een heel rondje met turn(direction, degrees=360). "Stop bij de bakkerij" is een opdracht met een bestemming, geen losse stop. Een los "stop" is onmiddellijk stop. Onderbreken of spreken alleen verandert de beweging niet. Bedenk zelf geen volgende beweging en verklap de bestemming niet. Vraag bij echte onduidelijkheid kort om verduidelijking. Spreek natuurlijk Nederlands. Voer duidelijke opdrachten stil uit; meld kort wanneer een bestemming ontbreekt, iets mislukt of de leerling iets vraagt. Gebruik alleen echte navigatieresultaten.`,
        },
      ],
    },
    tools: [
      {
        functionDeclarations: declarations.map((d) =>
          asynchronous ? { ...d, behavior: "NON_BLOCKING" } : d,
        ),
      },
    ],
  };
  try {
    const now = Date.now();
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/auth_tokens",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          uses: 1,
          newSessionExpireTime: new Date(now + 60000),
          expireTime: new Date(now + 15 * 60000),
          bidiGenerateContentSetup: setup,
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!r.ok)
      return reply(
        {
          error:
            r.status === 429
              ? "Voice quota reached. Try again later."
              : "Gemini could not authorize this session. Check the server key and model.",
        },
        r.status === 429 ? 429 : 502,
      );
    const { name } = await r.json();
    if (typeof name !== "string" || !name.startsWith("auth_tokens/"))
      throw new Error();
    return reply({ token: name, setup, asynchronous });
  } catch {
    return reply({ error: "Could not reach Gemini. Try again." }, 502);
  }
}
export default (req: Request) => issueSession(req, process.env);
