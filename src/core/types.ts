export type Row = Record<string, any>;
export type Area =
  | "overview"
  | "tickets"
  | "projects"
  | "tasks"
  | "calendar"
  | "tracker"
  | "attendance"
  | "updates"
  | "users"
  | "trash"
  | "settings";
export const VERSION = "1.1.1";
export const COMPANY = "Aux One Information Technology L.L.C.";
export const MENU: { key: Area; name: string; icon: string }[] = [
  { key: "overview", name: "Dashboard", icon: "grid-outline" },
  { key: "tickets", name: "Tickets", icon: "ticket-outline" },
  { key: "projects", name: "Projects", icon: "business-outline" },
  { key: "tasks", name: "Tasks", icon: "checkmark-done-outline" },
  { key: "calendar", name: "Calendar", icon: "calendar-outline" },
  { key: "tracker", name: "Tracker", icon: "time-outline" },
  { key: "attendance", name: "Site attendance", icon: "location-outline" },
  { key: "updates", name: "Work updates", icon: "chatbubbles-outline" },
  { key: "users", name: "Users & access", icon: "people-outline" },
  { key: "trash", name: "Trash", icon: "trash-outline" },
  { key: "settings", name: "Settings", icon: "settings-outline" },
];
export const list = (v: unknown): Row[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
export const num = (v: unknown): number =>
  Number.isFinite(Number(v)) ? Number(v) : 0;
export const str = (v: unknown, fallback = "—"): string =>
  v === null || v === undefined || v === "" ? fallback : String(v);
export const pretty = (v: unknown): string =>
  str(v)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
export const isCustomer = (u: Row | null): boolean =>
  u?.role === "customer" || u?.base_role === "customer";
export const isAdmin = (u: Row | null): boolean =>
  !!u && !isCustomer(u) && u.role === "admin";
export const isEmployee = (u: Row | null): boolean =>
  (u?.base_role ?? u?.role) === "employee";
export const can = (u: Row | null, a: string): boolean =>
  !!u &&
  (a === "settings" ||
    (isCustomer(u)
      ? ["tickets", "tracker"].includes(a) &&
        (u.areas ?? ["tickets", "tracker"]).includes(a)
      : (u.areas ?? []).includes(a)));
export const entityArea = (entity: string): Area | undefined =>
  (
    ({
      ticket: "tickets",
      project: "projects",
      task: "tasks",
      amc: "tracker",
      calendar: "calendar",
      attendance: "attendance",
    }) as Record<string, Area>
  )[entity];
export type Upload = { uri: string; name: string; mime: string; size: number };
export type ApiOptions = {
  params?: Row;
  body?: Row;
  fields?: Row;
  attachment?: Upload;
};
export interface Api {
  workspace?: Row;
  supportsDashboardSnapshot?: boolean;
  user: Row | null;
  csrf: string;
  base: URL;
  remember: boolean;
  photoHeaders: Record<string, string>;
  call(file: string, action: string, options?: ApiOptions): Promise<Row>;
  bytes(file: string, action: string, params?: Row): Promise<Uint8Array>;
  endpoint(file: string, action: string, params?: Row): string;
  restore(): Promise<void>;
  me(): Promise<Row | null>;
  login(email: string, password: string, remember: boolean): Promise<void>;
  logout(): Promise<void>;
  onUnauthorized?: () => void;
  setUnauthorizedHandler?: (fn: () => void) => void;
}
