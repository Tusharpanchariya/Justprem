const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" };

/** Makes text from a person safe inside an HTML email. */
export const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (character) => ENTITIES[character]);
