// Login link that returns the viewer to `currentPath` (path + search) after signing in
// (per phase-06-social-interactions-frontend/TD-03). The login page re-validates it.
export function loginHref(currentPath: string): string {
  return `/login?next=${encodeURIComponent(currentPath)}`;
}
