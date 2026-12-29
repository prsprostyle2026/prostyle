// Shared by the staff page (browser) and the server.
export const MIN_DESIGNS_TO_SHOW = 5; // the home page section stays hidden below this
export const DESIGNS_ON_HOME = 8;
export const DESIGN_TITLE_MAX = 80;
export const REVIEW_NOTE_MAX = 200;
export const MAX_WAITING = 50; // photos one designer can have waiting for approval

// Only approved designs are ever public. Photos staff add are approved straight away.
export type DesignStatus = "pending" | "approved" | "rejected";
