const apiBase = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

function cookieValue(name: string): string {
  return document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`))
    ?.slice(name.length + 1) ?? "";
}

let csrfInFlight: Promise<string> | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export async function ensureCsrfToken(): Promise<string> {
  const existing = cookieValue("mw_csrf");
  if (existing) {
    return existing;
  }
  if (!csrfInFlight) {
    csrfInFlight = fetch(`${apiBase}/auth/csrf`, {
      credentials: "include"
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new ApiClientError(
            "CSRF_UNAVAILABLE",
            "无法建立安全会话。",
            response.status
          );
        }
        const payload = (await response.json()) as { token?: string };
        return payload.token ?? cookieValue("mw_csrf");
      })
      .finally(() => {
        csrfInFlight = null;
      });
  }
  return csrfInFlight;
}

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const csrf = await ensureCsrfToken();
        const refreshed = await rawRequest(
          "/auth/refresh",
          { method: "POST" },
          csrf
        );
        return refreshed.ok;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function rawRequest(
  path: string,
  init: RequestInit,
  csrf: string
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (init.method && init.method !== "GET") {
    headers.set("X-CSRF-Token", csrf);
  }
  return fetch(`${apiBase}${path}`, {
    ...init,
    headers,
    credentials: "include"
  });
}

export async function request<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const csrf = method !== "GET" ? await ensureCsrfToken() : "";
  let response = await rawRequest(path, init, csrf);
  if (response.status === 401 && !path.startsWith("/auth/")) {
    if (await tryRefreshSession()) {
      const nextCsrf = method !== "GET" ? await ensureCsrfToken() : "";
      response = await rawRequest(path, init, nextCsrf);
    }
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
      details?: unknown;
    };
    throw new ApiClientError(
      payload.code ?? "REQUEST_FAILED",
      payload.message ?? "请求失败，请稍后重试。",
      response.status,
      payload.details
    );
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function get<T>(path: string) {
  return request<T>(path);
}

export function post<T>(path: string, body: unknown) {
  return request<T>(path, {
    method: "POST",
    body: JSON.stringify(body)
  });
}

export function patch<T>(path: string, body: unknown) {
  return request<T>(path, {
    method: "PATCH",
    body: JSON.stringify(body)
  });
}

export function put<T>(path: string, body: unknown) {
  return request<T>(path, {
    method: "PUT",
    body: JSON.stringify(body)
  });
}

export function remove<T>(path: string) {
  return request<T>(path, { method: "DELETE" });
}

export async function streamSse(
  path: string,
  body: unknown,
  handlers: {
    onEvent: (event: string, data: unknown) => void;
    signal?: AbortSignal;
  }
): Promise<void> {
  const csrf = await ensureCsrfToken();
  const requestInit: RequestInit = {
    method: "POST",
    body: JSON.stringify(body),
    signal: handlers.signal
  };
  let response = await rawRequest(path, requestInit, csrf);
  if (response.status === 401 && !path.startsWith("/auth/")) {
    if (await tryRefreshSession()) {
      response = await rawRequest(path, requestInit, await ensureCsrfToken());
    }
  }
  if (!response.ok || !response.body) {
    const payload = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    throw new ApiClientError(
      payload.code ?? "STREAM_FAILED",
      payload.message ?? "AI 请求失败。",
      response.status
    );
  }

  const dispatchBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    const event =
      lines.find((line) => line.startsWith("event:"))?.slice(6).trim() ||
      "message";
    const dataText = lines
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!dataText) {
      return;
    }
    try {
      handlers.onEvent(event, JSON.parse(dataText));
    } catch {
      handlers.onEvent(event, dataText);
    }
  };

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const read = await reader.read();
    if (read.done) {
      break;
    }
    buffer += decoder.decode(read.value, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? "";
    for (const block of events) {
      dispatchBlock(block);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) {
    dispatchBlock(buffer);
  }
}

export async function uploadFile<T>(
  path: string,
  file: File,
  query: Record<string, string> = {}
): Promise<T> {
  const params = new URLSearchParams(query).toString();
  const targetUrl = `${apiBase}${path}${params ? `?${params}` : ""}`;
  const sendUpload = async () => {
    const csrf = await ensureCsrfToken();
    const form = new FormData();
    form.append("file", file);
    return fetch(targetUrl, {
      method: "POST",
      headers: {
        "X-CSRF-Token": csrf
      },
      body: form,
      credentials: "include"
    });
  };
  let response = await sendUpload();
  if (response.status === 401 && !path.startsWith("/auth/")) {
    if (await tryRefreshSession()) {
      response = await sendUpload();
    }
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    throw new ApiClientError(
      payload.code ?? "UPLOAD_FAILED",
      payload.message ?? "文件上传失败。",
      response.status
    );
  }
  return (await response.json()) as T;
}
