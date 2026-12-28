/** The CSRF cookie the backend sets on every API response; readable by design (not HttpOnly). */
const CSRF_COOKIE_NAME = "XSRF-TOKEN";
const CSRF_PARAMETER_NAME = "_csrf";

function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]!);
  } catch {
    return match[1]!;
  }
}

/**
 * Navigates the page with a POST to the backend, carrying the CSRF token. A form rather than `fetch`,
 * because the backend answers with redirects the browser has to follow, e.g. on to Keycloak's sign-out.
 */
export function postToBackend(url: string) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = url;
  const token = readCookie(CSRF_COOKIE_NAME);
  if (token) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = CSRF_PARAMETER_NAME;
    input.value = token;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
