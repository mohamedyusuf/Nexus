export function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function compact(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

export function levelLabel(level: number) {
  return ["None", "Awareness", "Working", "Proficient", "Advanced", "Expert"][Math.max(0, Math.min(5, Math.round(level)))] ?? "None";
}
