import { SESSION_COOKIE_NAME, parseSessionCookieValue, type PrestaSession } from "@/lib/session";

export function sessionFromRequest(request: Request): PrestaSession | null {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === SESSION_COOKIE_NAME) {
      return parseSessionCookieValue(decodeURIComponent(part.slice(eq + 1).trim()));
    }
  }
  return null;
}
