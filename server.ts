import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { Orchestrator } from "./src/backend/orchestrator";
import { settings, VERSION } from "./src/backend/config";
import { MemoryEngine } from "./src/backend/memory";
import { UserStore } from "./src/backend/user_store";

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || "5000", 10);

  // Shared persistent Memory Engine to accumulate learned insights across sessions
  const sharedMemory = new MemoryEngine();
  const userStore = new UserStore();

  // Support JSON request bodies
  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", version: VERSION });
  });

  // Auth routes
  app.post("/api/auth/login", (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email) {
        res.status(400).json({ error: "โปรดระบุอีเมลผู้ใช้งาน" });
        return;
      }
      const result = userStore.login(email, password);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || "การเข้าสู่ระบบล้มเหลว" });
    }
  });

  app.post("/api/auth/register", (req, res) => {
    try {
      const { email, password, name } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: "กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน" });
        return;
      }
      const result = userStore.register(email, password, name);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message || "การลงทะเบียนล้มเหลว" });
    }
  });

  app.get("/api/auth/me", (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : (req.query.token as string);
    const user = userStore.getUserByToken(token);
    if (!user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    res.json({ user, token });
  });

  app.post("/api/auth/profile", (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader ? authHeader.replace("Bearer ", "") : (req.body.token as string);
      const user = userStore.getUserByToken(token);
      if (!user) {
        res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อนทำรายการ" });
        return;
      }
      const { name, email, avatarUrl, personalContext } = req.body;
      const updatedUser = userStore.updateProfile(user.id, { name, email, avatarUrl, personalContext });
      res.json({ success: true, user: updatedUser });
    } catch (err: any) {
      res.status(400).json({ error: err.message || "อัปเดตข้อมูลโปรไฟล์ไม่สำเร็จ" });
    }
  });

  app.post("/api/auth/password", (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader ? authHeader.replace("Bearer ", "") : (req.body.token as string);
      const user = userStore.getUserByToken(token);
      if (!user) {
        res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อนทำรายการ" });
        return;
      }
      const { oldPassword, newPassword } = req.body;
      userStore.changePassword(user.id, oldPassword, newPassword);
      res.json({ success: true, message: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว" });
    } catch (err: any) {
      res.status(400).json({ error: err.message || "เปลี่ยนรหัสผ่านไม่สำเร็จ" });
    }
  });

  // User Personal History routes
  app.get("/api/user/history", (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : (req.query.token as string);
    const user = userStore.getUserByToken(token);
    const userId = user ? user.id : "guest";
    const history = userStore.getHistoryByUser(userId);
    res.json({ history });
  });

  app.post("/api/user/history", (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : (req.body.token as string);
    const user = userStore.getUserByToken(token);
    const userId = user ? user.id : "guest";

    const { question, response, understanding, purpose, decision, confidence, critique, notes, llm_provider, llm_model, execution_time_ms, questionnaireData } = req.body;

    if (!question) {
      res.status(400).json({ error: "Question is required." });
      return;
    }

    const saved = userStore.saveHistory(userId, {
      question,
      response,
      understanding,
      purpose,
      decision,
      confidence,
      critique,
      notes,
      llm_provider,
      llm_model,
      execution_time_ms,
      questionnaireData,
    });

    res.json({ success: true, historyItem: saved });
  });

  app.delete("/api/user/history", (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader ? authHeader.replace("Bearer ", "") : (req.query.token as string || req.body?.token);
    const user = userStore.getUserByToken(token);
    const userId = user ? user.id : "guest";
    const historyId = req.body?.historyId || req.query?.historyId;

    if (historyId) {
      userStore.deleteHistoryEntry(userId, historyId as string);
    } else {
      userStore.clearHistory(userId);
    }

    res.json({ success: true, history: userStore.getHistoryByUser(userId) });
  });

  // ---------------------------------------------------------------------------
// Membership / Token-Usage routes
// ---------------------------------------------------------------------------

function getTokenFromRequest(req: any): string {
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) return authHeader.slice(7);
  return (req.body?.token || req.query?.token) as string;
}

function isAdminRole(role?: string): boolean {
  return role === "admin" || role === "architect";
}

