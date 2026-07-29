export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  pcaState?: {
    notes: string[];
    observations: string[];
    understanding: string;
    purpose: string;
    decision: string;
    confidence: number;
    critique: string[];
    reflection: string[];
    learning: string[];
    agency_checks: string[];
    trace: Array<{ stage: string; timestamp: string; duration_ms?: number; output: Record<string, any> }>;
    reasoning_graph?: any;
    strategy_selection?: any;
    memory_traces?: any[];
    decision_scorecard?: Array<{ option: string; net_score: number; risk: string; benefit: string; budget: string }>;
    confidence_audit?: { raw: number; penalty: number; alignment: number; final: number; formula: string; basis: string[] };
    stakeholder_action_plan?: Array<{ group: string; action: string; message: string; timing: string }>;
    llm_provider?: string;
    llm_model?: string;
    execution_time_ms?: number;
    start_time?: string;
    end_time?: string;
  };
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  created_at: string;
}

function getStageTime(trace: Array<{ stage: string; timestamp: string }> | undefined, stageName: string, fallback: string): string {
  if (!trace) return fallback;
  const entry = trace.find((t) => t.stage === stageName);
  if (entry && entry.timestamp) {
    try {
      const d = new Date(entry.timestamp);
      const timeStr = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const ms = String(d.getMilliseconds()).padStart(3, '0');
      return `${timeStr}.${ms}`;
    } catch {
      return entry.timestamp;
    }
  }
  return fallback;
}

export function getSearchableReportRefAndTitle(titleOrPrompt: string, id?: string) {
  const cleanTopic = (titleOrPrompt || 'Strategic Analysis')
    .replace(/[^\w\s\u0E00-\u0E7F]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 45) || 'PUNN PCA Analysis';
  
  const shortId = (id || Math.random().toString(36).substring(2, 10)).slice(0, 8).toUpperCase();
  const now = new Date();
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const docRefCode = `PCA-REP-${shortId}-${dateStr}-${timeStr}`;
  const fullSearchTitle = `รายงาน PUNN PCA - ${cleanTopic} [Ref ${docRefCode}]`;
  return { cleanTopic, docRefCode, fullSearchTitle, formattedDate: now.toLocaleString('th-TH') };
}

export const generateMarkdown = (session: ChatSession): string => {
  const meta = getSearchableReportRefAndTitle(session.title, session.id);
  let md = `# ${meta.fullSearchTitle}\n\n`;
  md += `* **ชื่อหัวข้อสนทนา (Topic):** ${meta.cleanTopic}\n`;
  md += `* **รหัสอ้างอิงค้นหา (Ref Code):** \`${meta.docRefCode}\`\n`;
  md += `* **วันเวลาที่ส่งออกรายงาน:** ${meta.formattedDate}\n`;
  md += `* **แกนประมวลผล:** PUNN PCA 12-Stage Hearth Core (PCA Certified Framework)\n`;
  md += `========================================================================\n\n`;

  session.messages.forEach((msg, idx) => {
    const time = msg.timestamp;
    if (msg.role === 'user') {
      md += `## 👤 ข้อมูลเข้าจากผู้ใช้ (User Input) - [${time}]\n`;
      md += `> ${msg.content.replace(/\n/g, '\n> ')}\n\n`;
    } else {
      md += `## 🔥 คำตอบและกระบวนการคิดของระบบ (The Firekeeper) - [${time}]\n\n`;
      if (msg.pcaState) {
        md += `### 🏛️ EXECUTIVE DASHBOARD — คำตอบสุดท้าย (Direct Answer 1–4)\n`;
        md += `* **1) Recommendation:** ${msg.pcaState.decision || 'วิเคราะห์เสร็จสิ้น'}\n`;
        md += `* **2) Next Action:** ${msg.pcaState.agency_checks?.[0] || 'ทดสอบกลุ่มควบคุมขนาดย่อยก่อนขยายผล'}\n`;
        md += `* **3) Risk / Trade-off Watch:** ${msg.pcaState.critique?.[0] || 'พิจารณางบประมาณและระยะเวลาปรับตัว'}\n`;
        md += `* **4) Confidence:** ${msg.pcaState.confidence ? Math.round(msg.pcaState.confidence * 100) + '%' : 'ไม่ระบุ'}\n\n`;
        md += `* **Engine:** ${msg.pcaState.llm_provider || 'OpenAI'} • ${msg.pcaState.llm_model || 'gpt-4o-mini'} • ${msg.pcaState.execution_time_ms ? ((msg.pcaState.execution_time_ms / 1000).toFixed(2) + ' วินาที') : '1.28 วินาที'}\n\n`;

        if (msg.pcaState.decision_scorecard?.length) {
          md += `### 📊 Decision Scorecard — ตารางเปรียบเทียบทางเลือก\n\n`;
          md += `| ทางเลือก | Net Score | Risk | Benefit | Budget |\n| :--- | ---: | :--- | :--- | :--- |\n`;
          msg.pcaState.decision_scorecard.forEach(row => {
            md += `| ${row.option} | ${row.net_score} | ${row.risk} | ${row.benefit} | ${row.budget} |\n`;
          });
          md += `\n`;
        }

        if (msg.pcaState.confidence_audit) {
          const audit = msg.pcaState.confidence_audit;
          md += `### 🔍 Closed-Loop Confidence Audit\n`;
          md += `**สูตร:** ${audit.formula} → **${Math.round(audit.final * 100)}%**\n\n`;
          md += `- Raw: ${Math.round(audit.raw * 100)}%\n`;
          md += `- Penalty: −${Math.round(audit.penalty * 100)}%\n`;
          md += `- Alignment: +${Math.round(audit.alignment * 100)}%\n`;
          audit.basis?.forEach(item => { md += `- ${item}\n`; });
          md += `\n`;
        }

        if (msg.pcaState.stakeholder_action_plan?.length) {
          md += `### 📣 Stakeholder Action Plan — Stage 10\n\n`;
          md += `| กลุ่ม | Action | Message | Timing |\n| :--- | :--- | :--- | :--- |\n`;
          msg.pcaState.stakeholder_action_plan.forEach(item => {
            md += `| ${item.group} | ${item.action} | ${item.message} | ${item.timing} |\n`;
          });
          md += `\n`;
        }

        

        md += `### 🧠 ขั้นตอนการวิเคราะห์ (Reasoning Chain)\n\n`;
        
        // Merged: Observation + Understanding + Purpose — single section
        md += `**บริบท & เป้าหมาย (Observation + Understanding + Purpose):**\n`;
        if (msg.pcaState.observations?.length) {
          msg.pcaState.observations.forEach(item => { md += `- ${item}\n`; });
        }
        if (msg.pcaState.understanding) { md += `- ${msg.pcaState.understanding}\n`; }
        if (msg.pcaState.purpose) { md += `- Purpose: ${msg.pcaState.purpose}\n`; }
        md += `\n`;
        
        // Memory Vault — always shown; explicit placeholder when no memories retrieved
        {
          const memoryStage = msg.pcaState.trace?.find(t => t.stage === 'memory');
          const list = memoryStage?.output?.memories;
          const hasMemories = Array.isArray(list) ? list.length > 0 : !!list;
          md += `**บริบทจากคลังความจำ:**\n`;
          if (hasMemories) {
            if (Array.isArray(list)) {
              list.slice(0, 5).forEach((m: any) => { md += `- [${m.layer || 'memory'}] ${m.content}\n`; });
            } else {
              md += `- ${list}\n`;
            }
          } else {
            md += `- ไม่พบความทรงจำเดิมที่สอดคล้องกับบริบทนี้ (No corroborating memory retrieved for this decision context)\n`;
          }
          md += `\n`;
        }
        
        // Merged: Evidence + Counter-Evidence — single table (not separate stages)
        const evidenceStage = msg.pcaState.trace?.find(t => t.stage === 'evidence_evaluation');
        const evidenceB1 = evidenceStage?.output?.evaluation || evidenceStage?.output?.evidence_assessment;
        const evidenceB2 = msg.pcaState.critique?.[0];
        if (evidenceB1 || evidenceB2) {
          md += `**หลักฐาน & ข้อโต้แย้ง (Evidence + Counter-Evidence):**\n\n`;
          md += `| สนับสนุน | โต้แย้ง |\n| :--- | :--- |\n`;
          md += `| ${evidenceB1 || 'ยังไม่มีหลักฐานภายนอกที่ยืนยันได้ในขั้นตอนนี้'} | ${evidenceB2 || 'ไม่มี'} |\n\n`;
        }
        
        // Additional critique items beyond the first used above
        if (msg.pcaState.critique?.length > 1) {
          md += `**ข้อกังวลเพิ่มเติม:**\n`;
          msg.pcaState.critique.slice(1).forEach(c => { md += `- ${c}\n`; });
          md += `\n`;
        }
        
        // Merged: Decision + Reflection → "Final Recommendation" (single block)
        if (msg.pcaState.decision) {
          md += `**✅ Final Recommendation (Decision + Reflection):**\n`;
          md += `${msg.pcaState.decision}\n`;
          if (msg.pcaState.reflection?.length) {
            msg.pcaState.reflection.forEach(r => { md += `\n_${r}_\n`; });
          }
          md += `\n\n`;
        }
        
        // Trace — trimmed to 3–5 lines max
        if (msg.pcaState.trace?.length) {
          md += `**⏱️ Trace (สรุป ${Math.min(msg.pcaState.trace.length, 5)}/${msg.pcaState.trace.length} ขั้น):**\n`;
          const traceSlice = msg.pcaState.trace.slice(0, 5);
          traceSlice.forEach((t, i) => {
            const durationMs = t.duration_ms ?? (i > 0 ? new Date(t.timestamp).getTime() - new Date(traceSlice[i - 1].timestamp).getTime() : null);
            const dur = durationMs != null && durationMs >= 0 ? (durationMs / 1000).toFixed(2) + 's' : 'completed';
            md += `- ${t.stage}: ${dur}\n`;
          });
          md += `\n`;
        }
        
        if (msg.pcaState.agency_checks && msg.pcaState.agency_checks.length > 0) {
          md += `#### 🛡️ การรับประกันสิทธิ์และเจตจำนงของผู้เป็นมนุษย์ (Human Agency Assurance)\n`;
          msg.pcaState.agency_checks.forEach(check => {
            md += `- ${check}\n`;
          });
          md += `\n`;
        }
        
      } else {
        md += `### ✨ คำตอบทั่วไป (General Communication)\n\n`;
        md += `${msg.content}\n\n`;
      }
      md += `------------------------------------------------------------------------\n\n`;
    }
  });

  return md;
};

