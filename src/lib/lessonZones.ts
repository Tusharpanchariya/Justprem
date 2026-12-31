/** Some browsers still use the old name of a time zone. */
const OLD_NAMES: Record<string, string> = {
  "Africa/Asmera": "Africa/Asmara", "America/Buenos_Aires": "America/Argentina/Buenos_Aires", "America/Catamarca": "America/Argentina/Catamarca",
  "America/Coral_Harbour": "America/Atikokan", "America/Cordoba": "America/Argentina/Cordoba", "America/Godthab": "America/Nuuk",
  "America/Indianapolis": "America/Indiana/Indianapolis", "America/Jujuy": "America/Argentina/Jujuy", "America/Louisville": "America/Kentucky/Louisville",
  "America/Mendoza": "America/Argentina/Mendoza", "Asia/Calcutta": "Asia/Kolkata", "Asia/Katmandu": "Asia/Kathmandu", "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh", "Atlantic/Faeroe": "Atlantic/Faroe", "Europe/Kiev": "Europe/Kyiv", "Pacific/Enderbury": "Pacific/Kanton",
  "Pacific/Ponape": "Pacific/Pohnpei", "Pacific/Truk": "Pacific/Chuuk",
};
export const sameZone = (zone: string) => OLD_NAMES[zone] ?? zone;
/** "Europe/Berlin" is shown as "Berlin". */
export const zonePlace = (zone: string) => sameZone(zone).split("/").at(-1)!.replaceAll("_", " ");

export const isZone = (zone: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat("en-GB", { timeZone: zone }));
  } catch {
    return false;
  }
};

/** The name of a zone that this browser can calculate with: the new one, or else the old one. Empty when it knows neither. */
export const usableZone = (zone: string) => [sameZone(zone), zone, Object.keys(OLD_NAMES).find((old) => OLD_NAMES[old] === zone) ?? ""].find((id) => id && isZone(id)) ?? "";