app.get("/api/me/usage", (req, res) => {
  const token = getTokenFromRequest(req);
  const user = userStore.getUserByToken(token);
  if (!user) {
    res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อน" });
    return;
  }
  const info = userStore.getTierInfo(user.id);
  res.json({
    user_id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tier: info.tier,
    label: info.label,
    label_th: info.labelTh,
    price_thb: info.priceThb,
    monthly_quota: info.monthly_quota,
    tokens_used: info.tokens_used,
    tokens_remaining: info.tokens_remaining,
    percent_used: Math.round(info.percent_used * 10) / 10,
    reset_at: info.reset_at,
    tier_updated_at: user.tierUpdatedAt ?? null,
  });
});

app.get("/api/admin/users", (req, res) => {
  const token = getTokenFromRequest(req);
  const requester = userStore.getUserByToken(token);
  if (!requester || !isAdminRole(requester.role)) {
    res.status(403).json({ error: "จำเป็นต้องมีสิทธิ์แอดมิน" });
    return;
  }
  res.json({ users: userStore.listUsersForAdmin() });
});

app.post("/api/admin/promote", (req, res) => {
  try {
    const token = getTokenFromRequest(req);
    const requester = userStore.getUserByToken(token);
    if (!requester || !isAdminRole(requester.role)) {
      res.status(403).json({ error: "จำเป็นต้องมีสิทธิ์แอดมิน" });
      return;
    }
    const { userId, email, tier } = req.body as { userId?: string; email?: string; tier: string };
    if (!tier) {
      res.status(400).json({ error: "ระบุ tier (free|standard|pro|ultimate)" });
      return;
    }
    let targetId = userId;
    if (!targetId && email) {
      const target = Array.from(userStore.listUsersForAdmin()).find(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );
      if (!target) {
        res.status(404).json({ error: "ไม่พบผู้ใช้ที่ระบุ" });
        return;
      }
      targetId = target.id;
    }
    if (!targetId) {
      res.status(400).json({ error: "ระบุ userId หรือ email" });
      return;
    }
    const updated = userStore.promoteUser(targetId, tier as any);
    const info = userStore.getTierInfo(updated.id);
    res.json({ success: true, user: updated, tier: info });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || "อัปเดต tier ไม่สำเร็จ" });
  }
});

  app.post("/api/analyze", async (req, res) => {
    const { question, llm_provider, llm_model, tone, deepReasoning, personalContext: clientContext } = req.body;

    if (!question || !question.trim()) {
      res.status(400).json({ error: "Question cannot be empty." });
      return;
    }

    // Retrieve user for personalContext + quota enforcement
    const token = getTokenFromRequest(req);
    const user = userStore.getUserByToken(token);
    const activeContext = clientContext || (user ? user.personalContext : "");

    if (user) {
      const info = userStore.getTierInfo(user.id);
      if (info.tokens_remaining <= 0) {
        res.status(429).json({
          error: "โควต้า token ของเดือนนี้หมดแล้ว กรุณาติดต่อแอดมินเพื่ออัปเกรด tier",
          tier: info.tier,
          monthly_quota: info.monthly_quota,
          tokens_used: info.tokens_used,
          reset_at: info.reset_at,
        });
        return;
      }
    }

    try {
      // Initialize an orchestrator with the shared persistent memory
      const orchestrator = new Orchestrator({
        memory: sharedMemory,
        provider: llm_provider || settings.llm.provider,
        model: llm_model || settings.llm.model,
        temperature: settings.llm.temperature,
        tone: tone || "Formal Architect",
        deepReasoning: !!deepReasoning,
        personalContext: activeContext,
      });

      const startTime = Date.now();
      const state = await orchestrator.think(question);
      const executionTimeMs = Date.now() - startTime;

      // Charge the user for tokens actually consumed by the LLM call.
      const totalTokens = state.token_usage?.total_tokens ?? 0;
      let usageAfter = null;
      if (user && totalTokens > 0) {
        usageAfter = userStore.recordTokenUsage(user.id, totalTokens);
      }

      res.json({
        question: state.user_input,
        response: state.response,
         response_source: state.response_source,
         response_failure_reason: state.response_failure_reason,
        trace: state.trace,
        notes: state.notes,
        observations: state.observations,
        understanding: state.understanding,
        purpose: state.purpose,
        decision: state.decision,
        confidence: state.confidence,
        critique: state.critique,
        reflection: state.reflection,
        learning: state.learning,
        agency_checks: state.agency_checks,
        reasoning_graph: state.reasoning_graph,
        strategy_selection: state.strategy_selection,
        memory_traces: state.memory_traces,
        decision_scorecard: state.decision_scorecard,
        confidence_audit: state.confidence_audit,
        stakeholder_action_plan: state.stakeholder_action_plan,
        llm_provider: orchestrator.provider || "openai",
        llm_model: orchestrator.model || "gpt-4o-mini",
        execution_time_ms: executionTimeMs,
        token_usage: state.token_usage ?? null,
        usage: user && usageAfter ? {
          tier: userStore.getTierInfo(user.id).tier,
          tokens_used: usageAfter.tokens_used,
          tokens_remaining: usageAfter.tokens_remaining,
          monthly_quota: usageAfter.monthly_quota,
          percent_used: Math.round(usageAfter.percent_used * 10) / 10,
          reset_at: userStore.getTierInfo(user.id).reset_at,
        } : null,
        start_time: new Date(startTime).toISOString(),
        end_time: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("Analysis failed:", error);
      res.status(500).json({ error: error?.message || "An internal error occurred." });
    }
  });

  // Streaming companion endpoint. The original JSON endpoint remains unchanged
  // for exports, integrations, and clients that do not support SSE.
  app.post("/api/analyze/stream", async (req, res) => {
    const { question, llm_provider, llm_model, tone, deepReasoning, personalContext: clientContext } = req.body;
    if (!question || !question.trim()) {
      res.status(400).json({ error: "Question cannot be empty." });
      return;
    }

    const token = getTokenFromRequest(req);
    const user = userStore.getUserByToken(token);
    const activeContext = clientContext || (user ? user.personalContext : "");
    if (user) {
      const info = userStore.getTierInfo(user.id);
      if (info.tokens_remaining <= 0) {
        res.status(429).json({ error: "โควต้า token ของเดือนนี้หมดแล้ว กรุณาติดต่อแอดมินเพื่ออัปเกรด tier" });
        return;
      }
    }

    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const stages = [
      ["observation", "กำลังอ่านโจทย์และแยกข้อมูลที่สังเกตได้"],
      ["understanding", "กำลังจัดบริบท เป้าหมาย และข้อจำกัด"],
      ["purpose", "กำลังกำหนดเกณฑ์ตัดสินใจที่ต้องตอบ"],
      ["memory", "กำลังตรวจสอบความรู้และบริบทที่เกี่ยวข้อง"],
      ["mental_model", "กำลังสร้างโครงสร้างวิเคราะห์"],
      ["hypothesis", "กำลังสร้างทางเลือกและสมมติฐานที่ตรวจสอบได้"],
      ["evidence_evaluation", "กำลังประเมินน้ำหนักหลักฐานและความไม่แน่นอน"],
      ["critique", "กำลังตรวจจุดอ่อน อคติ และความเสี่ยง"],
      ["decision", "กำลังสังเคราะห์ข้อสรุปเชิงยุทธศาสตร์"],
      ["communication", "กำลังเรียบเรียงคำตอบให้กระชับและใช้งานได้"],
      ["reflection", "กำลังตรวจทานคุณภาพคำตอบ"],
      ["learning", "กำลังบันทึกบทเรียนเข้าสู่ระบบความจำ"],
    ] as const;
    const send = (payload: Record<string, unknown>) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };
    let closed = false;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    // The request closes after Express has consumed the POST body. The
    // response is the long-lived SSE connection we need to monitor.
    res.on("close", () => {
      closed = true;
      if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
    });
    const startTime = Date.now();
    let currentStage = 0;
    let lastStageDetail = "กำลังเริ่มวิเคราะห์ข้อมูลนำเข้า";
    send({ type: "progress", stage: stages[0][0], detail: lastStageDetail, index: 0, total: stages.length });
    heartbeatTimer = setInterval(() => {
      if (closed) return;
      const [stage] = stages[Math.min(currentStage, stages.length - 1)];
      send({
        type: "heartbeat",
        stage,
        detail: `กำลังทำงานจริง: ${lastStageDetail}`,
        index: currentStage,
        total: stages.length,
      });
    }, 1500);

    try {
      const orchestrator = new Orchestrator({
        memory: sharedMemory,
        provider: llm_provider || settings.llm.provider,
        model: llm_model || settings.llm.model,
        temperature: settings.llm.temperature,
        tone: tone || "Formal Architect",
        deepReasoning: !!deepReasoning,
        personalContext: activeContext,
        onStageProgress: (stage, detail) => {
          if (closed) return;
          const index = stages.findIndex(([name]) => name === stage);
          if (index < 0) return;
          currentStage = index + 1;
          lastStageDetail = detail;
          send({
            type: "progress",
            stage,
            detail,
            index: currentStage,
            total: stages.length,
          });
        },
      });
      const state = await orchestrator.think(question);
      clearInterval(heartbeatTimer);
      if (closed) return;
      const totalTokens = state.token_usage?.total_tokens ?? 0;
      const usageAfter = user && totalTokens > 0 ? userStore.recordTokenUsage(user.id, totalTokens) : null;
      const data = {
        question: state.user_input, response: state.response, trace: state.trace, notes: state.notes,
        response_source: state.response_source,
        response_failure_reason: state.response_failure_reason,
        observations: state.observations, understanding: state.understanding, purpose: state.purpose,
        decision: state.decision, confidence: state.confidence, critique: state.critique,
        reflection: state.reflection, learning: state.learning, agency_checks: state.agency_checks,
        reasoning_graph: state.reasoning_graph, strategy_selection: state.strategy_selection,
        memory_traces: state.memory_traces, decision_scorecard: state.decision_scorecard,
        confidence_audit: state.confidence_audit, stakeholder_action_plan: state.stakeholder_action_plan,
        llm_provider: orchestrator.provider || "openai", llm_model: orchestrator.model || "gpt-4o-mini",
        execution_time_ms: Date.now() - startTime, token_usage: state.token_usage ?? null,
        usage: user && usageAfter ? { tier: userStore.getTierInfo(user.id).tier, tokens_used: usageAfter.tokens_used, tokens_remaining: usageAfter.tokens_remaining, monthly_quota: usageAfter.monthly_quota, percent_used: Math.round(usageAfter.percent_used * 10) / 10, reset_at: userStore.getTierInfo(user.id).reset_at } : null,
        start_time: new Date(startTime).toISOString(), end_time: new Date().toISOString(),
      };
      // Send text in chunks so the client can render the answer progressively.
      const words = String(state.response || "").match(/\S+\s*/g) || [];
      for (let i = 0; i < words.length; i += 3) {
        if (closed) return;
        send({ type: "delta", text: words.slice(i, i + 3).join("") });
      }
      send({ type: "result", data });
      res.end();
    } catch (error: any) {
      clearInterval(heartbeatTimer);
      if (!closed) {
        send({ type: "error", message: error?.message || "An internal error occurred." });
        res.end();
      }
    }
  });

  // Memory management endpoints
  app.get("/api/memory", (req, res) => {
    res.json(sharedMemory.getAllItems());
  });

  app.post("/api/memory", (req, res) => {
    const { content, layer, source } = req.body;
    if (!content) {
      res.status(400).json({ error: "Content is required." });
      return;
    }
    sharedMemory.remember({
      content,
      layer: layer || "project",
      source: source || "user_manual",
      confidence: 1.0,
      created_at: new Date().toISOString(),
    });
    res.json({ success: true, items: sharedMemory.getAllItems() });
  });

  app.delete("/api/memory", (req, res) => {
    const { content } = req.body;
    if (!content) {
      res.status(400).json({ error: "Content is required to delete memory." });
      return;
    }
    const success = sharedMemory.deleteItem(content);
    res.json({ success, items: sharedMemory.getAllItems() });
  });

  app.post("/api/memory/clear", (req, res) => {
    sharedMemory.clearMemory();
    res.json({ success: true, items: [] });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware loaded.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static files serving loaded.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
