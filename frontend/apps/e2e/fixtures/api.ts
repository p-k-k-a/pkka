import { expect, type APIRequestContext } from "@playwright/test";
import { BACKEND_URL } from "../env.ts";

const CSRF_COOKIE = "XSRF-TOKEN";
const CSRF_HEADER = "X-XSRF-TOKEN";

/**
 * The backend API with the session of a signed-in browser context. Tests use it to set the scene
 * (an event to sign up for, an application to review), so that the UI is used only for the one
 * thing a test checks. Writes carry the CSRF token the way the web app sends it.
 */
export class Api {
  private readonly request: APIRequestContext;
  private readonly accessToken?: string;

  /** With an access token it calls the API as the mobile app does, which needs no CSRF token. */
  constructor(request: APIRequestContext, accessToken?: string) {
    this.request = request;
    this.accessToken = accessToken;
  }

  get<T>(path: string): Promise<T> {
    return this.send<T>("GET", path);
  }

  post<T>(path: string, data?: unknown): Promise<T> {
    return this.send<T>("POST", path, data);
  }

  put<T>(path: string, data?: unknown): Promise<T> {
    return this.send<T>("PUT", path, data);
  }

  patch<T>(path: string, data?: unknown): Promise<T> {
    return this.send<T>("PATCH", path, data);
  }

  delete(path: string): Promise<void> {
    return this.send<void>("DELETE", path);
  }

  private async send<T>(method: string, path: string, data?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.accessToken) headers["Authorization"] = `Bearer ${this.accessToken}`;
    else if (method !== "GET") headers[CSRF_HEADER] = await this.csrfToken();

    const response = await this.request.fetch(`${BACKEND_URL}${path}`, { method, headers, data });
    expect(response.ok(), `${method} ${path}: ${response.status()} ${await response.text()}`).toBe(
      true,
    );
    if (response.status() === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  // The backend sets the cookie on any API response; one read makes sure there is one.
  private async csrfToken(): Promise<string> {
    let token = await this.findCsrfCookie();
    if (!token) {
      await this.request.get(`${BACKEND_URL}/api/me`);
      token = await this.findCsrfCookie();
    }
    if (!token) throw new Error("The backend set no XSRF-TOKEN cookie");
    return token;
  }

  private async findCsrfCookie(): Promise<string | undefined> {
    const { cookies } = await this.request.storageState();
    return cookies.find((cookie) => cookie.name === CSRF_COOKIE)?.value;
  }
}
