/** Some browsers still use the old name of a time zone. */
const OLD_NAMES: Record<string, string> = { "Asia/Calcutta": "Asia/Kolkata", "Asia/Katmandu": "Asia/Kathmandu" };
export const sameZone = (zone: string) => OLD_NAMES[zone] ?? zone;
/** "Europe/Berlin" is shown as "Berlin". */
export const zonePlace = (zone: string) => sameZone(zone).split("/").at(-1)!.replaceAll("_", " ");
