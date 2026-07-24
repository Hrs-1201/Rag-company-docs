import { clearSession, getToken } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error ?? res.statusText;
  } catch {
    return res.statusText || "Request failed";
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (auth) {
    const token = getToken();
    if (!token) {
      throw new ApiError(401, "Please sign in first");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && auth) {
    clearSession();
  }

  if (!res.ok) {
    throw new ApiError(res.status, await parseError(res));
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export type AuthResponse = {
  token: string;
  user: { id: string; email: string; name: string | null };
};

export type DocumentRow = {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  status: "pending" | "processing" | "ready" | "failed";
  chunkCount: number;
  createdAt: string;
};

export function login(email: string, password: string) {
  return apiFetch<AuthResponse>(
    "/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    },
    false
  );
}

export function signup(email: string, password: string, name?: string) {
  return apiFetch<AuthResponse>(
    "/auth/signup",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name }),
    },
    false
  );
}

export function listDocuments() {
  return apiFetch<{ documents: DocumentRow[] }>("/documents");
}

export async function uploadDocument(file: File, title?: string) {
  const token = getToken();
  if (!token) throw new ApiError(401, "Please sign in first");

  const form = new FormData();
  form.append("file", file);
  if (title) form.append("title", title);

  const res = await fetch(`${API_URL}/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    document?: DocumentRow;
  };

  if (!res.ok) {
    if (res.status === 401) clearSession();
    throw new ApiError(res.status, data.error ?? "Upload failed");
  }

  return data as { document: DocumentRow };
}

export type Citation = {
  filename: string;
  snippet: string;
  documentId: string;
};

export type ChatResponse = {
  sessionId: string;
  answer: string;
  citations: Citation[];
};

export function askChat(question: string, sessionId?: string) {
  return apiFetch<ChatResponse>("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, sessionId }),
  });
}
