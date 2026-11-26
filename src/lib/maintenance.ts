/**
 * Maintenance mode for the app and agent pages. On, every page shows a maintenance notice and
 * /api/* answers 503, so nothing reaches the backend. Turn it off by setting ORVYN_MAINTENANCE=off
 * (or flipping the default below and redeploying).
 */
const DEFAULT_ON = true;
const setting = (process.env.ORVYN_MAINTENANCE ?? "").trim().toLowerCase();
export const MAINTENANCE = setting === "on" ? true : setting === "off" ? false : DEFAULT_ON;
export const MAINTENANCE_HEADER = "x-orvyn-maintenance";

/** Set by proxy.ts on pages that show without the app's navigation (Sign in with Orvyn). */
export const BARE_HEADER = "x-orvyn-bare";
