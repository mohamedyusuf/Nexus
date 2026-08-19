import { employeeFromParsed, KNOWN_CVS } from "./known-cvs";
import { listEmployees, markSeeded, readStore, writeStore } from "./store";
import { buildStrategy } from "./strategy";
import { generateWorkforce } from "./workforce";

export function seedPlatform(demoCount = 400) {
  const store = readStore();
  const known = KNOWN_CVS.map((cv) => employeeFromParsed(cv, "known-cv"));
  const existingKnown = new Set(
    store.employees.filter((e) => e.source === "known-cv").map((e) => e.name),
  );
  const toAdd = known.filter((e) => !existingKnown.has(e.name));
  const hasDemo = store.employees.some((e) => e.source === "demo");
  const demo = hasDemo ? [] : generateWorkforce(demoCount);
  store.employees = [...toAdd, ...demo, ...store.employees];
  store.seeded = true;
  writeStore(store);
  buildStrategy(store.employees);
  return { addedKnown: toAdd.length, addedDemo: demo.length, total: store.employees.length };
}

export function expandWorkforce(target = 3000) {
  const store = readStore();
  const currentDemo = store.employees.filter((e) => e.source === "demo").length;
  const needed = Math.max(0, target - currentDemo);
  if (needed > 0) {
    store.employees = [...store.employees, ...generateWorkforce(needed, 99 + target)];
    writeStore(store);
  }
  markSeeded();
  buildStrategy(listEmployees());
  return { added: needed, total: listEmployees().length };
}
