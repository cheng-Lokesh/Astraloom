const defaultNextPath = "/app/new/intake";
const routeBase = "https://astraloom.local";

export function getCanonicalAuthCallbackUrl(appUrl: string, next = defaultNextPath) {
  const callbackUrl = new URL("/auth/callback", appUrl);
  callbackUrl.searchParams.set("next", getSafeNextPath(next));
  return callbackUrl.toString();
}

export function getSafeNextPath(next: string | null | undefined) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return defaultNextPath;
  }

  try {
    const destination = new URL(next, routeBase);
    if (destination.origin === routeBase && !destination.pathname.startsWith("//")) return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return defaultNextPath;
  }
  return defaultNextPath;
}