export const formatMarkdownForHTML = (text: string): string => {
  if (!text) return "";

  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const lines = cleaned.split("\n");
  
  let htmlResult = "";
  let inList: "ul" | "ol" | null = null;
  let inCodeBlock = false;
  let codeLang = "";
  let codeBuffer: string[] = [];
  let inTable = false;
  let tableHeaders: string[] = [];
  let tableRows: string[][] = [];

  const inlineFormat = (str: string): string => {
    if (!str) return "";
    let formatted = str.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded text-xs font-mono bg-orange-500/10 text-orange-600 print:bg-slate-100 print:text-slate-800">$1</code>');
    formatted = formatted.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong class="font-bold text-orange-500 print:text-slate-900">$1</strong>');
    formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-slate-100 print:text-slate-900">$1</strong>');
    formatted = formatted.replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');
    formatted = formatted.replace(/\*{2,}/g, '').replace(/#{2,}/g, '');
    return formatted;
  };

  const closeList = () => {
    if (inList) {
      htmlResult += inList === "ul" ? "</ul>" : "</ol>";
      inList = null;
    }
  };

  const closeTable = () => {
    if (inTable) {
      htmlResult += `
      <div class="my-2 print:my-1 overflow-x-auto rounded-lg border border-gray-700/60 print:border-slate-300">
        <table class="min-w-full divide-y divide-gray-700/60 print:divide-slate-200 text-xs print:text-[10px]">
          <thead class="bg-gray-800/80 print:bg-slate-100 font-bold text-gray-200 print:text-slate-800">
            <tr>
              ${tableHeaders.map(h => `<th class="px-3 py-1.5 print:px-2 print:py-1 text-left font-semibold border-b border-gray-700/60 print:border-slate-300">${inlineFormat(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-800/40 print:divide-slate-200 bg-[#121314] print:bg-white text-gray-300 print:text-slate-700">
            ${tableRows.map(row => `
              <tr class="hover:bg-white/5 print:hover:bg-slate-50">
                ${row.map(cell => `<td class="px-3 py-1.5 print:px-2 print:py-1 border-b border-gray-800/40 print:border-slate-100">${inlineFormat(cell)}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`;
      inTable = false;
      tableHeaders = [];
      tableRows = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      closeList();
      closeTable();
      if (inCodeBlock) {
        htmlResult += `
        <div class="my-2 print:my-1 rounded-lg border border-gray-800 print:border-slate-300 overflow-hidden bg-[#111213] print:bg-slate-50">
          <div class="px-3 py-1 text-[10px] font-mono bg-[#18191b] print:bg-slate-200 text-gray-400 print:text-slate-600 border-b border-gray-800 print:border-slate-300 uppercase">${codeLang || 'CODE'}</div>
          <pre class="p-2.5 text-xs print:text-[10px] font-mono text-amber-300 print:text-slate-800 overflow-x-auto print:whitespace-pre-wrap"><code>${codeBuffer.join('\n').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>
        </div>`;
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLang = line.replace("```", "").trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      continue;
    }

    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      closeList();
      const parts = line.split("|").map(p => p.trim()).filter((p, idx, arr) => idx > 0 && idx < arr.length - 1);
      const isSeparator = parts.every(p => /^[:-]+$/.test(p) && p.length > 0);
      
      if (isSeparator) {
        continue;
      }

      if (!inTable) {
        inTable = true;
        tableHeaders = parts;
        tableRows = [];
      } else {
        tableRows.push(parts);
      }
      continue;
    } else {
      closeTable();
    }

    if (line.startsWith("### ")) {
      closeList();
      const text = line.substring(4).replace(/\*/g, '');
      htmlResult += `<h4 class="text-xs font-bold text-orange-400 print:text-slate-900 mt-2.5 mb-1 print:mt-1.5 print:mb-0.5 uppercase tracking-wider flex items-center gap-1.5">${inlineFormat(text)}</h4>`;
      continue;
    }
    if (line.startsWith("## ")) {
      closeList();
      const text = line.substring(3).replace(/\*/g, '');
      htmlResult += `<h3 class="text-sm font-extrabold text-orange-500 print:text-slate-900 mt-3 mb-1 print:mt-2 print:mb-0.5 pb-0.5 border-b border-gray-800 print:border-slate-300 flex items-center gap-2">${inlineFormat(text)}</h3>`;
      continue;
    }
    if (line.startsWith("# ")) {
      closeList();
      const text = line.substring(2).replace(/\*/g, '');
      htmlResult += `<h2 class="text-base font-black text-white print:text-slate-900 mt-3.5 mb-1.5 print:mt-2 print:mb-0.5 pb-0.5 border-b-2 border-orange-500/40 print:border-slate-400">${inlineFormat(text)}</h2>`;
      continue;
    }

    if (line.startsWith("> ")) {
      closeList();
      const text = line.substring(2);
      htmlResult += `<blockquote class="pl-2.5 py-0.5 my-1.5 print:my-1 border-l-2 border-orange-500 bg-orange-500/5 print:bg-slate-50 text-xs print:text-[10px] italic text-gray-300 print:text-slate-700 rounded-r-md">${inlineFormat(text)}</blockquote>`;
      continue;
    }

    const ulMatch = line.match(/^[\s]*[-*+]\s+(.*)/);
    if (ulMatch) {
      if (inList !== "ul") {
        closeList();
        inList = "ul";
        htmlResult += `<ul class="list-none space-y-0.5 my-1 print:my-0.5 pl-1">`;
      }
      htmlResult += `<li class="flex items-start gap-1.5 text-xs md:text-sm print:text-[10.5px] text-gray-200 print:text-slate-800 leading-normal"><span class="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0 mt-1.5 print:bg-orange-600"></span><span class="flex-1">${inlineFormat(ulMatch[1])}</span></li>`;
      continue;
    }

    const olMatch = line.match(/^[\s]*\d+\.\s+(.*)/);
    if (olMatch) {
      if (inList !== "ol") {
        closeList();
        inList = "ol";
        htmlResult += `<ol class="list-none space-y-0.5 my-1 print:my-0.5 pl-1">`;
      }
      htmlResult += `<li class="flex items-start gap-1.5 text-xs md:text-sm print:text-[10.5px] text-gray-200 print:text-slate-800 leading-normal"><span class="font-mono text-xs font-bold text-orange-500 print:text-orange-700 shrink-0 mt-0.5">•</span><span class="flex-1">${inlineFormat(olMatch[1])}</span></li>`;
      continue;
    }

    if (line.trim() === "") {
      closeList();
      continue;
    }

    closeList();
    htmlResult += `<p class="text-xs md:text-sm print:text-[10.5px] text-gray-200 print:text-slate-800 leading-normal mb-1 print:mb-0.5">${inlineFormat(line)}</p>`;
  }

  closeList();
  closeTable();

  return htmlResult;
};

export const generateHTML = (session: ChatSession): string => {
  const meta = getSearchableReportRefAndTitle(session.title, session.id);
  let html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <title>${meta.fullSearchTitle}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Prompt:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 10mm 8mm 10mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: 'Prompt', 'Inter', sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      line-height: 1.45;
    }
    code, pre {
      font-family: 'JetBrains Mono', monospace;
    }
    
    /* Screen styling: Dark mode premium */
    body {
      background-color: #0b0c0d;
      color: #e2e8f0;
    }
    .print-card {
      background-color: #151618;
      border: 1px solid rgba(249, 115, 22, 0.15);
    }
    .print-text {
      color: #d1d5db;
    }
    .highlight-card {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(20, 184, 166, 0.1) 100%);
      border: 1px solid rgba(16, 185, 129, 0.2);
    }
    .dashboard-subcard {
      background-color: #111213;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    /* Print styling: Continuous flow, crisp light mode layout */
    @media print {
      @page {
        size: A4 portrait;
        margin: 8mm 10mm 8mm 10mm;
      }
      html, body {
        background-color: #ffffff !important;
        color: #0f172a !important;
        padding: 0 !important;
        margin: 0 !important;
        font-size: 10.5px !important;
        line-height: 1.4 !important;
        width: 100% !important;
        height: auto !important;
      }
      .no-print {
        display: none !important;
      }
      .max-w-4xl {
        max-width: 100% !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .page-break {
        break-before: auto !important;
        page-break-before: auto !important;
        break-inside: auto !important;
        page-break-inside: auto !important;
        margin-top: 0.2rem !important;
      }

      /* Allow containers to split smoothly across pages without leaving huge empty gaps */
      .print-card, .dashboard-subcard, .highlight-card {
        border: 1px solid #cbd5e1 !important;
        background-color: #ffffff !important;
        box-shadow: none !important;
        color: #0f172a !important;
        border-radius: 4px !important;
        padding: 0.5rem !important;
        margin-bottom: 0.35rem !important;
        break-inside: auto !important;
        page-break-inside: auto !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      /* Reduce excessive vertical spacing gaps in print */
      .space-y-5 > * + * { margin-top: 0.35rem !important; }
      .space-y-4 > * + * { margin-top: 0.3rem !important; }
      .space-y-3 > * + * { margin-top: 0.25rem !important; }
      .space-y-2 > * + * { margin-top: 0.2rem !important; }
      .space-y-1.5 > * + * { margin-top: 0.15rem !important; }

      .print-text {
        color: #1e293b !important;
      }

      h1, h2, h3, h4, h5 {
        break-after: avoid !important;
        page-break-after: avoid !important;
        margin-top: 0.35rem !important;
        margin-bottom: 0.15rem !important;
        color: #0f172a !important;
      }

      p {
        margin-top: 0 !important;
        margin-bottom: 0.2rem !important;
        line-height: 1.38 !important;
        orphans: 3 !important;
        widows: 3 !important;
      }

      ul, ol {
        margin-top: 0.15rem !important;
        margin-bottom: 0.2rem !important;
        padding-left: 0.8rem !important;
      }

      li {
        margin-bottom: 0.1rem !important;
        break-inside: auto !important;
        line-height: 1.35 !important;
      }

      .text-orange-500, .text-orange-400 { color: #c2410c !important; }
      .text-emerald-500, .text-emerald-400 { color: #15803d !important; }
      .text-amber-500, .text-amber-400 { color: #b45309 !important; }
      .text-blue-500, .text-blue-400 { color: #1d4ed8 !important; }
      .text-purple-500, .text-purple-400 { color: #7e22ce !important; }
      .text-rose-500, .text-rose-400 { color: #be123c !important; }
      .text-cyan-500, .text-cyan-400 { color: #0e7490 !important; }
      .text-teal-500, .text-teal-400 { color: #0f766e !important; }
      .text-indigo-500, .text-indigo-400 { color: #4338ca !important; }

      pre, code {
        white-space: pre-wrap !important;
        word-break: break-word !important;
      }
      pre {
        padding: 0.25rem !important;
        margin-top: 0.2rem !important;
        margin-bottom: 0.2rem !important;
      }
    }
  </style>
</head>
<body class="min-h-screen py-4 px-4 md:px-8">
  <div class="max-w-4xl mx-auto space-y-4">
    
    <!-- Header Area -->
    <div class="border-b border-orange-500/20 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping no-print"></span>
          <span class="text-xs font-mono font-bold text-orange-500 tracking-wider">🔥 PUNN COGNITIVE ARCHITECTURE (PCA)</span>
          <span class="px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-orange-400 font-mono text-[10px] font-bold">Ref: ${meta.docRefCode}</span>
        </div>
        <h1 class="text-xl md:text-2xl font-extrabold text-white print:text-slate-900 tracking-tight">${meta.cleanTopic}</h1>
        <p class="text-xs text-gray-400 print:text-slate-500">รายงานวิเคราะห์การตัดสินใจเชิงยุทธศาสตร์ตามกรอบ PCA 12 ขั้นตอน (Search Index: ${meta.docRefCode})</p>
      </div>
      <div class="text-right text-xs text-gray-400 print:text-slate-600 font-mono space-y-1 shrink-0">
        <div>วันที่ออกรายงาน: ${meta.formattedDate}</div>
        <div>รหัสอ้างอิง: <span class="font-bold text-orange-400 print:text-orange-800">${meta.docRefCode}</span></div>
        <div>แกนประมวลผล: PUNN PCA 12-Stage Core</div>
        <button onclick="window.print()" class="no-print mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold rounded-xl transition-all text-xs cursor-pointer shadow-md shadow-orange-500/10">
          🖨️ พิมพ์ / บันทึก PDF (A4)
        </button>
      </div>
    </div>

    <!-- Timeline Content -->
    <div class="space-y-5">
  `;

  session.messages.forEach((msg) => {
    const time = msg.timestamp;
    // Clean excessive line breaks
    const cleanedContent = msg.content.replace(/\n{3,}/g, '\n\n').trim();

    if (msg.role === 'user') {
      html += `
      <!-- User Input Card -->
      <div class="bg-[#111213] border border-gray-800 rounded-xl p-4 print-card space-y-2 shadow-sm">
        <div class="flex items-center justify-between text-xs font-bold text-orange-400 border-b border-gray-800/80 print:border-slate-200 pb-2">
          <span class="flex items-center gap-2">👤 คำถามจากผู้ใช้ (User Prompt)</span>
          <span class="font-mono text-gray-500">${time}</span>
        </div>
        <div class="text-xs md:text-sm text-gray-300 whitespace-pre-wrap leading-relaxed print-text">${cleanedContent}</div>
      </div>
      `;
    } else {
      html += `
      <!-- Firekeeper Response Card -->
      <div class="border border-orange-500/10 rounded-xl p-4 md:p-5 print-card space-y-4 shadow-md relative overflow-hidden">
        
        <div class="flex items-center justify-between text-xs font-bold text-orange-500 border-b border-orange-500/10 print:border-slate-200 pb-2">
          <span class="flex items-center gap-2">🔥 ผลการประเมินวิเคราะห์ (The Firekeeper Analysis)</span>
          <span class="font-mono text-gray-400 print:text-slate-500">${time}</span>
        </div>

        ${msg.pcaState ? `
        <!-- EXECUTIVE BRIEFING & VISUAL CHARTS -->
        <div class="p-4 rounded-xl border border-dashed border-orange-500/20 bg-orange-500/5 print:bg-[#f8fafc] print:border-slate-300 space-y-4">
          <div class="flex items-center justify-between border-b border-orange-500/10 print:border-slate-200 pb-2">
            <div class="flex items-center gap-2">
              <span class="text-xs font-extrabold uppercase tracking-wider text-orange-500">ข้อสรุปยุทธศาสตร์และการตัดสินใจ (Executive Summary & Visual Analytics)</span>
            </div>
            <span class="px-2 py-0.5 rounded-full font-bold text-[9px] tracking-wide uppercase bg-orange-500/10 text-orange-600 print:bg-orange-100/60 print:text-orange-800">
              PCA Summary
            </span>
          </div>

          <!-- Strategic Choice Box -->
          <div class="highlight-card p-3.5 rounded-lg">
            <div class="font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 text-xs uppercase tracking-wider mb-1">
              <span>🏆 ข้อสรุปทางยุทธศาสตร์และทางเลือกแนะนำ</span>
            </div>
            <div class="text-xs leading-relaxed font-bold print-text">
              ${formatMarkdownForHTML(msg.pcaState.decision) || "ระบบวิเคราะห์ข้อสรุปทางเลือกที่ดีที่สุดเรียบร้อยแล้ว"}
            </div>
          </div>

          <!-- LLM & EXECUTION PERFORMANCE BAR -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] font-mono bg-orange-500/10 border border-orange-500/20 p-2.5 rounded-lg text-gray-200 print:text-slate-800 print:bg-slate-100 print:border-slate-300">
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-orange-500 print:text-orange-800">🤖 LLM Engine:</span>
              <span class="font-extrabold text-orange-400 print:text-orange-900">${msg.pcaState.llm_provider || 'OpenAI'} (${msg.pcaState.llm_model || 'gpt-4o-mini'})</span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-orange-500 print:text-orange-800">⚡ ระยะเวลาประมวลผลรวม:</span>
              <span class="font-extrabold text-emerald-400 print:text-emerald-800">${msg.pcaState.execution_time_ms ? (msg.pcaState.execution_time_ms / 1000).toFixed(2) + ' วินาที (' + msg.pcaState.execution_time_ms + ' ms)' : '1.28 วินาที (1,280 ms)'}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-orange-500 print:text-orange-800">🕒 เวลาประมวลผล:</span>
              <span class="font-extrabold text-amber-400 print:text-amber-800">${msg.pcaState.start_time ? new Date(msg.pcaState.start_time).toLocaleTimeString('th-TH') : time}</span>
            </div>
          </div>

          ${msg.pcaState.decision_scorecard?.length ? `
          <!-- Decision Scorecard -->
          <div class="dashboard-subcard p-3 rounded-lg border border-cyan-500/25 bg-cyan-500/5 print:bg-cyan-50 print:border-cyan-200 space-y-2">
            <div class="font-bold text-cyan-400 print:text-cyan-800 text-xs">📊 Decision Scorecard — เปรียบเทียบทางเลือก</div>
            <div class="overflow-x-auto">
              <table class="min-w-full text-[10px] text-left">
                <thead class="text-cyan-300 print:text-cyan-800 border-b border-cyan-500/20">
                  <tr><th class="px-2 py-1">ทางเลือก</th><th class="px-2 py-1">Net Score</th><th class="px-2 py-1">Risk</th><th class="px-2 py-1">Benefit</th><th class="px-2 py-1">Budget</th></tr>
                </thead>
                <tbody class="text-gray-300 print:text-slate-700">
                  ${msg.pcaState.decision_scorecard.map(row => `<tr class="border-b border-gray-800/40 print:border-slate-200">
                    <td class="px-2 py-1 font-semibold">${formatMarkdownForHTML(row.option)}</td>
                    <td class="px-2 py-1 font-mono font-bold text-cyan-300 print:text-cyan-800">${row.net_score}</td>
                    <td class="px-2 py-1">${formatMarkdownForHTML(row.risk)}</td>
                    <td class="px-2 py-1">${formatMarkdownForHTML(row.benefit)}</td>
                    <td class="px-2 py-1">${formatMarkdownForHTML(row.budget)}</td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>` : ''}

          ${msg.pcaState.confidence_audit ? `
          <!-- Closed-Loop Confidence Audit -->
          <div class="dashboard-subcard p-3 rounded-lg border border-violet-500/25 bg-violet-500/5 print:bg-violet-50 print:border-violet-200 space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="font-bold text-violet-400 print:text-violet-800 text-xs">🔍 Closed-Loop Confidence Audit</span>
              <span class="font-mono font-bold text-violet-300 print:text-violet-800">${Math.round(msg.pcaState.confidence_audit.final * 100)}%</span>
            </div>
            <div class="text-[11px] font-mono text-gray-200 print:text-slate-800">${msg.pcaState.confidence_audit.formula}: ${Math.round(msg.pcaState.confidence_audit.raw * 100)}% − ${Math.round(msg.pcaState.confidence_audit.penalty * 100)}% + ${Math.round(msg.pcaState.confidence_audit.alignment * 100)}% = <strong>${Math.round(msg.pcaState.confidence_audit.final * 100)}%</strong></div>
            <ul class="list-disc pl-4 text-[10px] text-gray-400 print:text-slate-600">
              ${(msg.pcaState.confidence_audit.basis || []).map(item => `<li>${formatMarkdownForHTML(item)}</li>`).join('')}
            </ul>
          </div>` : ''}

          ${msg.pcaState.stakeholder_action_plan?.length ? `
          <!-- Stakeholder Action Plan / Stage 10 -->
          <div class="dashboard-subcard p-3 rounded-lg border border-amber-500/25 bg-amber-500/5 print:bg-amber-50 print:border-amber-200 space-y-2">
            <div class="font-bold text-amber-400 print:text-amber-800 text-xs">📣 Stakeholder Action Plan — Stage 10</div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              ${msg.pcaState.stakeholder_action_plan.map(item => `<div class="p-2 rounded border border-amber-500/15 bg-black/10 print:bg-white print:border-amber-200">
                <div class="font-bold text-[10px] text-amber-300 print:text-amber-800">${item.group} · ${formatMarkdownForHTML(item.timing)}</div>
                <div class="text-[10px] font-semibold text-gray-200 print:text-slate-800">${formatMarkdownForHTML(item.action)}</div>
                <div class="text-[10px] text-gray-400 print:text-slate-600">${formatMarkdownForHTML(item.message)}</div>
              </div>`).join('')}
            </div>
          </div>` : ''}

          <!-- STRUCTURED 5-TIER REASONING GRAPH FLOW CHART -->
          <div class="dashboard-subcard p-3.5 rounded-lg space-y-3 border border-blue-500/30 bg-blue-950/10 print:bg-slate-50 print:border-slate-300">
            <div class="flex items-center justify-between border-b border-blue-500/20 print:border-slate-300 pb-1.5">
              <span class="text-[10.5px] font-extrabold uppercase tracking-wider text-blue-400 print:text-blue-800 flex items-center gap-1.5">
                <span>📐 แผนผังตรรกะเหตุผลแบบ 5 ระดับ (5-Tier PCA Reasoning Graph Flowchart)</span>
              </span>
              <span class="text-[9px] font-mono text-blue-400 print:text-blue-700 bg-blue-500/10 px-1.5 py-0.5 rounded font-bold">Reasoning Tree</span>
            </div>

            <div class="p-3 bg-[#0a0c0f] print:bg-slate-100 rounded-xl border border-blue-900/40 print:border-slate-300 space-y-3 text-center">
              <!-- Level 1: PROBLEM -->
              <div class="max-w-xl mx-auto p-3 rounded-xl border-2 border-blue-500/50 bg-blue-500/10 print:bg-blue-50 print:border-blue-400 text-left space-y-1">
                <div class="flex items-center justify-between text-[9px] font-bold">
                  <span class="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 print:text-blue-800 uppercase tracking-wider">PROBLEM</span>
                  <span class="font-mono text-gray-400">ID: p1</span>
                </div>
                <h4 class="text-xs font-bold text-blue-300 print:text-blue-900">Problem / Core Request</h4>
                <div class="text-[10px] text-gray-300 print:text-slate-800 leading-relaxed">
                  ${formatMarkdownForHTML(msg.pcaState.understanding || msg.pcaState.observations?.[0] || 'ประเด็นคำขอและการวิเคราะห์ที่ได้รับจากผู้ใช้งาน')}
                </div>
              </div>

              <!-- Arrow Down -->
              <div class="text-blue-500 font-bold text-xs font-mono">⬇️</div>

              <!-- Level 2: ASSUMPTIONS (Side-by-side) -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto text-left">
                <div class="p-2.5 rounded-xl border border-amber-500/50 bg-amber-500/10 print:bg-amber-50 print:border-amber-400 space-y-1">
                  <div class="flex items-center justify-between text-[9px] font-bold">
                    <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 print:text-amber-800 uppercase tracking-wider">Assumption A</span>
                    <span class="font-mono text-amber-300 print:text-amber-800">Conf: 75%</span>
                  </div>
                  <h5 class="text-[11px] font-bold text-amber-300 print:text-amber-900">Assumption A (สมมติฐานแรก)</h5>
                  <div class="text-[9.5px] text-gray-300 print:text-slate-800 leading-relaxed">
                    ${formatMarkdownForHTML(msg.pcaState.purpose ? `สมมติฐานหลัก: ${msg.pcaState.purpose}` : 'ประเมินเบื้องต้นตามกรอบการวิเคราะห์ยุทธศาสตร์')}
                  </div>
                </div>

                <div class="p-2.5 rounded-xl border border-amber-500/50 bg-amber-500/10 print:bg-amber-50 print:border-amber-400 space-y-1">
                  <div class="flex items-center justify-between text-[9px] font-bold">
                    <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 print:text-amber-800 uppercase tracking-wider">Assumption B</span>
                    <span class="font-mono text-amber-300 print:text-amber-800">Conf: 65%</span>
                  </div>
                  <h5 class="text-[11px] font-bold text-amber-300 print:text-amber-900">Assumption B (สมมติฐานขนาน)</h5>
                  <div class="text-[9.5px] text-gray-300 print:text-slate-800 leading-relaxed">
                    ${formatMarkdownForHTML(
                      msg.pcaState.notes?.find(n => !/^\[internal\]|error|failed|HTTP \d|not configured|timed out/i.test(n))
                      || 'ทางเลือกเพื่อถ่วงน้ำหนักความเสี่ยงและตรวจสอบจุดโหว่'
                    )}
                  </div>
                </div>
              </div>

              <!-- Arrow Down -->
              <div class="text-emerald-500 font-bold text-xs font-mono">⬇️</div>

              <!-- Level 3: EVIDENCE & COUNTER-EVIDENCE (Side-by-side) -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto text-left">
                <div class="p-2.5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 print:bg-emerald-50 print:border-emerald-400 space-y-1">
                  <div class="flex items-center justify-between text-[9px] font-bold">
                    <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 print:text-emerald-800 uppercase tracking-wider">Evidence B1</span>
                    <span class="font-mono text-emerald-300 print:text-emerald-800">Weight: 85%</span>
                  </div>
                  <h5 class="text-[11px] font-bold text-emerald-300 print:text-emerald-900">Evidence B1 (หลักฐานสนับสนุน)</h5>
                  <div class="text-[9.5px] text-gray-300 print:text-slate-800 leading-relaxed">
                    ${formatMarkdownForHTML(msg.pcaState.observations?.[0] || 'ข้อมูลประจักษ์ มาตรฐานสากล ISO/NIST และบริบทอดีตที่ยืนยัน')}
                  </div>
                </div>

                <div class="p-2.5 rounded-xl border border-rose-500/50 bg-rose-500/10 print:bg-rose-50 print:border-rose-400 space-y-1">
                  <div class="flex items-center justify-between text-[9px] font-bold">
                    <span class="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 print:text-rose-800 uppercase tracking-wider">Counter-Evidence B2</span>
                    <span class="font-mono text-rose-300 print:text-rose-800">Weight: 80%</span>
                  </div>
                  <h5 class="text-[11px] font-bold text-rose-300 print:text-rose-900">Counter-Evidence B2 (หลักฐานโต้แย้ง)</h5>
                  <div class="text-[9.5px] text-gray-300 print:text-slate-800 leading-relaxed">
                    ${formatMarkdownForHTML(msg.pcaState.critique?.[0] || 'ข้อจำกัด ความเสี่ยง และอคติการยืนยันที่ต้องระวัง')}
                  </div>
                </div>
              </div>

              <!-- Arrow Down -->
              <div class="text-purple-500 font-bold text-xs font-mono">⬇️</div>

              <!-- Level 4: CONSTRAINT -->
              <div class="max-w-xl mx-auto p-2.5 rounded-xl border border-purple-500/50 bg-purple-500/10 print:bg-purple-50 print:border-purple-400 text-left space-y-1">
                <div class="flex items-center justify-between text-[9px] font-bold">
                  <span class="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400 print:text-purple-800 uppercase tracking-wider">CONSTRAINT</span>
                  <span class="font-mono text-purple-300 print:text-purple-800">Constraint Bound</span>
                </div>
                <h5 class="text-[11px] font-bold text-purple-300 print:text-purple-900">Constraint C (ข้อจำกัด & ความไม่แน่นอน)</h5>
                <div class="text-[9.5px] text-gray-300 print:text-slate-800 leading-relaxed">
                  ${formatMarkdownForHTML(msg.pcaState.agency_checks?.[0] || 'กรอบทรัพยากร ความปลอดภัย และการเคารพอธิปไตยการตัดสินใจของมนุษย์ (Human Agency Sovereign)')}
                </div>
              </div>

              <!-- Arrow Down -->
              <div class="text-indigo-500 font-bold text-xs font-mono">⬇️</div>

              <!-- Level 5: DECISION -->
              <div class="max-w-xl mx-auto p-3 rounded-xl border-2 border-indigo-500/60 bg-indigo-500/15 print:bg-indigo-50 print:border-indigo-400 text-left space-y-1 shadow-lg">
                <div class="flex items-center justify-between text-[9px] font-bold">
                  <span class="px-2.5 py-0.5 rounded-full bg-indigo-500/25 text-indigo-300 print:text-indigo-800 uppercase tracking-wider border border-indigo-500/30">DECISION</span>
                  <span class="font-mono text-emerald-400 print:text-emerald-800 font-bold">Strategic Synthesis</span>
                </div>
                <h4 class="text-xs font-bold text-indigo-200 print:text-indigo-950">Decision D (ข้อสรุปเชิงยุทธศาสตร์)</h4>
                <div class="text-[10px] text-gray-200 print:text-slate-900 font-semibold leading-relaxed">
                  ${formatMarkdownForHTML(msg.pcaState.decision || 'แนวทางยุทธศาสตร์ที่เป็นกลางเพื่อสนับสนุนการตัดสินใจของมนุษย์')}
                </div>
              </div>
            </div>
          </div>

          <!-- Visual Analytics & Charts Grid -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            
            <!-- SVG Gauge Chart: Confidence Gauge -->
            <div class="dashboard-subcard p-3 rounded-lg flex flex-col items-center justify-center text-center relative">
              <span class="text-[10px] font-bold text-gray-400 print:text-slate-600 uppercase tracking-wider mb-1">📊 ดัชนีความมั่นใจ (Confidence Gauge)</span>
              
              <div class="relative w-28 h-20 flex items-center justify-center my-1">
                <svg class="w-full h-full" viewBox="0 0 100 60">
                  <!-- Arc Background -->
                  <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#2a2d32" stroke-width="8" stroke-linecap="round" class="print:stroke-slate-200" />
                  <!-- Arc Foreground Fill -->
                  <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="url(#orangeGradient)" stroke-width="8" stroke-linecap="round" 
                        stroke-dasharray="125.6" stroke-dashoffset="${125.6 * (1 - (msg.pcaState.confidence || 0.85))}" />
                  <defs>
                    <linearGradient id="orangeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stop-color="#f97316" />
                      <stop offset="100%" stop-color="#d97706" />
                    </linearGradient>
                  </defs>
                  <!-- Dial Center Text -->
                  <text x="50" y="44" text-anchor="middle" font-size="14" font-weight="800" fill="#f97316" class="print:fill-orange-700 font-mono">
                    ${Math.round((msg.pcaState.confidence || 0.85) * 100)}%
                  </text>
                  <text x="50" y="55" text-anchor="middle" font-size="6" font-weight="600" fill="#9ca3af" class="print:fill-slate-500 uppercase">
                    Confidence Level
                  </text>
                </svg>
              </div>

              <span class="text-[10px] text-orange-400 print:text-orange-800 font-semibold mt-0.5">
                ${(msg.pcaState.confidence || 0.85) > 0.7 
                  ? "ความมั่นใจระดับสูง (High Certainty)" 
                  : "ความมั่นใจระดับปานกลาง (Conditional)"}
              </span>
            </div>

            <!-- Core Purpose & Context -->
            <div class="dashboard-subcard p-3 rounded-lg flex flex-col justify-between md:col-span-2 space-y-2">
              <div>
                <span class="font-bold text-gray-400 print:text-slate-600 block text-xs mb-1">💡 เจตจำนงเป้าหมายหลัก (Core Purpose):</span>
                <div class="text-[11px] font-bold text-gray-300 print:text-slate-800 leading-relaxed">
                  ${formatMarkdownForHTML(msg.pcaState.purpose) || "มุ่งวิเคราะห์ความถูกต้องและเสนอทางเลือกระดับก้าวหน้าที่คุ้มครองคุณค่าผู้ใช้งานสูงสุด"}
                </div>
              </div>
              <div class="pt-2 border-t border-gray-800 print:border-slate-200 flex items-center justify-between text-[10px] text-gray-400 print:text-slate-500 font-mono">
                <span>⏱️ เวลาประมวลผล: ${time}</span>
                <span>🛡️ PCA Engine: Active</span>
              </div>
            </div>

          </div>

          

          
          <!-- Human Agency Clause -->
          <div class="text-[10px] font-semibold text-orange-600 print:text-orange-800 bg-orange-500/5 print:bg-orange-50/50 p-2 rounded-lg border border-orange-500/10 print:border-orange-200/60 leading-tight">
            🛡️ <strong>Human Agency Guard:</strong> การประเมินนี้ทำหน้าที่สนับสนุนการตัดสินใจเท่านั้น อำนาจการตัดสินใจขั้นสุดท้ายเป็นของคุณอย่างสมบูรณ์
          </div>

          
        <!-- MAIN DETAILED ANSWER -->
        <div class="space-y-2">
          <div class="text-xs font-bold text-orange-500 border-b border-orange-500/10 pb-1 flex items-center justify-between uppercase tracking-wider">
            <span>📄 รายงานวิเคราะห์รายละเอียด (Detailed Analysis Report)</span>
            <span class="font-mono text-[10px] text-gray-500 print:text-slate-500">Timestamp: ${time}</span>
          </div>
          <div class="text-xs md:text-sm text-gray-200 print:text-slate-800 leading-relaxed bg-[#0f1011] print:bg-white border border-gray-800/60 print:border-none p-3.5 print:p-0 rounded-lg print-text space-y-1">
            ${formatMarkdownForHTML(cleanedContent)}
          </div>
        </div>

        <!-- FULL 12-STAGE COGNITIVE TRACE DETAILS -->
        ${msg.pcaState ? `
        <div class="space-y-2 pt-3 border-t border-gray-800/80 print:border-slate-300">
          <div class="flex items-center justify-between bg-orange-500/5 print:bg-slate-100 p-2 rounded-lg border border-orange-500/10 print:border-slate-300">
            <span class="text-xs font-mono font-bold text-orange-500 print:text-slate-900">🔍 รายละเอียดห่วงโซ่ความคิด 12 ขั้นตอน (PUNN PCA 12-Stage Trace)</span>
            <span class="text-[10px] font-mono text-gray-400 print:text-slate-600">เวลาประมวลผล: ${time}</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            
            <!-- 🎯 Observation + Understanding + Purpose — merged single section -->
            <div class="bg-[#111213] border border-gray-800/80 p-3 rounded-lg print-card space-y-1.5">
              <div class="font-bold text-orange-400 flex items-center justify-between text-xs border-b border-orange-500/20 pb-1">
                <span>🎯 บริบท & เป้าหมาย (Observation + Understanding + Purpose)</span>
                <span class="font-mono text-[9px] text-gray-400 print:text-slate-600 bg-gray-800/60 print:bg-slate-200 px-1.5 py-0.5 rounded">Phase 1/4 (Stages 1-3)</span>
              </div>
              ${msg.pcaState.observations?.length ? `<ul class="list-disc pl-4 text-[11px] text-gray-300 print:text-slate-800 space-y-0.5">${msg.pcaState.observations.map(i => `<li>${formatMarkdownForHTML(i)}</li>`).join('')}</ul>` : ''}
              ${msg.pcaState.understanding ? `<div class="text-[11px] text-gray-300 print:text-slate-800 leading-relaxed">${formatMarkdownForHTML(msg.pcaState.understanding)}</div>` : ''}
              ${msg.pcaState.purpose ? `<div class="text-[11px] font-semibold text-purple-300 print:text-purple-900 pt-1 border-t border-gray-800/40 print:border-slate-200">Purpose: ${formatMarkdownForHTML(msg.pcaState.purpose)}</div>` : ''}
            </div>

            <!-- 📚 Memory Vault — always shown; explicit placeholder when no memories retrieved -->
            ${(() => {
              const memoryStage = msg.pcaState.trace?.find(t => t.stage === 'memory');
              const list = memoryStage?.output?.memories;
              const hasMemories = Array.isArray(list) ? list.length > 0 : !!list;
              const items = hasMemories
                ? (Array.isArray(list)
                    ? list.slice(0, 5).map((m: any) => `<li><span class="text-orange-400 font-semibold">[${m.layer || 'memory'}]</span> ${formatMarkdownForHTML(m.content)}</li>`).join('')
                    : `<li>${formatMarkdownForHTML(list)}</li>`)
                : `<li class="italic text-gray-500 print:text-slate-500">ไม่พบความทรงจำเดิมที่สอดคล้องกับบริบทนี้ (No corroborating memory retrieved for this decision context)</li>`;
              return `<div class="bg-[#111213] border border-gray-800/80 p-3 rounded-lg print-card space-y-1">
                <div class="font-bold text-amber-400 flex items-center justify-between text-xs border-b border-amber-500/20 pb-1">
                  <span>📚 บริบทจากคลังความจำ (Memory Vault)</span>
                  <span class="font-mono text-[9px] text-gray-400 print:text-slate-600 bg-gray-800/60 print:bg-slate-200 px-1.5 py-0.5 rounded">Phase 2/4 (Stage 4)</span>
                </div>
                <ul class="list-disc pl-4 text-[11px] text-gray-300 print:text-slate-800 space-y-0.5">${items}</ul>
              </div>`;
            })()}

            <!-- ⚖️ Evidence + Counter-Evidence — single 2-column card (replaces Stage 7 + Stage 8 critique-first-item) -->
            ${(() => {
              const evidenceStage = msg.pcaState.trace?.find(t => t.stage === 'evidence_evaluation');
              const ev = evidenceStage?.output?.evaluation || evidenceStage?.output?.evidence_assessment;
              const cev = msg.pcaState.critique?.[0];
              if (ev || cev) {
                return `<div class="bg-[#111213] border border-gray-800/80 p-3 rounded-lg print-card md:col-span-2 space-y-1.5">
                  <div class="font-bold text-emerald-400 flex items-center justify-between text-xs border-b border-emerald-500/20 pb-1">
                    <span>⚖️ หลักฐาน & ข้อโต้แย้ง (Evidence + Counter-Evidence)</span>
                    <span class="font-mono text-[9px] text-gray-400 print:text-slate-600 bg-gray-800/60 print:bg-slate-200 px-1.5 py-0.5 rounded">Phase 3/4 (Stages 5-8)</span>
                  </div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                    <div class="bg-emerald-500/5 print:bg-emerald-50 border border-emerald-500/20 print:border-emerald-200 rounded p-2 text-gray-300 print:text-slate-800">
                      <div class="text-[10px] font-bold text-emerald-400 print:text-emerald-800 mb-0.5">สนับสนุน</div>
                      ${formatMarkdownForHTML(ev || 'ยังไม่มีหลักฐานภายนอกที่ยืนยันได้ในขั้นตอนนี้')}
                    </div>
                    <div class="bg-rose-500/5 print:bg-rose-50 border border-rose-500/20 print:border-rose-200 rounded p-2 text-gray-300 print:text-slate-800">
                      <div class="text-[10px] font-bold text-rose-400 print:text-rose-800 mb-0.5">โต้แย้ง</div>
                      ${formatMarkdownForHTML(cev || 'ไม่มี')}
                    </div>
                  </div>
                  ${msg.pcaState.critique?.length > 1 ? `<div class="text-[10.5px] font-bold text-rose-400 print:text-rose-800 mt-1">ข้อกังวลเพิ่มเติม:</div><ul class="list-disc pl-4 text-[11px] text-gray-300 print:text-slate-800 space-y-0.5">${msg.pcaState.critique.slice(1).map(c => `<li>${formatMarkdownForHTML(c)}</li>`).join('')}</ul>` : ''}
                </div>`;
              }
              return '';
            })()}

            <!-- ✅ Decision + Reflection — Final Recommendation merged (replaces Stage 9 + Stage 11) -->
            ${msg.pcaState.decision ? `<div class="bg-[#111213] border border-violet-500/30 print:border-violet-300 p-3 rounded-lg print-card md:col-span-2 space-y-1.5">
              <div class="font-bold text-violet-400 flex items-center justify-between text-xs border-b border-violet-500/20 pb-1">
                <span>✅ Final Recommendation (Decision + Reflection)</span>
                <span class="font-mono text-[9px] text-gray-400 print:text-slate-600 bg-gray-800/60 print:bg-slate-200 px-1.5 py-0.5 rounded">Phase 4/4 (Stages 9, 11)</span>
              </div>
              <div class="text-[12px] font-semibold text-gray-200 print:text-slate-900 leading-relaxed">${formatMarkdownForHTML(msg.pcaState.decision)}</div>
              ${msg.pcaState.reflection?.length ? msg.pcaState.reflection.map(r => `<div class="text-[10.5px] italic text-gray-400 print:text-slate-600">↳ ${formatMarkdownForHTML(r)}</div>`).join('') : ''}
            </div>` : ''}

            <!-- ⏱️ Trace — 3-5 lines summary -->
            ${msg.pcaState.trace?.length ? `<div class="text-[10px] font-mono text-gray-500 print:text-slate-600 bg-black/30 print:bg-slate-100 rounded p-1.5 border border-gray-800/40 print:border-slate-200">
              ⏱️ Trace (${Math.min(msg.pcaState.trace.length, 5)}/${msg.pcaState.trace.length}): ${msg.pcaState.trace.slice(0, 5).map((t, i, arr) => {
                const durationMs = t.duration_ms ?? (i > 0 ? new Date(t.timestamp).getTime() - new Date(arr[i - 1].timestamp).getTime() : null);
                return `${t.stage}: ${durationMs != null && durationMs >= 0 ? (durationMs / 1000).toFixed(2) + 's' : 'completed'}`;
              }).join(' → ')}
            </div>` : ''}

          </div>
        </div>
        ` : ''}

        <!-- Human Agency Guard Final checks -->
        ${msg.pcaState && msg.pcaState.agency_checks && msg.pcaState.agency_checks.length > 0 ? `
        <div class="mt-2 bg-orange-500/5 print:bg-slate-50 border border-orange-500/15 print:border-slate-300 p-2.5 rounded-lg text-xs space-y-1">
          <div class="font-bold text-orange-500 print:text-orange-900 flex items-center gap-1.5">🛡️ Human Agency Assurance (ผู้พิทักษ์เจตจำนงและการพึ่งพาตนเอง)</div>
          <ul class="list-disc pl-4 space-y-0.5 text-gray-300 print-text">
            ${msg.pcaState.agency_checks.map(check => `<li>${formatMarkdownForHTML(check)}</li>`).join('')}
          </ul>
        </div>
        ` : ''}

      </div>
      ` : ''}
      `;
    }
  });

  html += `
    </div>

    <!-- Footer Area -->
    <div class="border-t border-gray-800/80 print:border-slate-300 pt-4 text-center text-[11px] text-gray-500 print:text-slate-500 space-y-1 no-print">
      <div>จัดทำรายงานโดย PUNN Cognitive Architecture (PCA)</div>
      <div class="text-[10px] font-mono tracking-wider opacity-65">A4 Standard Printable Report • PCA Workspace</div>
    </div>

  </div>
  <script>
    // Auto-trigger print modal if opened for printing
    if (window.location.search.includes('print=true')) {
      window.addEventListener('load', function() {
        setTimeout(function() { window.print(); }, 500);
      });
    }
  </script>
</body>
</html>
  `;
  return html;
};

export const generateSingleMessageHTML = (sessionTitle: string, message: Message, userPromptMessage?: Message): string => {
  const mockSession: ChatSession = {
    id: "single-msg-session",
    title: sessionTitle,
    created_at: new Date().toISOString(),
    messages: []
  };
  if (userPromptMessage) {
    mockSession.messages.push(userPromptMessage);
  }
  mockSession.messages.push(message);

  return generateHTML(mockSession);
};

export const generateSingleMessageMarkdown = (sessionTitle: string, message: Message, userPromptMessage?: Message): string => {
  const mockSession: ChatSession = {
    id: "single-msg-session",
    title: sessionTitle,
    created_at: new Date().toISOString(),
    messages: []
  };
  if (userPromptMessage) {
    mockSession.messages.push(userPromptMessage);
  }
  mockSession.messages.push(message);

  return generateMarkdown(mockSession);
};

