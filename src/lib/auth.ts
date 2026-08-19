export const SESSION_COOKIE = "nexus_session";

export function getAdminCredentials() {
  return {
    username: process.env.ADMIN_USERNAME ?? "admin",
    password: process.env.ADMIN_PASSWORD ?? "P@ssw0rd@123",
  };
}

export function getSessionToken() {
  return process.env.AUTH_SESSION_TOKEN ?? "nexus-authenticated-v1";
}

export function isValidSession(token: string | undefined | null) {
  return Boolean(token && token === getSessionToken());
}

export function sessionCookieOptions(maxAge = 60 * 60 * 24 * 7) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function credentialsMatch(username: string, password: string) {
  const admin = getAdminCredentials();
  return username === admin.username && password === admin.password;
}
