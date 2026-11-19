// WordPress uses a fixed query gateway, so buyers do not need permalink rules.
export function isWordPressPortal(url: URL): boolean {
  return (
    url.searchParams.size === 1 &&
    url.searchParams.get("auxwall") === "portal/" &&
    url.pathname.endsWith("/")
  );
}
export function portalEndpoint(file: string, base: URL): URL {
  if (!/^[a-zA-Z0-9_-]+\.php$/.test(file))
    throw new Error("Invalid portal endpoint.");
  if (!isWordPressPortal(base)) return new URL(file, base);
  const url = new URL(base);
  url.searchParams.set("auxwall", "portal/" + file);
  return url;
}
