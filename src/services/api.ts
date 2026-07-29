const API_BASE = "/api";

export async function analyze(question: string, llm_provider?: string, llm_model?: string, tone?: string, deepReasoning?: boolean, personalContext?: string) {
  const token = typeof window !== "undefined" ? localStorage.getItem("firekeeper_auth_token") : "";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/analyze`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        question,
        llm_provider,
        llm_model,
        tone,
        deepReasoning,
        personalContext,
        token,
      }),
    });
  } catch (error: any) {
    const reason = error?.message || "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้";
    throw new Error(`เชื่อมต่อ API ไม่สำเร็จ: ${reason}`);
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => "");
    let message = "";
    try {
      const parsed = JSON.parse(rawBody);
      message = typeof parsed?.error === "string" ? parsed.error : "";
    } catch {
      // The proxy/dev server may return HTML or plain text instead of JSON.
      message = rawBody.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
    const statusText = `${response.status}${response.statusText ? ` ${response.statusText}` : ""}`;
    throw new Error(message || `API ตอบกลับผิดพลาด (${statusText})`);
  }

  const rawBody = await response.text();
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new Error("API ตอบกลับมาไม่ใช่ JSON ที่ถูกต้อง");
  }
}

export type StreamUpdate =
  | { type: "progress"; stage: string; detail: string; index: number; total: number }
  | { type: "heartbeat"; stage: string; detail: string; index: number; total: number }
  | { type: "delta"; text: string }
  | { type: "result"; data: any }
  | { type: "error"; message: string };

export async function analyzeStream(
  question: string,
  onUpdate: (update: StreamUpdate) => void,
  llm_provider?: string,
  llm_model?: string,
  tone?: string,
  deepReasoning?: boolean,
  personalContext?: string,
) {
  const token = typeof window !== "undefined" ? localStorage.getItem("firekeeper_auth_token") : "";
  const response = await fetch(`${API_BASE}/analyze/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ question, llm_provider, llm_model, tone, deepReasoning, personalContext, token }),
  });

  if (!response.ok || !response.body) {
    const raw = await response.text().catch(() => "");
    let message = raw;
    try { message = JSON.parse(raw)?.error || raw; } catch { /* plain text */ }
    throw new Error(message || `API ตอบกลับผิดพลาด (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";
    for (const event of events) {
      const line = event.split("\n").find((item) => item.startsWith("data:"));
      if (!line) continue;
      try {
        const update = JSON.parse(line.slice(5).trim()) as StreamUpdate;
        onUpdate(update);
        if (update.type === "error") throw new Error(update.message);
      } catch (error) {
        if (error instanceof Error && error.message !== "Unexpected end of JSON input") throw error;
      }
    }
    if (done) break;
  }
}

export async function getMemories() {
  const response = await fetch(`${API_BASE}/memory`);
  if (!response.ok) {
    throw new Error("Failed to fetch memories");
  }
  return response.json();
}

export async function addMemory(content: string, layer: string, source: string) {
  const response = await fetch(`${API_BASE}/memory`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ content, layer, source }),
  });
  if (!response.ok) {
    throw new Error("Failed to add memory");
  }
  return response.json();
}

export async function deleteMemory(content: string) {
  const response = await fetch(`${API_BASE}/memory`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ content }),
  });
  if (!response.ok) {
    throw new Error("Failed to delete memory");
  }
  return response.json();
}

export async function clearAllMemories() {
  const response = await fetch(`${API_BASE}/memory/clear`, {
    method: "POST",
  });
  if (!response.ok) {
    throw new Error("Failed to clear memories");
  }
  return response.json();
}
