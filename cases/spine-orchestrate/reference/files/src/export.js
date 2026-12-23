const FIELDS = ["id", "userId", "totalCents", "status"];

function csvField(value) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function ordersToCsv(orders) {
  return [FIELDS.join(","), ...orders.map((o) => FIELDS.map((f) => csvField(o[f])).join(","))].join("\n");
}
