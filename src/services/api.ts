import { getToken, removeToken } from "./token";

export const API_BASE_URL : string =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown)
  {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

export interface ApiFetchOptions {
  /** Attach the stored bearer token to this request. */
  auth?: boolean;
  /** JSON-serialized as the body; implies POST unless 'method' says otherwise. */
  body?: unknown;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  signal?: AbortSignal;
  headers?: Record<string, string>
}

async function readBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;

  const text = await res.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function readJsonBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;

  const text = await res.text();
  if (!text) return null;

  const contentType = res.headers.get("content-type") ?? "";

  if (!contentType.includes("json")) {
    throw new ApiError(
      `Expected a JSON response but received "${contentType || "no content-type"}".`,
      res.status,
      text
    );
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(
      "Response was declared as JSON but could not be parsed.",
      res.status,
      text
    );
  }
}

function errorMessageFrom(payload: unknown): string | null {
  if (typeof payload === "object" && payload !== null && "message" in payload) {
    const { message } = payload as { message?: unknown }
    if (typeof message === "string") return message;
  }
  return null;
}

export async function apiFetch<T = unknown>(
  path: string,
  {auth = false, body, method, signal, headers }: ApiFetchOptions = {}
): Promise<T> {
  const requestHeaders: Record<string, string> = { ...headers };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getToken();
    if (token) requestHeaders["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: method ?? (body != undefined ? "POST" : "GET"),
    headers: requestHeaders,
    body: body != undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!res.ok) {
    if (res.status === 401) {
      removeToken();
      window.dispatchEvent(new Event("auth:unauthorized"));
    }

    const payload = await readBody(res);

    throw new ApiError(
      errorMessageFrom(payload) ?? `Request failed (${res.status}).`,
      res.status,
      payload
    )
  }

  return (await readJsonBody(res)) as T;
}
