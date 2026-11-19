import type { Row } from "./types";
import type { FetchLike } from "./api";
import { isWordPressPortal } from "./portal-url";

export type Workspace = Row & {
  workspace_id: string;
  portal_url: string;
  company_name: string;
  portal_name: string;
  primary_color: string;
  timezone: string;
  currency: string;
};
const ownerPortal = "https://auxone.ae/portal/";
const idPattern = /^[0-9a-f]{64}$/;
type Address = { url: string; expected: string; prefix?: string };

export function samePortal(left: string, right: string) {
  try {
    const a = new URL(left),
      b = new URL(right);
    return (
      !a.username &&
      !a.password &&
      !a.hash &&
      a.origin === b.origin &&
      a.pathname === b.pathname &&
      a.searchParams.size === b.searchParams.size &&
      [...a.searchParams].every(
        ([k, v]) =>
          a.searchParams.getAll(k).length === 1 && b.searchParams.get(k) === v,
      )
    );
  } catch {
    return false;
  }
}
export function connectionAddress(
  input: string,
  allowLoopback = false,
): Address {
  let value = input.trim();
  if (/^A1-AUXONE$/i.test(value)) return { url: ownerPortal, expected: "" };
  const code = /^A1W-(.+)-([0-9a-f]{12})$/i.exec(value);
  if (code) {
    if (/[?#@\\\s]/.test(code[1]) || code[1].includes("://"))
      throw Error("Invalid company code.");
    const home = connectionAddress(
      "https://" + code[1].replace(/\/+$/, "") + "/?auxwall=portal/",
    );
    return { ...home, prefix: code[2].toLowerCase() };
  }
  if (/^A1W-/i.test(value))
    throw Error("Copy the complete company code from your portal.");
  if (!value || value.length > 4096 || /[\u0000-\u0020\u007f\\]/.test(value))
    throw Error("Enter your company code or portal address.");
  if (!value.includes("://")) value = "https://" + value;
  const u = new URL(value);
  if (
    !u.hostname ||
    u.username ||
    u.password ||
    u.hash ||
    (u.protocol !== "https:" &&
      !(
        allowLoopback &&
        u.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
      ))
  ) {
    throw Error("Use a secure HTTPS portal address.");
  }
  if (
    [...u.searchParams.keys()].some(
      (k) => u.searchParams.getAll(k).length !== 1,
    )
  )
    throw Error("Invalid connection address.");
  let expected = "";
  if (u.searchParams.has("auxwall")) {
    const [route, inner, more] = u.searchParams.get("auxwall")!.split("?");
    if (more !== undefined || !u.pathname.endsWith("/"))
      throw Error("Invalid WordPress connection address.");
    if (route === "portal/connect.php") {
      const nested = new URLSearchParams(inner);
      expected =
        nested.get("workspace_id") ?? u.searchParams.get("workspace_id") ?? "";
      if (
        !idPattern.test(expected) ||
        [...nested].some(([k]) => k !== "workspace_id") ||
        nested.size > 1 ||
        (nested.size && u.searchParams.has("workspace_id")) ||
        [...u.searchParams.keys()].some(
          (k) => !["auxwall", "workspace_id"].includes(k),
        )
      )
        throw Error("Invalid connection QR code.");
    } else if (
      route !== "portal/" ||
      inner !== undefined ||
      u.searchParams.size !== 1
    )
      throw Error("Use the address from your portal's phone connection page.");
    u.search = "?auxwall=portal/";
  } else if (u.pathname.endsWith("/connect.php")) {
    expected = u.searchParams.get("workspace_id") ?? "";
    if (!idPattern.test(expected) || u.searchParams.size !== 1)
      throw Error("Invalid connection QR code.");
    u.pathname = u.pathname.slice(0, -"connect.php".length);
    u.search = "";
  } else {
    if (u.search)
      throw Error("Use the portal address without extra parameters.");
    if (!u.pathname.endsWith("/")) u.pathname += "/";
    if (u.pathname === "/") u.search = "?auxwall=portal/";
  }
  return { url: u.toString(), expected };
}

async function readPublic(
  url: string,
  transport: FetchLike,
  signal: AbortSignal,
): Promise<Row | null> {
  const r = await transport(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    credentials: "omit",
    redirect: "error",
    signal,
  });
  if (!r.ok) return null;
  if (r.url && new URL(r.url).origin !== new URL(url).origin)
    throw Error("The portal redirected to another website.");
  if (Number(r.headers.get("content-length")) > 131072)
    throw Error("The connection response is too large.");
  const raw = await r.text();
  if (raw.length > 131072) throw Error("The connection response is too large.");
  try {
    const data = JSON.parse(raw);
    return data?.ok === true ? data : null;
  } catch {
    return null;
  }
}
export async function probeWorkspace(
  input: string,
  transport: FetchLike,
  allowLoopback = false,
): Promise<Workspace> {
  const { url, expected, prefix } = connectionAddress(input, allowLoopback);
  const base = new URL(url);
  const candidates = [url];
  if (
    !expected &&
    !prefix &&
    !isWordPressPortal(base) &&
    base.pathname.endsWith("/portal/")
  ) {
    const wp = new URL("../", base);
    wp.search = "?auxwall=portal/";
    candidates.push(wp.toString());
  }
  if (
    !expected &&
    !prefix &&
    isWordPressPortal(base) &&
    base.pathname === "/" &&
    !input.includes("?") &&
    !/^A1W-/i.test(input)
  )
    candidates.push(new URL("/portal/", base).href);
  const timer = new AbortController(),
    deadline = setTimeout(() => timer.abort(), 20000);
  try {
    for (const address of candidates) {
      const tenant = new URL(address);
      const data = await readPublic(
        address + "workspace_api.php?action=public",
        transport,
        timer.signal,
      );
      if (data?.workspace) {
        const s = data.workspace;
        if (
          s.schema_version !== 1 ||
          !idPattern.test(s.workspace_id) ||
          !samePortal(s.portal_url, address) ||
          !s.company_name?.trim() ||
          typeof s.portal_name !== "string" ||
          !/^#[0-9a-f]{6}$/i.test(s.primary_color) ||
          !Array.isArray(s.modules)
        )
          throw Error("This address is not a compatible company workspace.");
        if (
          (expected && expected !== s.workspace_id) ||
          (prefix && !s.workspace_id.startsWith(prefix))
        )
          throw Error("This code belongs to a different company installation.");
        for (const key of ["logo_url", "connect_url"]) {
          if (
            typeof s[key] !== "string" ||
            new URL(s[key]).origin !== tenant.origin
          )
            throw Error("Company assets must belong to this installation.");
        }
        new Intl.DateTimeFormat("en", { timeZone: s.timezone });
        return { ...s, portal_url: address, vendor: undefined };
      }
      if (!isWordPressPortal(tenant) && !expected && !prefix) {
        const me = await readPublic(
          address + "api.php?action=me",
          transport,
          timer.signal,
        );
        if (
          me &&
          Object.hasOwn(me, "user") &&
          typeof me.csrf === "string" &&
          me.csrf.length >= 32
        ) {
          return {
            workspace_id: "",
            portal_url: address,
            company_name:
              address === ownerPortal
                ? "Aux One Information Technology L.L.C"
                : tenant.hostname,
            portal_name: "Aux One Portal",
            primary_color: "#B48A05",
            timezone: "Asia/Dubai",
            currency: "AED",
            welcome_title: "Your operations, all in one place.",
            welcome_text:
              "Support tickets, projects and employee site attendance.",
            modules: [
              "overview",
              "tickets",
              "projects",
              "tasks",
              "calendar",
              "tracker",
              "attendance",
              "updates",
              "users",
              "trash",
            ],
            day_target: 9,
            week_target: 48,
            month_target: 234,
            original_brand: address === ownerPortal,
          };
        }
      }
    }
    throw Error(
      "Could not find the portal. Check the company code or scan its connection QR code.",
    );
  } finally {
    clearTimeout(deadline);
  }
}
