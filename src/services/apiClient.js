const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:8000"
).replace(/\/$/, "");

let tokenProvider = null;

export function setClerkTokenGetter(getterFn) {
  tokenProvider = getterFn;
}

export async function apiRequest(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };

  if (auth) {
    if (typeof tokenProvider !== "function") {
      const err = new Error("Authentication session is still initializing.");
      err.status = 401;
      throw err;
    }
    const token = await tokenProvider();
    if (!token) {
      const err = new Error("No active Clerk session token.");
      err.status = 401;
      throw err;
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      `Cannot reach FastAPI backend at ${API_BASE}. Make sure uvicorn is running on port 8000.`
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.detail || data?.message || `Request failed (${response.status})`;
    const err = new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    err.status = response.status;
    throw err;
  }
  return data;
}
