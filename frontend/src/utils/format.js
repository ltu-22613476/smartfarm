// Display-only helper. The sensor timestamp is stored in the JSON file and
// compared in getLatestReading as the raw YYYY-MM-DDTHH:mm:ss string
// (section 7). This just swaps the literal "T" for a space so it reads more
// naturally on screen - it never changes the stored value or the sort order.
export function formatTimestamp(timestamp) {
  if (typeof timestamp !== "string") return "N/A";
  return timestamp.replace("T", " ");
}
