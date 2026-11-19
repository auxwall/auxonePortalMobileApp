import { samePortal } from "./connection";
import { Api, ApiOptions, Row, VERSION } from "./types";
import { validateAttachment } from "./domain";
import { isWordPressPortal, portalEndpoint } from "./portal-url";
export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export interface SessionStorage {
  read(): Promise<string | null>;
  write(value: string | null): Promise<void>;
}
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
type Cookie = {
  name: string;
  value: string;
  path: string;
  expires?: number;
  secure: boolean;
};
export function splitCookies(value: string): string[] {
  return value.split(/,(?=\s*[^;,\s]+=)/).map((s) => s.trim());
}
export function parseCookie(value: string, base: URL): Cookie | null {
  const [pair, ...attrs] = value.split(";");
  const at = pair.indexOf("=");
  if (at < 1) return null;
  const name = pair.slice(0, at).trim(),
    val = pair.slice(at + 1).trim();
  if (!/^[A-Za-z0-9_-]+$/.test(name) || /[\r\n;]/.test(val)) return null;
  const cookie: Cookie = { name, value: val, path: "/", secure: false };
  for (const attr of attrs) {
    const [raw, ...values] = attr.trim().split("=");
    const k = raw.toLowerCase(),
      v = values.join("=");
    if (
      k === "domain" &&
      v.replace(/^\./, "").toLowerCase() !== base.hostname.toLowerCase()
    )
      return null;
    if (k === "path") cookie.path = v || "/";
    if (k === "secure") cookie.secure = true;
    if (k === "expires") {
      const exp = Date.parse(v);
      if (!Number.isNaN(exp)) cookie.expires = exp;
    }
    if (k === "max-age" && /^-?\d+$/.test(v))
      cookie.expires = Date.now() + Number(v) * 1000;
  }
  return cookie;
}
export class PortalApi implements Api {
  user: Row | null = null;
  supportsDashboardSnapshot = false;
  workspace?: Row;
  csrf = "";
  remember = false;
  photoHeaders: Record<string, string> = {};
  onUnauthorized?: () => void;
  private cookies = new Map<string, Cookie>();
  private persistQueue: Promise<void> = Promise.resolve();
  private generation = 0;
  base: URL;
  constructor(
    private storage: SessionStorage,
    base: string,
    private transport: FetchLike = (u, i) => fetch(u, i),
    allowLoopback = false,
    private workspaceId = "",
  ) {
    if (!base) throw new Error("Choose a company portal first.");
    this.base = new URL(base);
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(
      this.base.hostname,
    );
    if (
      this.base.username ||
      this.base.password ||
      (this.base.search && !isWordPressPortal(this.base)) ||
      this.base.hash ||
      !this.base.pathname.endsWith("/") ||
      (this.base.protocol !== "https:" && !(allowLoopback && loopback))
    )
      throw new Error("Use an HTTPS portal URL ending in /.");
  }
  endpoint(file: string, action: string, params: Row = {}) {
    if (!/^[a-zA-Z0-9_-]+\.php$/.test(file))
      throw new Error("Invalid API endpoint.");
    const u = portalEndpoint(file, this.base);
    u.searchParams.set("action", action);
    if ("auxwall" in params || "awp_login" in params)
      throw new Error("Invalid routing parameter.");
    for (const [k, v] of Object.entries(params))
      if (v !== undefined && v !== null) u.searchParams.set(k, String(v));
    return u.toString();
  }
  private cookieHeader(path: string) {
    const now = Date.now();
    for (const [key, c] of this.cookies)
      if (c.expires !== undefined && c.expires <= now) this.cookies.delete(key);
    return [...this.cookies.values()]
      .filter(
        (c) =>
          path.startsWith(c.path) &&
          (!c.secure || this.base.protocol === "https:"),
      )
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
  }
  private persist() {
    const value = this.remember
      ? JSON.stringify({ remember: true, cookies: [...this.cookies.values()] })
      : null;
    this.persistQueue = this.persistQueue
      .catch(() => {})
      .then(() => this.storage.write(value));
    return this.persistQueue;
  }
  setUnauthorizedHandler(fn: () => void) {
    this.onUnauthorized = fn;
  }
  async restore() {
    try {
      const raw = await this.storage.read();
      const saved = raw ? JSON.parse(raw) : null;
      if (saved?.remember === true) {
        this.remember = true;
        for (const c of saved.cookies ?? [])
          if (
            typeof c.name === "string" &&
            typeof c.value === "string" &&
            (!c.expires || c.expires > Date.now())
          )
            this.cookies.set(c.name, c);
      }
    } catch {
      this.cookies.clear();
      this.remember = false;
      await this.storage.write(null);
    }
    await this.me();
  }
  async me() {
    const generation = this.generation;
    const r = await this.call("api.php", "me");
    if (generation !== this.generation)
      throw new ApiError("Your session changed. Reopen this screen.");
    if (
      this.workspaceId &&
      r.workspace &&
      (r.workspace.workspace_id !== this.workspaceId ||
        !samePortal(r.workspace.portal_url, this.base.toString()))
    )
      throw new ApiError(
        "The portal identity changed. Disconnect and reconnect to the company.",
        409,
      );
    this.supportsDashboardSnapshot = r.dashboard_snapshot === true;
    this.workspace = r.workspace;
    this.csrf = String(r.csrf ?? "");
    this.user = r.user ?? null;
    if (!this.user && this.remember) {
      this.remember = false;
      await this.persist();
    }
    return this.user;
  }
  async login(email: string, password: string, remember: boolean) {
    const generation = this.generation;
    await this.me();
    await this.call("api.php", "login", {
      body: { email: email.trim(), password, remember_me: remember },
    });
    if (generation !== this.generation)
      throw new ApiError("Your session changed. Reopen this screen.");
    this.remember = remember;
    await this.persist();
    await this.me();
    if (!this.user)
      throw new ApiError("Sign-in did not complete. Please try again.");
  }
  async logout() {
    try {
      await this.call("api.php", "logout", { body: {} });
    } finally {
      this.generation++;
      this.user = null;
      this.csrf = "";
      this.remember = false;
      this.cookies.clear();
      this.photoHeaders = {};
      await this.persist();
    }
  }
  private async request(
    file: string,
    action: string,
    options: ApiOptions = {},
  ) {
    const u = new URL(this.endpoint(file, action, options.params));
    const generation = this.generation;
    const write = options.body !== undefined || options.fields !== undefined;
    const headers: Record<string, string> = {
      Accept: "application/json",
      Origin: this.base.origin,
      Referer: this.base.toString(),
      "X-Auxone-Client": "AuxOnePortal/" + VERSION,
      ...(this.workspaceId ? { "X-Auxwall-Workspace": this.workspaceId } : {}),
    };
    const cookie = this.cookieHeader(u.pathname);
    if (cookie) headers.Cookie = cookie;
    if (write) headers["X-Auxone-Csrf"] = this.csrf;
    let body: RequestInit["body"];
    if (options.fields) {
      const data = new FormData();
      for (const [k, v] of Object.entries(options.fields)) {
        if (!/^[A-Za-z0-9_]+$/.test(k)) throw new Error("Invalid form field.");
        data.append(k, String(v ?? ""));
      }
      if (options.attachment) {
        validateAttachment(options.attachment);
        const a = options.attachment;
        data.append("attachment", {
          uri: a.uri,
          name: a.name.replace(/["\r\n\\/]/g, "_"),
          type: a.mime,
        } as unknown as Blob);
      }
      body = data;
    } else if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.body);
    }
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 30000);
    try {
      // Single-origin manual jar. Never allow ambient cookies from another signed-in account.
      const response = await this.transport(u.toString(), {
        method: write ? "POST" : "GET",
        headers,
        body,
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
      });
      if (generation !== this.generation)
        throw new ApiError("Your session changed. Reopen this screen.");
      if (response.url && new URL(response.url).origin !== this.base.origin)
        throw new ApiError("The portal redirected to another website.");
      if (response.status >= 300 && response.status < 400)
        throw new ApiError(
          "Use the direct HTTPS portal URL; redirects are not allowed.",
          response.status,
        );
      if (
        this.workspaceId &&
        response.headers.get("X-Auxwall-Workspace-ID") !== this.workspaceId
      )
        throw new ApiError(
          "The portal identity changed. Disconnect and reconnect to the company.",
          409,
        );
      const headerAPI = response.headers as Headers & {
        getSetCookie?: () => string[];
      };
      const raw =
        headerAPI.getSetCookie?.() ??
        (response.headers.get("set-cookie")
          ? splitCookies(response.headers.get("set-cookie")!)
          : []);
      for (const value of raw) {
        const c = parseCookie(value, this.base);
        if (!c) continue;
        if (c.expires !== undefined && c.expires <= Date.now())
          this.cookies.delete(c.name);
        else this.cookies.set(c.name, c);
      }
      this.photoHeaders = this.cookieHeader(this.base.pathname)
        ? { Cookie: this.cookieHeader(this.base.pathname) }
        : {};
      await this.persist();
      const length = Number(response.headers.get("content-length") ?? 0);
      if (length > 25 * 1024 * 1024)
        throw new ApiError(
          "This response is too large. Choose a smaller report.",
        );
      return response;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (controller.signal.aborted)
        throw new ApiError(
          "The request timed out. Check whether your change was saved before trying again.",
        );
      throw new ApiError(
        "Cannot reach the portal. Check your connection and retry.",
      );
    } finally {
      clearTimeout(timer);
    }
  }
  async call(file: string, action: string, options: ApiOptions = {}) {
    const generation = this.generation;
    const response = await this.request(file, action, options);
    let data: Row;
    try {
      const raw = await response.text();
      if (raw.length > 25 * 1024 * 1024) throw new Error();
      data = JSON.parse(raw);
      if (!data || Array.isArray(data) || typeof data !== "object")
        throw new Error();
    } catch {
      throw new ApiError("The portal returned an unreadable response.");
    }
    if (generation !== this.generation)
      throw new ApiError("Your session changed. Reopen this screen.");
    if (response.status >= 400 || data.ok === false) {
      if (response.status === 401) {
        this.generation++;
        this.user = null;
        this.csrf = "";
        this.remember = false;
        this.cookies.clear();
        this.photoHeaders = {};
        await this.persist();
        this.onUnauthorized?.();
      }
      throw new ApiError(
        String(data.error ?? "This action could not be completed."),
        response.status,
      );
    }
    return data;
  }
  async bytes(file: string, action: string, params: Row = {}) {
    const generation = this.generation;
    const r = await this.request(file, action, { params });
    if (r.status !== 200)
      throw new ApiError("The file is unavailable.", r.status);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (generation !== this.generation)
      throw new ApiError("Your session changed. Reopen this screen.");
    if (bytes.length > 25 * 1024 * 1024)
      throw new ApiError("This file is too large.");
    return bytes;
  }
}
