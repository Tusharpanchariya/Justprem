/** The address of the website for links in emails, without a slash at the end. */
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://justpremstore.shop").replace(/\/+$/, "");
