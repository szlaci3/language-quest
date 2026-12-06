import assert from "node:assert/strict";
import { matchesTramAnswer, shuffledTramTasks, tramTasks } from "../src/tram/tasks.ts";

const correctAnswers = {
  museumplein: "Neem tram 7, rijd vijf haltes tot Station Zuid en stap over op tram 5. Na twee haltes stap je uit bij Museumplein.",
  houtmankade: "Neem lijn zeven, rijd één halte en stap uit bij Houtmankade.",
  marnixplein: "Neem tram 7 en stap na 3 haltes uit bij Marnixplein.",
  oosterpark: "Neem tram 7 naar Leidseplein, vier haltes. Stap over op tram 3 en rijd drie haltes naar Oosterpark.",
  concertgebouw: "Rijd met tram 7 vijf haltes tot Amsterdam Zuid. Neem daar lijn 5 en rijd 3 haltes tot Concertgebouw.",
  rijksmuseum: "Rijd 5 haltes met tram 7 naar Station Zuid. Neem tram 5, rijd 2 haltes naar Museumplein en neem tram 12. Stap 1 halte verder uit bij Rijksmuseum.",
  "centraal-station": "Tram 7: 5 haltes naar Station Zuid. Tram 5: 2 haltes naar Museumplein. Tram 12: 2 haltes naar Centraal Station.",
};

const ids = tramTasks.map((task) => task.id).sort();
assert.deepEqual(ids, Object.keys(correctAnswers).sort());
assert.deepEqual(tramTasks.map((task) => task.legs.length - 1).sort(), [0, 0, 1, 1, 1, 2, 2]);
for (const task of tramTasks) {
  assert(matchesTramAnswer(task, correctAnswers[task.id]), task.id);
  assert(!matchesTramAnswer(task, correctAnswers[task.id].replace(/\bhaltes?\b/i, "minuten")), task.id);
}
assert(!matchesTramAnswer(tramTasks[0],
  "Tram 7 twee haltes naar Station Zuid, tram 5 vijf haltes naar Museumplein."));
assert(!matchesTramAnswer(tramTasks[0],
  "Tram 5 vijf haltes naar Station Zuid, tram 7 twee haltes naar Museumplein."));

const orders = new Set();
let previousLast;
for (let i = 0; i < 50; i++) {
  const order = shuffledTramTasks(previousLast).map((task) => task.id);
  assert.deepEqual([...order].sort(), ids);
  assert.notEqual(order[0], previousLast);
  orders.add(order.join(","));
  previousLast = order.at(-1);
}
assert(orders.size > 1);
console.log("Seven tram routes, answer checks and round shuffling passed");
