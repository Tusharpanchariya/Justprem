/** The six colours of the student area. Their values for buttons and lines are in globals.css under data-jp-colour. */
export const THEME_COLOURS = [
  { id: "sage", label: "Sage", swatch: "#2d5f62" },
  { id: "himalaya", label: "Himalaya", swatch: "#1F4564" },
  { id: "marigold", label: "Marigold", swatch: "#E08A2B" },
  { id: "bhakti", label: "Bhakti", swatch: "#6B2A36" },
  { id: "harmonium", label: "Harmonium", swatch: "#6D2C6E" },
  { id: "brass", label: "Brass", swatch: "#B08D4F" },
] as const;

export type ThemeColour = (typeof THEME_COLOURS)[number]["id"];
export const THEME_COLOUR_IDS = THEME_COLOURS.map((colour) => colour.id) as [ThemeColour, ...ThemeColour[]];
export const isThemeColour = (value: unknown): value is ThemeColour => THEME_COLOUR_IDS.includes(value as ThemeColour);
