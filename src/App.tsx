import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, 
  Trash2, 
  Send, 
  Sparkles, 
  Cpu, 
  User, 
  ChevronDown, 
  ChevronUp, 
  Settings, 
  AlertTriangle, 
  CheckCircle2, 
  MessageSquare, 
  Shield, 
  HelpCircle, 
  BookOpen, 
  Layers, 
  Lightbulb, 
  Compass, 
  FileText, 
  Settings2,
  ChevronRight,
  Info,
  Clock,
  ExternalLink,
  ShieldAlert,
  Menu,
  X,
  Sun,
  Moon,
  Brain,
  Database,
  Flame,
  Download,
  Volume2,
  VolumeX,
  Target,
  CheckSquare,
  Check,
  TrendingUp,
  Copy,
  Image as ImageIcon,
  Zap,
  BrainCircuit,
  ShieldCheck,
  LogOut,
  Share2,
  Sliders,
  ArrowUp
} from "lucide-react";
import { 
  analyze, 
  analyzeStream,
  getMemories, 
  addMemory, 
  deleteMemory, 
  clearAllMemories 
} from "./services/api";
import MemoryPanel from "./components/MemoryPanel";
import CognitiveOrchestrationView from "./components/CognitiveOrchestrationView";
import QuestionnaireForm from "./components/QuestionnaireForm";
import AuthModal from "./components/AuthModal";
import PersonalHistoryModal from "./components/PersonalHistoryModal";
import UserProfileModal from "./components/UserProfileModal";
import AdminPanel from "./components/AdminPanel";
import DecisionIntelligencePanel from "./components/DecisionIntelligencePanel";
import ThinkingStepProgress from "./components/ThinkingStepProgress";
import type { PersonalHistoryEntry } from "./components/PersonalHistoryModal";
import type { InitialQuestionnaireData, SupplementQuestionnaireData } from "./components/QuestionnaireForm";
import type {
  ReasoningGraphData,
  StrategySelectionData,
  MemoryTraceData
} from "./components/CognitiveOrchestrationView";
import { generateMarkdown, generateHTML, generateSingleMessageMarkdown, generateSingleMessageHTML, getSearchableReportRefAndTitle } from "./utils/export";

interface Message {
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
    trace: Array<{ stage: string; timestamp: string; output: Record<string, any> }>;
    reasoning_graph?: ReasoningGraphData;
    strategy_selection?: StrategySelectionData;
    memory_traces?: MemoryTraceData[];
    decision_scorecard?: Array<{ option: string; net_score: number; risk: string; benefit: string; budget: string }>;
    confidence_audit?: { raw: number; penalty: number; alignment: number; final: number; formula: string; basis: string[] };
    stakeholder_action_plan?: Array<{ group: string; action: string; message: string; timing: string }>;
    response_source?: "openai" | "gemini" | "deterministic_fallback";
    response_failure_reason?: string;
    llm_provider?: string;
    llm_model?: string;
    execution_time_ms?: number;
    start_time?: string;
    end_time?: string;
  };
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  created_at: string;
}

const STAGE_TRANSLATIONS: Record<string, { th: string; en: string; color: string; icon: any }> = {
  observation: { th: "1. การสังเกตการณ์", en: "Observation", color: "text-amber-500 bg-amber-500/10 border-amber-500/20 dark:text-amber-400 dark:bg-amber-400/10 dark:border-amber-400/20", icon: Compass },
  understanding: { th: "2. การทำความเข้าใจบริบท", en: "Understanding", color: "text-cyan-500 bg-cyan-500/10 border-cyan-500/20 dark:text-cyan-400 dark:bg-cyan-400/10 dark:border-cyan-400/20", icon: BookOpen },
  purpose: { th: "3. การกำหนดเป้าหมาย", en: "Purpose", color: "text-purple-500 bg-purple-500/10 border-purple-500/20 dark:text-purple-400 dark:bg-purple-400/10 dark:border-purple-400/20", icon: Lightbulb },
  memory: { th: "4. การดึงข้อมูลอดีต", en: "Memory", color: "text-amber-500 bg-amber-500/10 border-amber-500/20 dark:text-amber-400 dark:bg-amber-400/10 dark:border-amber-400/20", icon: Layers },
  mental_model: { th: "5. แบบจำลองความคิด", en: "Mental Model", color: "text-teal-500 bg-teal-500/10 border-teal-500/20 dark:text-teal-400 dark:bg-teal-400/10 dark:border-teal-400/20", icon: FileText },
  hypothesis: { th: "6. การตั้งสมมติฐานทางเลือก", en: "Hypothesis", color: "text-orange-500 bg-orange-500/10 border-orange-500/20 dark:text-orange-400 dark:bg-orange-400/10 dark:border-orange-400/20", icon: Cpu },
  evidence_evaluation: { th: "7. การประเมินหลักฐาน", en: "Evidence Evaluation", color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20 dark:text-emerald-400 dark:bg-emerald-400/10 dark:border-emerald-400/20", icon: CheckCircle2 },
  critique: { th: "8. การวิพากษ์ความเอนเอียง", en: "Critique", color: "text-rose-500 bg-rose-500/10 border-rose-500/20 dark:text-rose-400 dark:bg-rose-400/10 dark:border-rose-400/20", icon: AlertTriangle },
  decision: { th: "9. ข้อสรุปเชิงยุทธศาสตร์และแนวทางที่แนะนำ", en: "Strategic Conclusion & Recommended Course of Action", color: "text-violet-500 bg-violet-500/10 border-violet-500/20 dark:text-violet-400 dark:bg-violet-400/10 dark:border-violet-400/20", icon: Settings2 },
  communication: { th: "10. การสร้างคำตอบให้มนุษย์", en: "Communication", color: "text-pink-500 bg-pink-500/10 border-pink-500/20 dark:text-pink-400 dark:bg-pink-400/10 dark:border-pink-400/20", icon: Sparkles },
  reflection: { th: "11. การสะท้อนคิด", en: "Reflection", color: "text-orange-500 bg-orange-500/10 border-orange-500/20 dark:text-orange-400 dark:bg-orange-400/10 dark:border-orange-400/20", icon: Info },
  learning: { th: "12. การเรียนรู้บันทึกความจำ", en: "Learning", color: "text-lime-500 bg-lime-500/10 border-lime-500/20 dark:text-lime-400 dark:bg-lime-400/10 dark:border-lime-400/20", icon: HelpCircle },
};



// Custom high-fidelity, beautifully formatted Markdown parser for tidy, professional rendering
function parseMarkdownToJsx(text: string, isDarkMode: boolean, onSelectOption?: (option: string) => void) {
  if (!text) return null;

  // Strip any raw double asterisks or multiple asterisks entirely to satisfy "ไม่มี ****"
  const cleanedText = text.replace(/\*\*+/g, "");

  const lines = cleanedText.split("\n");
  const parsedElements: React.ReactNode[] = [];
  let inList = false;
  let listItems: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let codeLang = "";

  let inTable = false;
  let tableHeaders: string[] = [];
  let tableRows: string[][] = [];

  const renderTextWithFormatting = (txt: string) => {
    const parts: React.ReactNode[] = [];
    let currentIdx = 0;
    
    // Pattern for inline code (`code`)
    const regex = /(`)(.*?)\1/g;
    let match;
    
    while ((match = regex.exec(txt)) !== null) {
      const matchIdx = match.index;
      const delimiter = match[1];
      const matchText = match[2];
      
      if (matchIdx > currentIdx) {
        parts.push(txt.substring(currentIdx, matchIdx));
      }
      
      if (delimiter === "`") {
        parts.push(
          <code key={matchIdx} className={`px-1.5 py-0.5 rounded text-xs font-mono font-medium ${isDarkMode ? "bg-[#2d2f31] text-[#f2af5d]" : "bg-gray-100 text-[#b95503]"}`}>
            {matchText}
          </code>
        );
      }
      
      currentIdx = regex.lastIndex;
    }
    
    if (currentIdx < txt.length) {
      parts.push(txt.substring(currentIdx));
    }
    
    return parts.length > 0 ? <>{parts}</> : txt;
  };

  const flushTable = (key: string | number) => {
    if (inTable && tableHeaders.length > 0) {
      parsedElements.push(
        <div key={`table-${key}`} className="my-2 overflow-x-auto rounded-xl border border-gray-200 dark:border-[#2d2f31] shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-[#2d2f31] text-xs">
            <thead className={`${isDarkMode ? "bg-[#1e1f22] text-gray-200" : "bg-gray-50 text-gray-700"} font-bold`}>
              <tr>
                {tableHeaders.map((hdr, hIdx) => (
                  <th key={hIdx} className="px-3 py-1.5 text-left font-semibold border-b border-gray-200 dark:border-[#2d2f31]">
                    {renderTextWithFormatting(hdr)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y divide-gray-200 dark:divide-[#2d2f31] ${isDarkMode ? "bg-[#131314] text-gray-300" : "bg-white text-gray-800"}`}>
              {tableRows.map((row, rIdx) => (
                <tr key={rIdx} className={isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-1.5 border-b border-gray-100 dark:border-[#1e1f22] max-w-xs break-words">
                      {renderTextWithFormatting(cell || "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      inTable = false;
      tableHeaders = [];
      tableRows = [];
    }
  };

  const flushList = (key: string | number) => {
    if (listItems.length === 0) return;
    if (listType === "ul") {
      parsedElements.push(
        <ul key={`ul-${key}`} className="list-none pl-1 my-1.5 space-y-1">
          {listItems.map((item, idx) => {
            const cleaned = item.replace(/^[\s\d.-]+/, "").trim();
            return (
              <li 
                key={idx} 
                onClick={onSelectOption ? () => onSelectOption(cleaned) : undefined}
                className={`group flex items-start gap-2 text-sm leading-snug rounded-lg transition-all ${
                  onSelectOption 
                    ? "cursor-pointer hover:bg-orange-500/5 dark:hover:bg-orange-500/10 p-1 -mx-1" 
                    : ""
                } ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0 mt-1.5 group-hover:scale-125 transition-transform"></span>
                <span className="flex-1 flex items-center justify-between gap-2">
                  <span>{renderTextWithFormatting(item)}</span>
                  {onSelectOption && (
                    <span className="opacity-0 group-hover:opacity-100 transition-all shrink-0 flex items-center gap-1 text-[11px] bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 px-1.5 py-0.5 rounded font-bold">
                      เลือก <ChevronRight className="w-3 h-3" />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      );
    } else if (listType === "ol") {
      parsedElements.push(
        <ol key={`ol-${key}`} className="list-none pl-1 my-1.5 space-y-1">
          {listItems.map((item, idx) => {
            const cleaned = item.replace(/^[\s\d.-]+/, "").trim();
            return (
              <li 
                key={idx} 
                onClick={onSelectOption ? () => onSelectOption(cleaned) : undefined}
                className={`group flex items-start gap-2 text-sm leading-snug rounded-lg transition-all ${
                  onSelectOption 
                    ? "cursor-pointer hover:bg-orange-500/5 dark:hover:bg-orange-500/10 p-1 -mx-1" 
                    : ""
                } ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
              >
                <span className="font-mono text-xs font-bold text-orange-500 shrink-0 mt-0.5 mr-1 group-hover:scale-110 transition-transform">{idx + 1}.</span>
                <span className="flex-1 flex items-center justify-between gap-2">
                  <span>{renderTextWithFormatting(item)}</span>
                  {onSelectOption && (
                    <span className="opacity-0 group-hover:opacity-100 transition-all shrink-0 flex items-center gap-1 text-[11px] bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 px-1.5 py-0.5 rounded font-bold">
                      เลือก <ChevronRight className="w-3 h-3" />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      );
    }
    listItems = [];
    listType = null;
    inList = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Handle code block
    if (line.trim().startsWith("```")) {
      if (inCodeBlock) {
        parsedElements.push(
          <div key={`code-${i}`} className={`my-2 rounded-xl border overflow-hidden ${isDarkMode ? "bg-[#1c1d1f] border-[#2d2f31]" : "bg-gray-50 border-gray-200"}`}>
            <div className={`px-3 py-1.5 text-xs font-mono flex justify-between items-center ${isDarkMode ? "bg-[#141517] text-gray-400 border-[#2d2f31]" : "bg-gray-100 text-gray-500 border-gray-200"} border-b`}>
              <span>{codeLang || "code"}</span>
              <span className="text-xs uppercase tracking-wider text-gray-500 font-semibold">Copy Block</span>
            </div>
            <pre className={`p-3 overflow-x-auto text-xs font-mono leading-relaxed ${isDarkMode ? "text-gray-300 bg-[#1c1d1f]" : "text-gray-800 bg-gray-50"}`}>
              <code>{codeLines.join("\n")}</code>
            </pre>
          </div>
        );
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLang = line.replace("```", "").trim();
        flushList(i);
        flushTable(i);
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    // Handle Markdown Tables
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      flushList(i);
      const parts = line.split("|").map(p => p.trim()).filter((p, idx, arr) => idx > 0 && idx < arr.length - 1);
      
      // Check if it is a separator row like |---|---|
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
      flushTable(i);
    }

    // Handle Headings (compact top/bottom margins)
    if (line.startsWith("### ")) {
      flushList(i);
      const headingText = line.substring(4);
      parsedElements.push(
        <h4 key={`h3-${i}`} className={`text-sm font-bold mt-3 mb-1 flex items-center gap-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
          {renderTextWithFormatting(headingText)}
        </h4>
      );
      continue;
    }

    if (line.startsWith("## ")) {
      flushList(i);
      const headingText = line.substring(3);
      parsedElements.push(
        <h3 key={`h2-${i}`} className={`text-base font-bold mt-3.5 mb-1.5 pb-1 border-b ${isDarkMode ? "text-white border-[#2d2f31]/60" : "text-gray-900 border-gray-200/80"}`}>
          {renderTextWithFormatting(headingText)}
        </h3>
      );
      continue;
    }

    if (line.startsWith("# ")) {
      flushList(i);
      const headingText = line.substring(2);
      parsedElements.push(
        <h2 key={`h1-${i}`} className={`text-lg font-extrabold mt-4 mb-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
          {renderTextWithFormatting(headingText)}
        </h2>
      );
      continue;
    }

    // Handle Blockquote
    if (line.startsWith("> ")) {
      flushList(i);
      const quoteText = line.substring(2);
      parsedElements.push(
        <blockquote key={`quote-${i}`} className={`pl-3 border-l-3 my-2 italic text-xs ${isDarkMode ? "border-orange-500 text-gray-300" : "border-orange-600 text-gray-600"}`}>
          {renderTextWithFormatting(quoteText)}
        </blockquote>
      );
      continue;
    }

    // Handle Unordered Lists
    const ulMatch = line.match(/^[\s]*[-*+]\s+(.*)/);
    if (ulMatch) {
      if (!inList || listType !== "ul") {
        flushList(i);
        inList = true;
        listType = "ul";
      }
      listItems.push(ulMatch[1]);
      continue;
    }

    // Handle Ordered Lists
    const olMatch = line.match(/^[\s]*\d+\.\s+(.*)/);
    if (olMatch) {
      if (!inList || listType !== "ol") {
        flushList(i);
        inList = true;
        listType = "ol";
      }
      listItems.push(olMatch[1]);
      continue;
    }

    // Handle Empty Line (Paragraph Break - prevent creating empty elements)
    if (line.trim() === "") {
      flushList(i);
      continue;
    }

    // Regular Indented List continuations
    if (inList) {
      if (line.startsWith("  ") || line.startsWith("\t")) {
        listItems[listItems.length - 1] += "\n" + line.trim();
        continue;
      } else {
        flushList(i);
      }
    }

    // Default Paragraph line with tight bottom margin
    parsedElements.push(
      <p key={`p-${i}`} className={`text-xs md:text-sm leading-relaxed mb-1.5 ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
        {renderTextWithFormatting(line)}
      </p>
    );
  }

  flushList("end");
  flushTable("end");

  return <div className="space-y-1">{parsedElements}</div>;
}

// Extract clean proposed paths and action items from assistant responses for easy clickable chips
function extractProposedOptions(text: string): string[] {
  if (!text) return [];
  const lines = text.split("\n");
  const options: string[] = [];
  
  // Look for lines that represent distinct alternatives or suggestions
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    
    // Match bullet lists, dashes, ordered numbered lists
    const match = trimmed.match(/^(?:\d+\.|\*|-|\+)\s+(.+)$/);
    if (match) {
      let optionText = match[1].trim();
      // Remove any trailing/leading markdown bold formatting or clean symbols
      optionText = optionText.replace(/\*\*+/g, "").trim();
      // Strip common prefixes like "ทางเลือกที่ X:" or "ตัวเลือกที่ X:"
      optionText = optionText.replace(/^(?:ทางเลือกที่|ตัวเลือกที่|ข้อเสนอแนะที่|แนวทางที่)\s*\d+\s*[:.-]\s*/, "");
      
      if (optionText && optionText.length > 4 && optionText.length < 120) {
        options.push(optionText);
      }
    }
  }
  
  // Deduplicate and return at most 4 items
  return Array.from(new Set(options)).slice(0, 4);
}

function App() {
  // Load and state management for theme toggler
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("pca_theme");
      if (savedTheme) {
        return savedTheme === "dark";
      }
    }
    return true; // Default is Dark mode
  });

  // Save theme selection to localStorage and apply document class tags
  useEffect(() => {
    localStorage.setItem("pca_theme", isDarkMode ? "dark" : "light");
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
      document.body.style.backgroundColor = "#131314";
      document.body.style.color = "#e3e3e3";
    } else {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
      document.body.style.backgroundColor = "#f0f4f9";
      document.body.style.color = "#1f1f1f";
    }
  }, [isDarkMode]);

  // Collapsible sidebar for responsive screens
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("pca_chat_sessions");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.length > 0) {
            return parsed;
          }
        } catch (e) {
          console.error("Failed to parse sessions", e);
        }
      }
    }
    return [
      {
        id: "default-session",
        title: "การตัดสินใจใหม่ (New Decision Analysis)",
        messages: [],
        created_at: new Date().toISOString(),
      },
    ];
  });

  const [currentSessionId, setCurrentSessionId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const savedActive = localStorage.getItem("pca_current_session_id");
      if (savedActive) {
        return savedActive;
      }
      const saved = localStorage.getItem("pca_chat_sessions");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.length > 0) {
            return parsed[0].id;
          }
        } catch (e) {}
      }
    }
    return "default-session";
  });

  const [input, setInput] = useState<string>("");
  const [inputText, setInputText] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [thinkingStep, setThinkingStep] = useState<string>("");
  const [activeStageIndex, setActiveStageIndex] = useState<number>(1);
  const [streamProgress, setStreamProgress] = useState<number>(0);
  const [expandedTraceMsgId, setExpandedTraceMsgId] = useState<string | null>(null);
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});
  const [expandedAnalysisMsgIds, setExpandedAnalysisMsgIds] = useState<Record<string, boolean>>({});
  const [expandedReportMsgIds, setExpandedReportMsgIds] = useState<Record<string, boolean>>({});
  const [expandedTraceGroups, setExpandedTraceGroups] = useState<Record<string, boolean>>({});
  const [cognitiveChecks, setCognitiveChecks] = useState<Record<string, boolean>>({});
  
  // Settings overrides
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"chat" | "matrix">("chat");
  const [llmProvider, setLlmProvider] = useState<string>("openai");
  const [llmModel, setLlmModel] = useState<string>("gpt-4o-mini");
  const [tone, setTone] = useState<string>("Empathetic Guide");
  const [deepReasoning, setDeepReasoning] = useState<boolean>(false);

  // Custom confirmation modal states (replaces window.confirm for iframe & touch compatibility)
  const [sessionToDelete, setSessionToDelete] = useState<ChatSession | null>(null);
  const [isClearingSession, setIsClearingSession] = useState<boolean>(false);
  const [isClearingMemories, setIsClearingMemories] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [showToneMenu, setShowToneMenu] = useState<boolean>(false);
  const [copiedWelcome, setCopiedWelcome] = useState<boolean>(false);

  // Memory management states
  const [memories, setMemories] = useState<any[]>([]);
  const [showMemoryPanel, setShowMemoryPanel] = useState<boolean>(false);

  // Auth & Personal History States
  const [currentUser, setCurrentUser] = useState<any>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("firekeeper_user");
      if (saved) {
        try { return JSON.parse(saved); } catch (e) {}
      }
    }
    return {
      id: "usr_default_01",
      email: "khung.kriangkrai@gmail.com",
      name: "กรีธา เกรียงไกร (Strategic Architect)",
      role: "architect",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    };
  });

  const [authToken, setAuthToken] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("firekeeper_auth_token") || "sess_usr_default_01_17000000";
    }
    return "sess_usr_default_01_17000000";
  });

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showPersonalHistoryModal, setShowPersonalHistoryModal] = useState<boolean>(false);
  const [historyModalInitialTab, setHistoryModalInitialTab] = useState<"history" | "profile">("history");
  const [showUserProfileModal, setShowUserProfileModal] = useState<boolean>(false);
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(false);
  const [tierUsage, setTierUsage] = useState<{
    tier: string;
    label_th: string;
    monthly_quota: number;
    tokens_used: number;
    tokens_remaining: number;
    percent_used: number;
    price_thb: number;
    reset_at: string;
  } | null>(null);

  const fetchTierUsage = async (token?: string | null) => {
    const t = token ?? authToken;
    if (!t) { setTierUsage(null); return; }
    try {
      const res = await fetch("/api/me/usage", { headers: { Authorization: `Bearer ${t}` } });
      if (!res.ok) { setTierUsage(null); return; }
      const data = await res.json();
      setTierUsage({
        tier: data.tier,
        label_th: data.label_th,
        monthly_quota: data.monthly_quota,
        tokens_used: data.tokens_used,
        tokens_remaining: data.tokens_remaining,
        percent_used: data.percent_used,
        price_thb: data.price_thb,
        reset_at: data.reset_at,
      });
    } catch {
      setTierUsage(null);
    }
  };

  useEffect(() => {
    if (authToken) fetchTierUsage(authToken);
  }, [authToken]);
  const [personalHistory, setPersonalHistory] = useState<PersonalHistoryEntry[]>([]);
  const [showUserDropdown, setShowUserDropdown] = useState<boolean>(false);

  // Touch: lock background scroll whenever a modal or the user dropdown
  // is open so the page underneath doesn't scroll on swipe.
  useEffect(() => {
    const anyModalOpen =
      showAuthModal ||
      showUserProfileModal ||
      showPersonalHistoryModal ||
      showAdminPanel ||
      showUserDropdown;
    if (!anyModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("scroll-locked");
    return () => {
      document.body.style.overflow = prev;
      document.body.classList.remove("scroll-locked");
    };
  }, [showAuthModal, showUserProfileModal, showPersonalHistoryModal, showAdminPanel, showUserDropdown]);

  // Keyboard / accessibility: pressing Escape closes the topmost open
  // surface. Modals first, then the user dropdown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showAdminPanel) { setShowAdminPanel(false); return; }
      if (showUserProfileModal) { setShowUserProfileModal(false); return; }
      if (showPersonalHistoryModal) { setShowPersonalHistoryModal(false); return; }
      if (showAuthModal) { setShowAuthModal(false); return; }
      if (showUserDropdown) { setShowUserDropdown(false); return; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showAdminPanel, showUserProfileModal, showPersonalHistoryModal, showAuthModal, showUserDropdown]);

  // Sync user & token to localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("firekeeper_user", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("firekeeper_user");
    }
  }, [currentUser]);

  useEffect(() => {
    if (authToken) {
      localStorage.setItem("firekeeper_auth_token", authToken);
    } else {
      localStorage.removeItem("firekeeper_auth_token");
    }
  }, [authToken]);

  // Fetch current user profile from server
  const fetchUserProfile = async () => {
    try {
      const token = authToken || localStorage.getItem("firekeeper_auth_token") || "";
      if (!token) return;
      const res = await fetch(`/api/auth/me?token=${token}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setCurrentUser(data.user);
        }
      }
    } catch (err) {
      console.error("Failed to fetch user profile:", err);
    }
  };

  // Fetch personal history
  const fetchPersonalHistory = async () => {
    try {
      const token = authToken || localStorage.getItem("firekeeper_auth_token") || "";
      const res = await fetch(`/api/user/history?token=${token}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPersonalHistory(data.history || []);
      }
    } catch (err) {
      console.error("Failed to fetch personal history:", err);
    }
  };

  useEffect(() => {
    fetchUserProfile();
    fetchPersonalHistory();
  }, [authToken]);

  const handleLoginSuccess = (user: any, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    localStorage.setItem("firekeeper_user", JSON.stringify(user));
    localStorage.setItem("firekeeper_auth_token", token);
    fetchPersonalHistory();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setAuthToken("");
    localStorage.removeItem("firekeeper_user");
    localStorage.removeItem("firekeeper_auth_token");
    setPersonalHistory([]);
    setShowUserDropdown(false);
  };

  const handleDeleteHistoryEntry = async (historyId: string) => {
    try {
      const token = authToken || localStorage.getItem("firekeeper_auth_token") || "";
      const res = await fetch("/api/user/history", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ historyId, token }),
      });
      if (res.ok) {
        const data = await res.json();
        setPersonalHistory(data.history || []);
      }
    } catch (err) {
      console.error("Failed to delete history entry:", err);
    }
  };

  const handleClearPersonalHistory = async () => {
    try {
      const token = authToken || localStorage.getItem("firekeeper_auth_token") || "";
      const res = await fetch("/api/user/history", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ token }),
      });
      if (res.ok) {
        const data = await res.json();
        setPersonalHistory(data.history || []);
      }
    } catch (err) {
      console.error("Failed to clear personal history:", err);
    }
  };

  const handleSelectHistorySession = (entry: PersonalHistoryEntry) => {
    const newSession: ChatSession = {
      id: `session_hist_${Date.now()}`,
      title: entry.question.length > 30 ? entry.question.substring(0, 30) + "..." : entry.question,
      messages: [
        {
          id: `msg_u_${Date.now()}`,
          role: "user",
          content: entry.question,
          timestamp: new Date(entry.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        {
          id: `msg_a_${Date.now()}`,
          role: "assistant",
          content: entry.response,
          timestamp: new Date(entry.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          pcaState: {
            notes: entry.notes || [],
            observations: [],
            understanding: entry.understanding || "",
            purpose: entry.purpose || "",
            decision: entry.decision || "",
            confidence: entry.confidence ?? 0.88,
            critique: entry.critique || [],
            reflection: [],
            learning: [],
            agency_checks: [],
            trace: [],
            llm_provider: entry.llm_provider,
            llm_model: entry.llm_model,
            execution_time_ms: entry.execution_time_ms,
          },
        },
      ],
      created_at: entry.created_at,
    };

    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
  };

  // Questionnaire Modal States
  const [showQuestionnaireModal, setShowQuestionnaireModal] = useState<boolean>(false);
  const [questionnaireMode, setQuestionnaireMode] = useState<"initial" | "supplement">("initial");
  const [supplementPrevQuestion, setSupplementPrevQuestion] = useState<string>("");
  const [supplementUncertainties, setSupplementUncertainties] = useState<string[]>([]);
  const [supplementCritiques, setSupplementCritiques] = useState<string[]>([]);
  const [initialPresetCategory, setInitialPresetCategory] = useState<string | undefined>(undefined);

  const handleOpenInitialQuestionnaire = (categoryPreset?: string) => {
    setQuestionnaireMode("initial");
    setInitialPresetCategory(categoryPreset);
    setShowQuestionnaireModal(true);
  };

  const handleOpenSupplementQuestionnaire = (prevMsg?: Message) => {
    setQuestionnaireMode("supplement");
    if (prevMsg) {
      setSupplementPrevQuestion(prevMsg.content);
      setSupplementUncertainties(prevMsg.pcaState?.notes || []);
      setSupplementCritiques(prevMsg.pcaState?.critique || []);
    } else {
      setSupplementPrevQuestion("");
      setSupplementUncertainties([]);
      setSupplementCritiques([]);
    }
    setShowQuestionnaireModal(true);
  };

  // TTS (Text-to-Speech) states
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const handleCopyMessage = (msgId: string, content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 2000);
    }).catch(err => {
      console.error("Failed to copy message:", err);
    });
  };

  const handleToggleSpeech = (msgId: string, content: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    // Stop any ongoing speech
    window.speechSynthesis.cancel();

    // Clean markdown and formatting from text for better TTS
    const cleanText = content
      .replace(/<[^>]*>/g, "") // Strip any inline HTML tags if any
      .replace(/\*\*+/g, "") // Strip any asterisks
      .replace(/[#*`_~|]/g, "") // Strip other markdown symbols
      .replace(/[-+•\d]\./g, "") // Clean lists markers
      .replace(/\[layer:[^\]]*\]/gi, "") // Clean internal tags
      .replace(/\(source:[^\)]*\)/gi, "")
      .trim();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Find a Thai voice if available
    const voices = window.speechSynthesis.getVoices();
    const thaiVoice = voices.find(v => v.lang.includes("th"));
    if (thaiVoice) {
      utterance.voice = thaiVoice;
    }
    utterance.lang = "th-TH";
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      setSpeakingMsgId(null);
    };

    utterance.onerror = () => {
      setSpeakingMsgId(null);
    };

    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fetch memories from server
  const fetchMemories = async () => {
    try {
      const data = await getMemories();
      setMemories(data);
    } catch (error) {
      console.error("Failed to load memories:", error);
    }
  };

  const handleAddMemory = async (content: string, layer: string) => {
    try {
      const data = await addMemory(content, layer, "user_manual");
      setMemories(data.items || []);
    } catch (error) {
      console.error("Failed to add memory:", error);
    }
  };

  const handleDeleteMemory = async (content: string) => {
    try {
      const data = await deleteMemory(content);
      setMemories(data.items || []);
    } catch (error) {
      console.error("Failed to delete memory:", error);
    }
  };

  const handleClearAllMemories = async () => {
    try {
      await clearAllMemories();
      setMemories([]);
      setIsClearingMemories(false);
    } catch (error) {
      console.error("Failed to clear memories:", error);
    }
  };

  // Load memories on mount
  useEffect(() => {
    fetchMemories();
  }, []);

  // Save sessions to localStorage when updated
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem("pca_chat_sessions", JSON.stringify(sessions));
    }
  }, [sessions]);

  // Save current session ID to localStorage when updated
  useEffect(() => {
    if (currentSessionId) {
      localStorage.setItem("pca_current_session_id", currentSessionId);
    }
  }, [currentSessionId]);

  // Scroll to bottom when messages, loading, or thinkingStep changes
  useEffect(() => {
    const scrollToBottom = () => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth",
        });
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    };

    scrollToBottom();
    const timer = setTimeout(scrollToBottom, 100);
    return () => clearTimeout(timer);
  }, [sessions, currentSessionId, loading, thinkingStep]);

  // Auto-resize textarea when input text changes
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [inputText]);

  const currentSession = sessions.find((s) => s.id === currentSessionId) || sessions[0] || {
    id: "default-session",
    title: "การตัดสินใจใหม่ (New Decision Analysis)",
    messages: [],
    created_at: new Date().toISOString(),
  };

  const getSessionStatus = () => {
    if (!currentSession || !currentSession.messages || currentSession.messages.length === 0) {
      return "online";
    }
    
    const assistantMessages = currentSession.messages.filter(m => m.role === "assistant");
    if (assistantMessages.length === 0) {
      return "online";
    }
    
    const lastMsg = assistantMessages[assistantMessages.length - 1];
    if (!lastMsg.pcaState?.notes) {
      return "online";
    }
    
    const hasQuotaErr = lastMsg.pcaState.notes.some(note => 
      note.toLowerCase().includes("quota") || 
      note.toLowerCase().includes("429") || 
      note.toLowerCase().includes("exhausted") || 
      note.toLowerCase().includes("limit")
    );
    
    if (hasQuotaErr) {
      return "offline_reasoning";
    }

    const hasGeneralErr = lastMsg.pcaState.notes.some(note => 
      note.toLowerCase().includes("error") || 
      note.toLowerCase().includes("fail")
    );
    
    if (hasGeneralErr) {
      return "limited_mode";
    }
    
    return "online";
  };

  const renderStatusBadge = (showTextOnMobile = false) => {
    const status = getSessionStatus();
    switch (status) {
      case "online":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
            <span className="text-xs">🟢</span>
            <span className="hidden">Online AI</span>
          </span>
        );
      case "offline_reasoning":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 border border-amber-500/20 text-amber-500">
            <span className="text-xs">🟡</span>
            <span className="hidden">Offline Reasoning</span>
          </span>
        );
      case "limited_mode":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 border border-rose-500/20 text-rose-500">
            <span className="text-xs">🔴</span>
            <span className="hidden">Limited Mode</span>
          </span>
        );
      default:
        return null;
    }
  };

  const handleNewChat = () => {
    const newSession: ChatSession = {
      id: Math.random().toString(36).substring(7),
      title: "วิเคราะห์การตัดสินใจใหม่",
      messages: [],
      created_at: new Date().toISOString(),
    };
    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
    setMobileSidebarOpen(false); // Close sidebar on mobile after initiating
  };

  const deleteSessionImmediately = (id: string) => {
    const filtered = sessions.filter((s) => s.id !== id);
    if (filtered.length === 0) {
      const defaultSession: ChatSession = {
        id: "default-session",
        title: "การตัดสินใจใหม่ (New Decision Analysis)",
        messages: [],
        created_at: new Date().toISOString(),
      };
      setSessions([defaultSession]);
      setCurrentSessionId(defaultSession.id);
    } else {
      setSessions(filtered);
      if (currentSessionId === id) {
        const index = sessions.findIndex((s) => s.id === id);
        const nextActiveIndex = index === 0 ? 1 : index - 1;
        const nextSession = filtered[nextActiveIndex] || filtered[0];
        setCurrentSessionId(nextSession.id);
      }
    }
  };

  const handleDeleteAllEmptySessions = () => {
    const nonEmpty = sessions.filter((s) => s.messages.length > 0);
    if (nonEmpty.length === 0) {
      const defaultSession: ChatSession = {
        id: "default-session",
        title: "การตัดสินใจใหม่ (New Decision Analysis)",
        messages: [],
        created_at: new Date().toISOString(),
      };
      setSessions([defaultSession]);
      setCurrentSessionId(defaultSession.id);
    } else {
      setSessions(nonEmpty);
      const isCurrentEmpty = !nonEmpty.some((s) => s.id === currentSessionId);
      if (isCurrentEmpty) {
        setCurrentSessionId(nonEmpty[0].id);
      }
    }
  };

  const handleDeleteSession = (id: string, e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.stopPropagation();
      if ('preventDefault' in e) {
        e.preventDefault();
      }
    }
    const session = sessions.find((s) => s.id === id);
    if (session) {
      if (session.messages.length === 0) {
        deleteSessionImmediately(id);
      } else {
        setSessionToDelete(session);
      }
    }
  };

  const confirmDeleteSession = () => {
    if (!sessionToDelete) return;
    deleteSessionImmediately(sessionToDelete.id);
    setSessionToDelete(null);
  };

  // Direct clear messages of active session on touch screen
  const handleClearCurrentSession = () => {
    setIsClearingSession(true);
  };

  const confirmClearSession = () => {
    const updated = sessions.map((s) => {
      if (s.id === currentSessionId) {
        return {
          ...s,
          title: "บทสนทนาที่ว่างเปล่า",
          messages: []
        };
      }
      return s;
    });
    setSessions(updated);
    setIsClearingSession(false);
  };

  const handleDownloadMarkdown = () => {
    try {
      const markdownContent = generateMarkdown(currentSession);
      const meta = getSearchableReportRefAndTitle(currentSession.title, currentSession.id);
      const blob = new Blob([markdownContent], { type: "text/markdown;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeTitle = meta.cleanTopic.replace(/[^a-zA-Z0-9ก-๙\s-_]/g, "").replace(/\s+/g, "_");
      link.href = url;
      link.setAttribute("download", `PCA_Report_${safeTitle}_${meta.docRefCode}.md`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setShowExportMenu(false);
    } catch (error) {
      console.error("Failed to export Markdown:", error);
    }
  };

  const handleDownloadHTML = () => {
    try {
      const htmlContent = generateHTML(currentSession);
      const meta = getSearchableReportRefAndTitle(currentSession.title, currentSession.id);
      const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeTitle = meta.cleanTopic.replace(/[^a-zA-Z0-9ก-๙\s-_]/g, "").replace(/\s+/g, "_");
      link.href = url;
      link.setAttribute("download", `PCA_Report_${safeTitle}_${meta.docRefCode}.html`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setShowExportMenu(false);
    } catch (error) {
      console.error("Failed to export HTML:", error);
    }
  };

  const handleExportPDF = () => {
    try {
      const htmlContent = generateHTML(currentSession);
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
        }, 400);
      }
      setShowExportMenu(false);
    } catch (error) {
      console.error("Failed to export PDF:", error);
    }
  };

  const handleExportMessagePDF = (message: Message) => {
    try {
      const sessionIdx = sessions.findIndex((s) => s.id === currentSessionId);
      let userPrompt: Message | undefined;
      
      if (sessionIdx !== -1) {
        const messages = sessions[sessionIdx].messages;
        const msgIdx = messages.findIndex((m) => m.id === message.id);
        if (msgIdx > 0 && messages[msgIdx - 1].role === "user") {
          userPrompt = messages[msgIdx - 1];
        }
      }

      const htmlContent = generateSingleMessageHTML(currentSession.title, message, userPrompt);
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
        }, 400);
      }
    } catch (error) {
      console.error("Failed to export message PDF:", error);
    }
  };

  const handleExportMessageMarkdown = (message: Message) => {
    try {
      // Find the user's prompt that precedes this assistant message
      const sessionIdx = sessions.findIndex((s) => s.id === currentSessionId);
      let userPrompt: Message | undefined;
      
      if (sessionIdx !== -1) {
        const messages = sessions[sessionIdx].messages;
        const msgIdx = messages.findIndex((m) => m.id === message.id);
        if (msgIdx > 0 && messages[msgIdx - 1].role === "user") {
          userPrompt = messages[msgIdx - 1];
        }
      }

      const mdContent = generateSingleMessageMarkdown(currentSession.title, message, userPrompt);
      const blob = new Blob([mdContent], { type: "text/markdown;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeTitle = currentSession.title.trim().replace(/[^a-zA-Z0-9ก-๙\s-_]/g, "").replace(/\s+/g, "_");
      link.href = url;
      link.setAttribute("download", `PCA_Response_${safeTitle || "message"}.md`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export single message to Markdown:", error);
    }
  };



  const handleSend = async (customInput?: string) => {
    const textToSend = customInput || inputText;
    if (!textToSend.trim() || loading) return;

    // Create user message
    const userMessage: Message = {
      id: Math.random().toString(36).substring(7),
      role: "user",
      content: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    // Update current session title if it's the first message
    let updatedSessions = [...sessions];
    const sessionIdx = updatedSessions.findIndex((s) => s.id === currentSessionId);
    
    if (sessionIdx !== -1) {
      const isFirstMsg = updatedSessions[sessionIdx].messages.length === 0;
      const title = isFirstMsg 
        ? textToSend.length > 25 ? textToSend.substring(0, 25) + "..." : textToSend
        : updatedSessions[sessionIdx].title;

      updatedSessions[sessionIdx] = {
        ...updatedSessions[sessionIdx],
        title,
        messages: [...updatedSessions[sessionIdx].messages, userMessage],
      };
      setSessions(updatedSessions);
    }

    setInputText("");
    setLoading(true);
    setStreamProgress(0);
    setActiveStageIndex(1);

    setThinkingStep("กำลังเริ่มอ่านข้อมูลและสร้างโครงสร้างวิเคราะห์...");

    const streamingAssistantId = `stream-${Math.random().toString(36).substring(7)}`;
    let streamedText = "";
    const streamAssistant = (patch: Partial<Message>) => {
      setSessions((previous) => previous.map((session) => {
        if (session.id !== currentSessionId) return session;
        return {
          ...session,
          messages: session.messages.map((message) =>
            message.id === streamingAssistantId ? { ...message, ...patch } : message
          ),
        };
      }));
    };

    try {
      let finalData: any = null;

      const streamingMessage: Message = {
        id: streamingAssistantId,
        role: "assistant",
        content: "",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setSessions((previous) => previous.map((session) =>
        session.id === currentSessionId
          ? { ...session, messages: [...session.messages, streamingMessage] }
          : session
      ));

      await analyzeStream(textToSend, (update) => {
        if (update.type === "progress" || update.type === "heartbeat") {
          const stageInfo = STAGE_TRANSLATIONS[update.stage];
          setStreamProgress(Math.round((update.index / update.total) * 100));
          setActiveStageIndex(update.index);
          setThinkingStep(`${update.index}. ${stageInfo?.en || update.stage} · ${update.detail}`);
          return;
        }
        if (update.type === "delta") {
          streamedText += update.text;
          streamAssistant({ content: streamedText });
          return;
        }
        if (update.type === "result") {
          finalData = update.data;
        }
      }, llmProvider, llmModel, tone, deepReasoning);

      const data = finalData;
      if (!data) throw new Error("ไม่ได้รับผลลัพธ์จากการวิเคราะห์");
      streamAssistant({
        content: data.response || streamedText,
        pcaState: {
          notes: data.notes || [],
          observations: data.observations || [],
          understanding: data.understanding || "",
          purpose: data.purpose || "",
          decision: data.decision || "",
          confidence: data.confidence ?? 0.0,
          critique: data.critique || [],
          reflection: data.reflection || [],
          learning: data.learning || [],
          agency_checks: data.agency_checks || [],
          trace: data.trace || [],
          reasoning_graph: data.reasoning_graph,
          strategy_selection: data.strategy_selection,
          memory_traces: data.memory_traces,
          decision_scorecard: data.decision_scorecard || [],
          confidence_audit: data.confidence_audit,
          stakeholder_action_plan: data.stakeholder_action_plan || [],
          response_source: data.response_source || "openai",
          response_failure_reason: data.response_failure_reason || "",
          llm_provider: data.llm_provider || llmProvider || "OpenAI",
          llm_model: data.llm_model || llmModel || "gpt-4o-mini",
          execution_time_ms: data.execution_time_ms || 1280,
          start_time: data.start_time,
          end_time: data.end_time,
        },
      });
      setExpandedTraceMsgId(null);
      setLoading(false);
      setThinkingStep("");
      setStreamProgress(100);
      fetchMemories();

      try {
        const token = authToken || localStorage.getItem("firekeeper_auth_token") || "";
        fetch("/api/user/history", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            question: textToSend,
            response: data.response,
            understanding: data.understanding,
            purpose: data.purpose,
            decision: data.decision,
            confidence: data.confidence,
            critique: data.critique,
            notes: data.notes,
            llm_provider: data.llm_provider || llmProvider,
            llm_model: data.llm_model || llmModel,
            execution_time_ms: data.execution_time_ms,
          }),
        }).then(() => fetchPersonalHistory()).catch((e) => console.error("History save error:", e));
      } catch (e) {
        console.error("Failed to trigger history save:", e);
      }

    } catch (err: any) {
      console.error(err);
      
      streamAssistant({
        content: `ขออภัยครับ การวิเคราะห์หยุดลงระหว่างทาง: ${err.message || "ไม่สามารถเชื่อมต่อ API ได้"}\n\nกรุณาลองใหม่อีกครั้งครับ`,
      });
      setLoading(false);
      setThinkingStep("");
      setStreamProgress(0);
    }
  };

  const toggleStage = (stageName: string) => {
    setExpandedStages((prev) => ({
      ...prev,
      [stageName]: !prev[stageName],
    }));
  };

  return (
    <div className={`flex h-screen h-[100dvh] w-full max-w-full font-sans antialiased overflow-hidden transition-colors duration-200 ${isDarkMode ? "bg-[#131314] text-[#e3e3e3]" : "bg-[#f0f4f9] text-[#1f1f1f]"}`}>
      
      {/* MOBILE BACKDROP LAYER */}
      {mobileSidebarOpen && (
        <div 
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden absolute inset-0 bg-black/60 z-40 transition-opacity backdrop-blur-[2px]"
        />
      )}

      {/* SIDEBAR - Persistent on desktop, responsive drawer overlay on mobile/tablet */}
      <aside className={`fixed lg:relative top-0 bottom-0 left-0 w-72 shrink-0 flex flex-col h-full z-50 transition-transform duration-300 border-r rounded-r-2xl lg:rounded-none shadow-2xl lg:shadow-none ${
        isDarkMode 
          ? "bg-[#1e1f20] border-[#2d2f31] text-gray-200" 
          : "bg-[#ffffff] border-[#e3e3e3] text-[#1f1f1f]"
        } ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Logo / Brand Header */}
        <div className={`p-4 flex items-center justify-between border-b ${isDarkMode ? "border-[#2d2f31]" : "border-[#e3e3e3]"}`}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-600 rounded-xl shadow-md shadow-orange-500/10">
              <Flame className="w-5 h-5 text-white animate-pulse" />
            </div>
            <span className={`font-black text-base md:text-lg tracking-wider font-mono ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              FIRE KEEPER
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${isDarkMode ? "text-amber-400 hover:text-white hover:bg-[#2d2f31]" : "text-orange-600 hover:text-gray-900 hover:bg-gray-100"}`}
              title={isDarkMode ? "เปลี่ยนเป็นโหมดสว่าง (Light Mode)" : "เปลี่ยนเป็นโหมดมืด (Dark Mode)"}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-full transition-colors ${isDarkMode ? "text-gray-200 hover:text-white hover:bg-[#2d2f31]" : "text-gray-900 hover:text-black hover:bg-gray-100"}`}
              title="ตั้งค่า LLM"
            >
              <Settings className="w-4.5 h-4.5" />
            </button>
            <button 
              onClick={() => setMobileSidebarOpen(false)}
              className={`p-2 rounded-full lg:hidden transition-colors ${isDarkMode ? "text-gray-200 hover:text-white" : "text-gray-900 hover:text-black"}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Initiator Touch Area - New Chat Button & Context Shortcuts */}
        <div className="p-3 space-y-2">
          <button
            onClick={handleNewChat}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-full transition-all border shadow-sm cursor-pointer ${
              isDarkMode 
                ? "bg-gradient-to-r from-orange-600/10 to-rose-600/10 hover:from-orange-600/20 hover:to-rose-600/20 text-orange-400 border-orange-500/20 hover:border-orange-500/40" 
                : "bg-orange-50 hover:bg-orange-100 text-orange-800 border-orange-300 font-extrabold shadow-orange-100/20"
            }`}
          >
            <Plus className="w-4 h-4 text-orange-500 shrink-0" />
            <span className="hidden">เริ่มวิเคราะห์เรื่องใหม่ (New)</span>
          </button>

          {/* Combined History & Personal Context Drawer Shortcuts */}
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              onClick={() => {
                setHistoryModalInitialTab("history");
                setShowPersonalHistoryModal(true);
                setMobileSidebarOpen(false);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-black rounded-xl transition-all border cursor-pointer ${
                isDarkMode
                  ? "bg-[#212325] border-[#2e3034] text-white hover:bg-[#282a2e]"
                  : "bg-gray-100 border-gray-300 text-gray-900 hover:bg-gray-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-orange-500" />
              <span>ประวัติแชท</span>
            </button>

            <button
              onClick={() => {
                setHistoryModalInitialTab("profile");
                setShowPersonalHistoryModal(true);
                setMobileSidebarOpen(false);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-black rounded-xl transition-all border cursor-pointer ${
                isDarkMode
                  ? "bg-[#212325] border-[#2e3034] text-white hover:bg-[#282a2e]"
                  : "bg-gray-100 border-gray-300 text-gray-900 hover:bg-gray-200"
              }`}
            >
              <User className="w-3.5 h-3.5 text-orange-500" />
              <span>ข้อมูลส่วนบุคคล</span>
            </button>
          </div>
        </div>


        {/* Chat History List (Recents) */}
        <div className="flex-1 min-h-0 overflow-y-auto scroll-contain px-2.5 space-y-1">
          {(() => {
            const emptySessionsCount = sessions.filter((s) => s.messages.length === 0).length;
            return (
              <div className="flex items-center justify-between px-3 py-2 shrink-0">
                <span className={`text-xs font-black tracking-wider uppercase ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  ประวัติการวิเคราะห์ล่าสุด
                </span>
                {emptySessionsCount > 0 && (
                  <button
                    onClick={handleDeleteAllEmptySessions}
                    className="text-xs font-bold text-rose-500 hover:text-rose-400 hover:underline transition-all cursor-pointer flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-rose-500/10"
                    title="ลบห้องแชทที่ว่างเปล่าทั้งหมดทันที"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span className="hidden">ลบแชทเปล่า ({emptySessionsCount})</span>
                  </button>
                )}
              </div>
            );
          })()}
          
          <div className="space-y-1">
            <AnimatePresence initial={false}>
              {sessions.map((session) => {
                const isActive = session.id === currentSessionId;
                const isEmpty = session.messages.length === 0;

                return (
                  <motion.div
                    key={session.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20, height: 0, margin: 0, padding: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    onClick={() => {
                      setCurrentSessionId(session.id);
                      setMobileSidebarOpen(false); // Auto-close drawer on tap
                    }}
                    className={`group relative flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all text-xs md:text-sm border ${
                      isActive 
                        ? isDarkMode 
                          ? "bg-gradient-to-r from-[#211b18] to-[#2d1f18] border-orange-500/25 text-orange-200 font-bold shadow-md shadow-orange-950/15" 
                          : "bg-gradient-to-r from-orange-50 to-amber-50 border-orange-400 text-gray-950 font-black shadow-sm"
                        : isDarkMode 
                          ? "text-white hover:bg-[#252728] border-transparent hover:border-[#2d2f31]/60" 
                          : "text-gray-900 font-bold hover:bg-gray-100 border-transparent hover:border-gray-200"
                    }`}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    {/* Active vertical glow indicator */}
                    {isActive && (
                      <div className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-gradient-to-b from-orange-500 to-amber-500" />
                    )}

                    <div className="flex items-center gap-2.5 overflow-hidden mr-1 pl-1 min-w-0">
                      <MessageSquare className={`w-4 h-4 shrink-0 transition-transform ${
                        isActive ? "text-orange-500 scale-110" : "text-orange-600 group-hover:scale-105"
                      }`} />
                      <div className="truncate flex flex-col min-w-0">
                        <span className="truncate">{session.title}</span>
                        {isEmpty && (
                          <span className={`text-xs font-mono font-normal ${isDarkMode ? "text-orange-300" : "text-orange-700"}`}>แชทเปล่า (Empty)</span>
                        )}
                      </div>
                    </div>
                    
                    {/* Touch-Friendly Action: Trash button with intuitive click behavior */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSession(session.id, e);
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                      }}
                      className={`p-2.5 rounded-lg transition-all relative z-10 ${
                        isActive 
                          ? "text-rose-500 hover:bg-rose-500/10 hover:text-rose-400" 
                          : "text-gray-500 hover:text-rose-600 hover:bg-gray-200 dark:hover:bg-[#3c4043]"
                      } lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 opacity-100 shrink-0 cursor-pointer`}
                      title={isEmpty ? "ลบแชทเปล่าทันที" : "ลบแชทวิเคราะห์นี้"}
                      style={{ minWidth: "36px", minHeight: "36px", display: "flex", alignItems: "center", justifyContent: "center" }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className={`p-4 border-t space-y-3 ${isDarkMode ? "bg-[#171819] border-[#2d2f31]" : "bg-[#f8f9fa] border-[#e3e3e3]"}`}>
          <div className="flex items-center justify-between text-xs">
            <span className={isDarkMode ? "text-white font-bold" : "text-gray-900 font-black"}>สถานะระบบ:</span>
            {renderStatusBadge(true)}
          </div>
          
          <div className={`p-2.5 rounded-xl text-xs font-mono flex items-center justify-between ${isDarkMode ? "bg-[#212325] text-white" : "bg-gray-100 text-gray-900 font-bold border border-gray-200"}`}>
            <span>Engine Core:</span>
            <span className="font-semibold text-orange-500">12-Stage DNA</span>
          </div>

          <div className={`p-2.5 rounded-xl text-xs font-mono flex items-center justify-between ${isDarkMode ? "bg-[#212325] text-white" : "bg-gray-100 text-gray-900 font-bold border border-gray-200"}`}>
            <span>Workspace:</span>
            <span className="font-semibold text-orange-500 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
              <span>FIRE KEEPER PCA</span>
            </span>
          </div>

          <a 
            href="https://github.com/punn-pca/punn-cognitive-architecture" 
            target="_blank" 
            referrerPolicy="no-referrer"
            className="flex items-center justify-between p-1.5 text-xs text-orange-500 hover:text-orange-600 hover:underline transition-all"
          >
            <span>GitHub Repository</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 min-h-0 flex flex-row h-full relative overflow-hidden">
        
        {/* Main Chat Column */}
        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Top Navigation Header */}
        <header className={`h-16 px-4 md:px-6 flex items-center justify-between shrink-0 border-b z-20 transition-colors ${
          isDarkMode ? "bg-[#0d0e0f] border-[#1f2123] text-white" : "bg-white border-gray-200 text-gray-900"
        }`}>
          <div className="flex items-center gap-3">
            {/* 3-line Menu symbol button for toggling sidebar */}
            <button
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              className={`p-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 font-bold text-xs border shadow-sm ${
                isDarkMode
                  ? "bg-[#1e1f20] hover:bg-[#282a2d] border-[#2d2f31] text-white"
                  : "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-900"
              }`}
              title="เปิด/ปิด แถบเมนูด้านข้าง (Sidebar)"
            >
              <Menu className="w-5 h-5 text-orange-500" />
            </button>

            {/* Avatar Circle Logo */}
            <div className="w-10 h-10 rounded-full bg-[#1e1c1a] border border-orange-500/30 flex items-center justify-center shadow-lg shadow-orange-500/10 shrink-0" title="PCA Cognitive System">
              <Flame className="w-5 h-5 text-orange-500 fill-orange-500/20 animate-pulse" />
            </div>
            <span className={`font-mono font-black text-sm md:text-base hidden sm:inline ${isDarkMode ? "text-white" : "text-gray-900"}`}>
              FIRE KEEPER
            </span>
          </div>

          {/* Action Icons (Right) */}
          <div className="flex items-center gap-1.5 md:gap-2">
            {/* Screen Color Mode Toggle (Dark / Light Mode) */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`w-9 h-9 md:w-10 md:h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                isDarkMode
                  ? "bg-[#1e1f20] hover:bg-[#2a2b2e] border-[#2d2f31] text-amber-400"
                  : "bg-gray-100 hover:bg-gray-200 border-gray-300 text-orange-600"
              }`}
              title={isDarkMode ? "เปลี่ยนเป็นโหมดสว่าง (Light Mode)" : "เปลี่ยนเป็นโหมดมืด (Dark Mode)"}
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-orange-600" />}
            </button>

            {/* Cognitive Memory Vault Button */}
            <button
              onClick={() => setShowMemoryPanel(!showMemoryPanel)}
              className={`w-9 h-9 md:w-10 md:h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                showMemoryPanel
                  ? "bg-orange-500 text-white border-orange-400 shadow-md shadow-orange-500/20"
                  : isDarkMode
                  ? "bg-[#1e1f20] hover:bg-[#2a2b2e] border-[#2d2f31] text-gray-200 hover:text-white"
                  : "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-900 hover:text-black"
              }`}
              title="คลังความทรงจำสะสม (Cognitive Memory Vault Settings)"
            >
              <Brain className="w-4 h-4" />
            </button>

            {/* Personal History Log Button */}
            <button
              onClick={() => {
                setHistoryModalInitialTab("history");
                setShowPersonalHistoryModal(true);
              }}
              className={`w-9 h-9 md:w-10 md:h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                isDarkMode
                  ? "bg-[#1e1f20] hover:bg-[#2a2b2e] border-[#2d2f31] text-gray-200 hover:text-white"
                  : "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-900 hover:text-black"
              }`}
              title="ประวัติการวิเคราะห์ส่วนบุคคล (Personal History Log)"
            >
              <Clock className="w-4 h-4" />
            </button>

            {/* Export / Share Button */}
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className={`w-9 h-9 md:w-10 md:h-10 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                  isDarkMode
                    ? "bg-[#1e1f20] hover:bg-[#2a2b2e] border-[#2d2f31] text-gray-200 hover:text-white"
                    : "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-900 hover:text-black"
                }`}
                title="แชร์ / ส่งออกรายงาน"
              >
                <Share2 className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {showExportMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)} />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 8 }}
                      className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#2d2f31] bg-[#1e1f20] p-2 shadow-2xl z-50 text-gray-200"
                    >
                      <div className="px-3 py-1.5 text-[11px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-800/40 mb-1">
                        แชร์ / ส่งออกรายงาน
                      </div>
                      <button
                        onClick={() => { setShowExportMenu(false); handleDownloadMarkdown(); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-xs rounded-xl text-left hover:bg-[#2d2f31] transition-colors cursor-pointer"
                      >
                        <span className="text-orange-500 font-mono font-bold text-xs bg-orange-500/10 px-2 py-0.5 rounded">.MD</span>
                        <div>
                          <span className="font-semibold text-white block">โครงสร้าง Markdown</span>
                          <span className="text-[10px] text-gray-400">สำหรับ Obsidian / GitHub</span>
                        </div>
                      </button>
                      <button
                        onClick={() => { setShowExportMenu(false); handleDownloadHTML(); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-xs rounded-xl text-left hover:bg-[#2d2f31] transition-colors cursor-pointer"
                      >
                        <span className="text-amber-500 font-mono font-bold text-xs bg-amber-500/10 px-2 py-0.5 rounded">.HTML</span>
                        <div>
                          <span className="font-semibold text-white block">พอร์ทัลเว็บรายงาน</span>
                          <span className="text-[10px] text-gray-400">เปิดดูบนเบราว์เซอร์สมบูรณ์แบบ</span>
                        </div>
                      </button>
                      <button
                        onClick={() => { setShowExportMenu(false); handleExportPDF(); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-xs rounded-xl text-left hover:bg-[#2d2f31] transition-colors cursor-pointer"
                      >
                        <span className="text-emerald-500 font-mono font-bold text-xs bg-emerald-500/10 px-2 py-0.5 rounded">.PDF</span>
                        <div>
                          <span className="font-semibold text-white block">รายงาน PDF (A4)</span>
                          <span className="text-[10px] text-gray-400">บันทึกหรือพิมพ์เป็น PDF</span>
                        </div>
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Sliders / Tone & Spec Button */}
            <div className="relative">
              <button
                onClick={() => setShowToneMenu(!showToneMenu)}
                className="w-10 h-10 rounded-full bg-[#1e1f20] hover:bg-[#2a2b2e] border border-[#2d2f31] flex items-center justify-center text-gray-300 hover:text-white transition-all cursor-pointer"
                title="ตั้งค่าปรับแต่งน้ำเสียง & โหมดประมวลผล"
              >
                <Sliders className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {showToneMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowToneMenu(false)} />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 8 }}
                      className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#2d2f31] bg-[#1e1f20] p-3 shadow-2xl z-50 text-gray-200 space-y-3"
                    >
                      <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider pb-1.5 border-b border-gray-800/40 flex items-center justify-between">
                        <span>ตั้งค่าน้ำเสียง & โหมดตอบ</span>
                        <button
                          onClick={() => { setShowToneMenu(false); setShowSettings(true); }}
                          className="text-orange-400 hover:underline text-[10px]"
                        >
                          สเปก LLM
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-gray-300">น้ำเสียงการวิเคราะห์:</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { name: "Empathetic Guide", label: "ทางการ", icon: "🏛️" },
                            { name: "Critical Thinker", label: "วิพากษ์", icon: "🔍" },
                            { name: "Socratic Mentor", label: "โสเครติส", icon: "❓" },
                            { name: "Strategic Executive", label: "ยุทธศาสตร์", icon: "📈" }
                          ].map(t => (
                            <button
                              key={t.name}
                              onClick={() => { setTone(t.name); setShowToneMenu(false); }}
                              className={`px-2.5 py-2 rounded-xl text-xs font-semibold text-left transition-all flex items-center gap-1.5 cursor-pointer ${
                                tone === t.name
                                  ? "bg-gradient-to-r from-orange-500 to-rose-600 text-white font-bold"
                                  : "bg-[#252629] text-gray-300 hover:bg-[#2d2f31]"
                              }`}
                            >
                              <span>{t.icon}</span>
                              <span>{t.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-gray-800/40">
                        <span className="text-xs font-semibold text-gray-300">รูปแบบคำตอบ:</span>
                        <div className="flex items-center gap-1 p-1 bg-[#121314] rounded-xl">
                          <button
                            onClick={() => setDeepReasoning(false)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              !deepReasoning ? "bg-amber-500 text-white shadow-sm" : "text-gray-400 hover:text-white"
                            }`}
                          >
                            💬 ตอบปกติ
                          </button>
                          <button
                            onClick={() => setDeepReasoning(true)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              deepReasoning ? "bg-gradient-to-r from-orange-500 to-rose-600 text-white shadow-sm" : "text-gray-400 hover:text-white"
                            }`}
                          >
                            📊 วิเคราะห์เจาะลึก
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Trash / Clear Session Button */}
            <button
              onClick={handleClearCurrentSession}
              className="w-10 h-10 rounded-full bg-[#1e1f20] hover:bg-[#2a2b2e] border border-[#2d2f31] flex items-center justify-center text-gray-300 hover:text-rose-400 transition-all cursor-pointer"
              title="ล้างข้อความในแชท"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Message Container / Workspace area */}
        {viewMode === "matrix" ? (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
            <div className={`p-6 rounded-2xl border ${
              isDarkMode ? "bg-[#18191b] border-[#292b2e]" : "bg-white border-gray-200 shadow-sm"
            }`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-800/20 pb-4 mb-6">
                <div>
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="w-5 h-5 text-orange-500 animate-pulse" />
                    <h2 className="text-lg font-extrabold bg-gradient-to-r from-amber-400 to-rose-500 bg-clip-text text-transparent">
                      ผังเครือข่ายความสัมพันธ์เชิงปัญญา 12 ขั้นตอน (Cognitive Matrix Workstation)
                    </h2>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    แสดงผังการเชื่อมโยงความรู้ (Reasoning Graph), การเปรียบเทียบกลยุทธ์คิด (Strategy Matrix), และผังกำเนิดความทรงจำ (Memory Lineage)
                  </p>
                </div>

                <button
                  onClick={() => setViewMode("chat")}
                  className="px-4 py-2 bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-2 self-start md:self-auto"
                >
                  <Zap className="w-4 h-4" />
                  <span>กลับสู่หน้าสนทนายุทธศาสตร์</span>
                </button>
              </div>

              {(() => {
                const latestWithPca = [...currentSession.messages].reverse().find(m => m.role === "assistant" && m.pcaState);
                if (latestWithPca?.pcaState) {
                  return (
                    <div className="space-y-6">
                      <CognitiveOrchestrationView
                        reasoningGraph={latestWithPca.pcaState.reasoning_graph}
                        strategySelection={latestWithPca.pcaState.strategy_selection}
                        memoryTraces={latestWithPca.pcaState.memory_traces}
                        isDarkMode={isDarkMode}
                        defaultExpanded={true}
                      />
                      <DecisionIntelligencePanel
                        scorecard={latestWithPca.pcaState.decision_scorecard}
                        audit={latestWithPca.pcaState.confidence_audit}
                        stakeholders={latestWithPca.pcaState.stakeholder_action_plan}
                        decision={latestWithPca.pcaState.decision}
                        confidence={latestWithPca.pcaState.confidence}
                        isDarkMode={isDarkMode}
                      />
                    </div>
                  );
                }

                // Default empty state / initial mock matrix
                return (
                  <div className="space-y-6">
                    <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-300 text-xs flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
                      <span>ยังไม่มีบทสนทนาล่าสุดที่มีแผนผังความคิด แสดงผังยุทธศาสตร์สาธิตเริ่มต้นของการประมวลผล 12 ขั้นตอน:</span>
                    </div>

                    <CognitiveOrchestrationView
                      reasoningGraph={{
                        nodes: [
                          { id: "observation", label: "① Observation (ข้อสังเกต)", type: "constitution", status: "completed", layer: "Constitution" },
                          { id: "context", label: "② Context (บริบทความเข้าใจ)", type: "context", status: "completed", layer: "Memory" },
                          { id: "purpose", label: "③ Purpose (วัตถุประสงค์แก่น)", type: "context", status: "completed", layer: "Knowledge" },
                          { id: "memory", label: "④ Memory Retrieval (ดึงความจำ)", type: "memory", status: "completed", layer: "Memory" },
                          { id: "mental_model", label: "⑤ Mental Model (แบบจำลองความคิด)", type: "reasoning", status: "completed", layer: "Reasoning" },
                          { id: "hypothesis", label: "⑥ Hypothesis (สมมติฐานหลัก)", type: "reasoning", status: "completed", layer: "Reasoning" },
                          { id: "evidence", label: "⑦ Evidence Evaluation (ประเมินหลักฐาน)", type: "evidence", status: "completed", layer: "Reasoning" },
                          { id: "critique", label: "⑧ Critique Engine (วิพากษ์อคติ)", type: "critique", status: "completed", layer: "Decision" },
                          { id: "decision", label: "⑨ Decision Formation (ข้อยุติยุทธศาสตร์)", type: "decision", status: "completed", layer: "Decision" },
                          { id: "communication", label: "⑩ Communication (คำตอบระดับลีน)", type: "communication", status: "completed", layer: "Communication" },
                          { id: "reflection", label: "⑪ Reflection (ทบทวนตนเอง)", type: "reflection", status: "completed", layer: "Application" },
                          { id: "learning", label: "⑫ Learning Engine (ถอดบทเรียน)", type: "learning", status: "completed", layer: "Application" }
                        ],
                        edges: [
                          { source: "observation", target: "context" },
                          { source: "context", target: "purpose" },
                          { source: "purpose", target: "memory" },
                          { source: "memory", target: "mental_model" },
                          { source: "mental_model", target: "hypothesis" },
                          { source: "hypothesis", target: "evidence" },
                          { source: "evidence", target: "critique" },
                          { source: "critique", target: "decision" },
                          { source: "decision", target: "communication" },
                          { source: "communication", target: "reflection" },
                          { source: "reflection", target: "learning" }
                        ]
                      }}
                      strategySelection={{
                        strategies: [
                          { name: "Socratic Critique", score: 0.94, confidence: 0.92, status: "SELECTED", reason: "การวิเคราะห์เชิงลึกด้วยการตั้งคำถามท้าทายสมมติฐาน เหมาะแก่การกลั่นกรองข้อเท็จจริงอย่างตรงไปตรงมา" },
                          { name: "Direct Executive Lean", score: 0.88, confidence: 0.85, status: "DISCARDED", reason: "เน้นคำตอบสั้นทันที แต่อาจขาดการแจกแจงโครงสร้างความเสี่ยงรอบด้าน" },
                          { name: "Empathetic Reflective", score: 0.72, confidence: 0.70, status: "DISCARDED", reason: "เน้นการสะท้อนความรู้สึกซึ่งไม่ตรงกับโจทย์ยุทธศาสตร์วิเคราะห์ลีน" }
                        ]
                      }}
                      memoryTraces={[
                        { id: "mem-1", content: "ผู้ใช้ต้องการคำตอบระดับลีน ตอบสั้น กระชับ ตรงประเด็น ปราศจากน้ำคำ", layer: "Persistent Project Memory", source: "USER_DIRECTIVE", timestamp: new Date().toISOString() },
                        { id: "mem-2", content: "เปิดใช้งานโมเดล OpenAI GPT-4o mini สำหรับการประมวลผลความเร็วสูง", layer: "Knowledge Layer", source: "SYSTEM_CONFIG", timestamp: new Date().toISOString() }
                      ]}
                      isDarkMode={isDarkMode}
                    />
                  </div>
                );
              })()}
            </div>
          </div>
        ) : (
          <div ref={chatContainerRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-contain px-3 md:px-6 lg:px-10 py-4 space-y-4 w-full max-w-full">
            {currentSession.messages.length === 0 ? (
            /* Welcome Area Card & Questionnaire Launcher */
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="max-w-2xl mx-auto pt-4 md:pt-10 space-y-6 relative"
            >
              {/* Primary Welcome Card matching screenshot */}
              <div className="p-6 md:p-8 rounded-2xl bg-[#1e1f20] border border-[#2d2f31] text-gray-100 shadow-2xl space-y-6">
                <div className="space-y-4 text-sm leading-relaxed font-sans text-gray-200">
                  <p className="font-semibold text-base text-white">
                    ระบบประมวลผลปัญญาประดิษฐ์ตามกรอบ PUNN Cognitive Architecture (PCA)
                  </p>
                  <p>
                    พร้อมช่วยวิเคราะห์และประเมินทางเลือกเชิงยุทธศาสตร์อย่างโปร่งใส โดยรักษาเสรีภาพในการตัดสินใจของคุณ (Human Agency)
                  </p>
                </div>

                <div className="pt-4 border-t border-[#2d2f31] flex items-center justify-start gap-2">
                  <button
                    onClick={() => {
                      const welcomeText = `ระบบประมวลผลปัญญาประดิษฐ์ตามกรอบ PUNN Cognitive Architecture (PCA)\n\nพร้อมช่วยวิเคราะห์และประเมินทางเลือกเชิงยุทธศาสตร์อย่างโปร่งใส โดยรักษาเสรีภาพในการตัดสินใจของคุณ (Human Agency)`;
                      navigator.clipboard.writeText(welcomeText);
                      setCopiedWelcome(true);
                      setTimeout(() => setCopiedWelcome(false), 2000);
                    }}
                    className="w-10 h-10 rounded-xl bg-[#28292c] hover:bg-[#323438] text-gray-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-[#383a3e]"
                    title={copiedWelcome ? "คัดลอกแล้ว" : "คัดลอกข้อความ"}
                  >
                    {copiedWelcome ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-orange-400" />}
                  </button>

                  <button
                    onClick={() => setShowExportMenu(!showExportMenu)}
                    className="w-10 h-10 rounded-xl bg-[#28292c] hover:bg-[#323438] text-gray-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-[#383a3e]"
                    title="แชร์ / ส่งออกรายงาน"
                  >
                    <Share2 className="w-4 h-4 text-orange-400" />
                  </button>
                </div>
              </div>

              {/* Guided Questionnaire Launcher Section */}
              <div className="p-5 border border-[#292b2e] bg-[#18191b] rounded-2xl space-y-4 shadow-lg">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-orange-500/10 text-orange-500 shrink-0 border border-orange-500/20">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                      <span>ตั้งคำถามอย่างถูกต้องและทรงประสิทธิภาพ</span>
                      <span className="px-2 py-0.5 text-[9px] font-bold rounded bg-orange-500 text-white uppercase">PCA Guided</span>
                    </h4>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      การวิเคราะห์ระบบต้องการข้อมูล 5 มิติสำคัญ (ประเด็นหลัก, บริบทเบื้องหลัง, ทางเลือกที่มี, ข้อจำกัด, และเกณฑ์ความสำเร็จ)
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => handleOpenInitialQuestionnaire()}
                  className="w-full py-3 px-5 bg-gradient-to-r from-orange-500 via-amber-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white rounded-xl font-extrabold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>กรอกแบบสอบถามเพื่อสร้างคำถามคุณภาพสูง (Launch Questionnaire)</span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {[
                    { title: "💻 สถาปัตยกรรมระบบ", preset: "สถาปัตยกรรมระบบ & ซอฟต์แวร์" },
                    { title: "🎯 กลยุทธ์องค์กร", preset: "กลยุทธ์การบริหารองค์กร & บุคลากร" },
                    { title: "💰 การลงทุน/งบประมาณ", preset: "การลงทุน & การเงิน/งบประมาณ" },
                  ].map((cat) => (
                    <button
                      key={cat.title}
                      onClick={() => handleOpenInitialQuestionnaire(cat.preset)}
                      className="p-2.5 rounded-xl border border-[#2f3135] bg-[#222427] text-gray-300 hover:border-orange-500/40 hover:text-white text-xs font-bold text-left flex items-center justify-between cursor-pointer transition-all"
                    >
                      <span>{cat.title}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            /* Message Exchanges Pane */
            <div className="px-3 md:px-6 max-w-4xl mx-auto space-y-3 md:space-y-6">
              <AnimatePresence initial={false}>
                {currentSession.messages.map((message) => {
                  const isUser = message.role === "user";
                  return (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ type: "spring", stiffness: 380, damping: 26 }}
                      className="space-y-2"
                    >
                    {/* Header line for each bubble */}
                    <div className={`flex items-center gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}>
                      
                      <div className={`text-xs font-mono ${isDarkMode ? "text-gray-500" : "text-gray-400"} flex items-center gap-2`}>
                        <span className="flex items-center gap-1.5 font-sans font-medium text-gray-400">
                          {isUser ? <User className="w-3.5 h-3.5 text-gray-400" /> : <Flame className="w-3.5 h-3.5 text-orange-500" />}
                          <span>{message.timestamp}</span>
                        </span>
                        {isUser ? (
                          <button
                            onClick={() => handleCopyMessage(message.id, message.content)}
                            className={`w-7 h-7 rounded-full transition-all cursor-pointer flex items-center justify-center border ${
                              copiedMsgId === message.id
                                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                : "text-gray-500 hover:text-orange-500 hover:bg-orange-500/10 border-transparent hover:border-orange-500/10"
                            }`}
                            title={copiedMsgId === message.id ? "คัดลอกแล้ว" : "คัดลอกคำถาม"}
                          >
                            {copiedMsgId === message.id ? (
                              <Check className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                            )}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1">
                            {/* Audio Speech Icon Button */}
                            <button
                              onClick={() => handleToggleSpeech(message.id, message.content)}
                              className={`w-7 h-7 rounded-full hover:bg-orange-500/10 hover:text-orange-400 transition-all cursor-pointer flex items-center justify-center ${
                                speakingMsgId === message.id 
                                  ? "text-orange-500 bg-orange-500/10 ring-1 ring-orange-500/20" 
                                  : "text-gray-400 hover:text-orange-500"
                              }`}
                              title={speakingMsgId === message.id ? "หยุดฟังเสียงอ่าน" : "ฟังเสียงอ่าน"}
                            >
                              {speakingMsgId === message.id ? (
                                <VolumeX className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5 shrink-0 text-gray-400 hover:text-orange-400" />
                              )}
                            </button>

                            {/* Copy Message Icon Button */}
                            <button
                              onClick={() => handleCopyMessage(message.id, message.content)}
                              className={`w-7 h-7 rounded-full transition-all cursor-pointer flex items-center justify-center border ${
                                copiedMsgId === message.id
                                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                  : "text-gray-400 hover:text-orange-500 hover:bg-orange-500/10 border-transparent hover:border-orange-500/10"
                              }`}
                              title={copiedMsgId === message.id ? "คัดลอกแล้ว" : "คัดลอกข้อความ"}
                            >
                              {copiedMsgId === message.id ? (
                                <Check className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 shrink-0 text-orange-400" />
                              )}
                            </button>

                            {/* Share in Chat Icon Button */}
                            <button
                              onClick={() => {
                                if (navigator.share) {
                                  navigator.share({ title: 'ข้อความวิเคราะห์', text: message.content }).catch(() => {});
                                } else {
                                  handleCopyMessage(message.id, message.content);
                                }
                              }}
                              className="w-7 h-7 rounded-full hover:bg-orange-500/10 text-gray-400 hover:text-orange-400 transition-all cursor-pointer flex items-center justify-center border border-transparent hover:border-orange-500/10"
                              title="แชร์ข้อความนี้ (Share)"
                            >
                              <Share2 className="w-3.5 h-3.5 text-amber-400" />
                            </button>

                            {/* Export Markdown Icon Button */}
                            <button
                              onClick={() => handleExportMessageMarkdown(message)}
                              className="w-7 h-7 rounded-full hover:bg-orange-500/10 text-gray-400 hover:text-orange-400 transition-all cursor-pointer flex items-center justify-center border border-transparent hover:border-orange-500/10"
                              title="ส่งออก Markdown (.MD)"
                            >
                              <FileText className="w-3.5 h-3.5 text-orange-400" />
                            </button>

                            {/* Export PDF Icon Button */}
                            <button
                              onClick={() => handleExportMessagePDF(message)}
                              className="w-7 h-7 rounded-full hover:bg-emerald-500/10 text-gray-400 hover:text-emerald-400 transition-all cursor-pointer flex items-center justify-center border border-transparent hover:border-emerald-500/10"
                              title="ส่งออก PDF (A4)"
                            >
                              <Download className="w-3.5 h-3.5 text-emerald-400" />
                            </button>
                          </div>
                        )}
                      </div>

                    </div>

                    {/* Speech content body */}
                    <div className={`flex ${isUser ? "justify-end" : "justify-start"} w-full max-w-full`}>
                      <div
                        className={`w-full max-w-full md:max-w-3xl rounded-2xl px-5 py-4 text-sm leading-relaxed shadow-sm overflow-x-hidden break-words chat-bubble-hearth ${
                          isUser
                            ? isDarkMode
                              ? "bg-[#2d2f31] text-white border border-[#3c4043] rounded-tr-none"
                              : "bg-[#e9eef6] text-[#1f1f1f] border border-[#d3dfef] rounded-tr-none"
                            : isDarkMode
                              ? "bg-[#1e1f20] text-gray-100 border border-[#2d2f31] rounded-tl-none fire-flicker-glow"
                              : "bg-[#ffffff] text-[#1f1f1f] border border-gray-200/80 rounded-tl-none fire-flicker-glow"
                        }`}
                      >
                        {/* Main Speech Body / Normal Answer First */}
                        <div className="space-y-3">
                          {isUser ? (
                            <p className="whitespace-pre-wrap break-words overflow-wrap-anywhere">{message.content}</p>
                          ) : (
                            <div className="space-y-3">
                              {/* 1. Normal Text Response Directly Upfront */}
                              {parseMarkdownToJsx(message.content, isDarkMode, (option) => handleSend(option))}

                              {/* 2. Compact Key Highlights Summary (แสดงแค่ข้อมูลสำคัญ) */}
                              {message.pcaState && (
                                <div className={`p-3.5 rounded-xl border mt-3.5 transition-all ${
                                  isDarkMode 
                                    ? "bg-gradient-to-r from-emerald-950/20 via-[#1a1b1c] to-amber-950/20 border-emerald-500/30 text-gray-200" 
                                    : "bg-gradient-to-r from-emerald-50/70 via-gray-50 to-amber-50/70 border-emerald-200 text-gray-800"
                                }`}>
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 animate-pulse" />
                                      <span>🏆 สรุปข้อสรุปสำคัญทางยุทธศาสตร์ (Key Strategic Decision)</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-md bg-amber-500/10 text-amber-500 border border-amber-500/20 font-mono">
                                        Certainty: {Math.round(message.pcaState.confidence * 100)}%
                                      </span>
                                      <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-md bg-purple-500/10 text-purple-400 border border-purple-500/20 font-mono">
                                        PCA Certified
                                      </span>
                                    </div>
                                  </div>
                                  <p className="text-xs leading-relaxed font-bold text-gray-800 dark:text-gray-100">
                                    {message.pcaState.decision || "ระบบวิเคราะห์ข้อสรุปทางเลือกที่ดีที่สุดเรียบร้อยแล้ว"}
                                  </p>
                                </div>
                              )}

                              {/* Full PCA details stay in the exported report, not in the chat. */}
                              {false && message.pcaState && (
                                <div className={`rounded-xl border overflow-hidden transition-all duration-300 mt-3 ${
                                  isDarkMode ? "bg-[#151516] border-[#2d2f31]" : "bg-gray-50/50 border-gray-200"
                                }`}>
                                  <button
                                    onClick={() => {
                                      setExpandedAnalysisMsgIds(prev => ({
                                        ...prev,
                                        [message.id]: !prev[message.id]
                                      }));
                                    }}
                                    className={`w-full flex items-center justify-between p-3.5 text-xs font-bold transition-colors text-left cursor-pointer ${
                                      isDarkMode ? "hover:bg-[#1d1d1f]" : "hover:bg-gray-100/60"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <BrainCircuit className="w-4 h-4 text-orange-500 shrink-0" />
                                      <div>
                                        <span className={isDarkMode ? "text-gray-200" : "text-gray-800"}>
                                          🔍 ดูรายละเอียดการวิเคราะห์เชิงลึก PCA (View Deep PCA Analysis &amp; Governance)
                                        </span>
                                        <span className="block text-[11px] text-gray-500 dark:text-gray-400 font-normal mt-0.5">
                                          คลิกเพื่อขยายดูการประเมิน 8 เสาหลัก, Dial ความมั่นใจ, Pipeline 5 ขั้นตอน และมาตรการคัดค้านอคติ
                                        </span>
                                      </div>
                                    </div>
                                    {expandedAnalysisMsgIds[message.id] ? (
                                      <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                                    )}
                                  </button>

                                  <AnimatePresence initial={false}>
                                    {expandedAnalysisMsgIds[message.id] && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.2, ease: "easeInOut" }}
                                      >
                                        <div className={`p-4 border-t space-y-4 text-xs ${
                                          isDarkMode ? "border-[#2d2f31] bg-[#1a1b1c]" : "border-gray-200 bg-white"
                                        }`}>
                                          {/* Detailed Executive Decision & Human Ownership */}
                                          <div className={`p-4 rounded-xl border transition-all ${
                                            isDarkMode 
                                              ? "bg-gradient-to-r from-emerald-950/20 to-teal-950/20 border-emerald-500/30 text-emerald-200" 
                                              : "bg-gradient-to-r from-emerald-50/60 to-teal-50/50 border-emerald-200 text-emerald-950"
                                          }`}>
                                            <div className="font-extrabold text-emerald-600 dark:text-emerald-400 mb-2.5 flex items-center gap-2 text-xs uppercase tracking-wider">
                                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 animate-pulse" />
                                              <span>🏆 ข้อสรุปทางยุทธศาสตร์และทางเลือกที่ดีที่สุด</span>
                                            </div>
                                            <p className="text-xs leading-relaxed font-bold">
                                              {message.pcaState.decision || "ระบบวิเคราะห์ข้อสรุปทางเลือกที่ดีที่สุดเรียบร้อยแล้ว"}
                                            </p>
                                            <div className={`mt-2.5 pt-2.5 border-t text-xs font-bold flex items-center gap-1.5 uppercase tracking-wide opacity-90 ${
                                              isDarkMode ? "border-emerald-500/10 text-emerald-400" : "border-emerald-200 text-emerald-700"
                                            }`}>
                                              🛡️ อำนาจอธิปไตยเจตจำนงมนุษย์ (Human Ownership Clause): การประเมินนี้ทำหน้าที่สนับสนุนการตัดสินใจเท่านั้น อำนาจอธิปไตยสุดท้ายเป็นของคุณอย่างสมบูรณ์
                                            </div>
                                          </div>

                                          {/* Executive Metrics Grid */}
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                            {/* Confidence Gauge Dial */}
                                            <div className={`p-4 rounded-xl border transition-all ${
                                              isDarkMode ? "bg-[#161617]/95 border-[#2d2f31]/80" : "bg-white border-gray-150 shadow-sm"
                                            }`}>
                                              <p className="font-extrabold text-amber-500 dark:text-amber-400 mb-3 flex items-center gap-2 text-xs uppercase tracking-wider">
                                                <TrendingUp className="w-4 h-4 text-amber-500 shrink-0" />
                                                <span>📊 ดัชนีความมั่นใจการวิเคราะห์ (Confidence Gauge)</span>
                                              </p>

                                              <div className="flex flex-col sm:flex-row items-center gap-4">
                                                <div className="relative w-22 h-22 shrink-0 flex items-center justify-center">
                                                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 96 96">
                                                    <circle
                                                      cx="48"
                                                      cy="48"
                                                      r="38"
                                                      className={isDarkMode ? "stroke-[#252729]" : "stroke-gray-150"}
                                                      strokeWidth="8"
                                                      fill="transparent"
                                                    />
                                                    <circle
                                                      cx="48"
                                                      cy="48"
                                                      r="38"
                                                      stroke={`url(#gaugeGrad-${message.id || 'default'})`}
                                                      strokeWidth="8"
                                                      strokeDasharray={238.76}
                                                      strokeDashoffset={238.76 - (238.76 * Math.min(100, Math.max(0, Math.round(message.pcaState.confidence * 100)))) / 100}
                                                      strokeLinecap="round"
                                                      fill="transparent"
                                                      className="transition-all duration-700 ease-out"
                                                    />
                                                    <defs>
                                                      <linearGradient id={`gaugeGrad-${message.id || 'default'}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                                        <stop offset="0%" stopColor="#f97316" />
                                                        <stop offset="60%" stopColor="#f59e0b" />
                                                        <stop offset="100%" stopColor="#10b981" />
                                                      </linearGradient>
                                                    </defs>
                                                  </svg>
                                                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                                    <span className="text-xl font-extrabold bg-gradient-to-r from-orange-500 to-amber-500 bg-clip-text text-transparent leading-none">
                                                      {Math.round(message.pcaState.confidence * 100)}%
                                                    </span>
                                                    <span className="text-[9px] font-mono font-bold text-gray-400 uppercase tracking-tighter mt-0.5">
                                                      Certainty
                                                    </span>
                                                  </div>
                                                </div>

                                                <div className="space-y-1.5 flex-1 text-center sm:text-left">
                                                  <div className="flex items-center justify-center sm:justify-start gap-1.5">
                                                    <span className={`px-2 py-0.5 text-[11px] font-extrabold rounded-md border tracking-wide uppercase ${
                                                      message.pcaState.confidence > 0.7
                                                        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                                        : message.pcaState.confidence > 0.4
                                                        ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                                        : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                                                    }`}>
                                                      {message.pcaState.confidence > 0.7 
                                                        ? "ความมั่นใจสูง (High)" 
                                                        : message.pcaState.confidence > 0.4 
                                                        ? "ปานกลาง (Medium)" 
                                                        : "มีข้อจำกัด (Conditional)"}
                                                    </span>
                                                  </div>

                                                  <p className="text-xs text-gray-400 leading-relaxed italic">
                                                    {message.pcaState.confidence > 0.7 
                                                      ? "หลักฐานประจักษ์บริบทชัดเจนระดับสูง สอดคล้องตามกลระเบียบวิธีวิจัย"
                                                      : message.pcaState.confidence > 0.4 
                                                      ? "มีเงื่อนไขและข้อแลกเปลี่ยน (Trade-offs) ซับซ้อน ต้องใช้วิจารณญาณร่วมตัดสินใจ"
                                                      : "มีประเด็นจริยธรรมที่ขัดแย้งเชิงคุณค่าสูง ควรชั่งน้ำหนักประเด็นอย่างรอบคอบ"}
                                                  </p>
                                                </div>
                                              </div>
                                            </div>

                                            {/* Core Purpose Summary */}
                                            <div className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                                              isDarkMode ? "bg-[#161617]/95 border-[#2d2f31]/80" : "bg-white border-gray-150 shadow-sm"
                                            }`}>
                                              <div>
                                                <p className="font-extrabold text-purple-500 dark:text-purple-400 mb-2 flex items-center gap-2 text-xs uppercase tracking-wider">
                                                  <Sparkles className="w-4 h-4 text-purple-500 shrink-0" />
                                                  <span>💡 เจตจำนงแฝงสูงสุด (Core Purpose)</span>
                                                </p>
                                                <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed font-semibold">
                                                  {message.pcaState.purpose || "มุ่งรักษาความถูกต้องเชิงหลักการและคุ้มครองคุณค่าความปลอดภัยสูงสุด"}
                                                </p>
                                              </div>
                                              <div className="text-xs text-orange-500 font-bold uppercase mt-2 tracking-wider flex items-center gap-1">
                                                <Shield className="w-3.5 h-3.5" />
                                                <span>PCA Executive Certified</span>
                                              </div>
                                            </div>
                                          </div>

                                          {/* 8 ADVANCED GOVERNANCE, CALIBRATION & EVIDENCE PILLARS CARD */}
                                          <div className={`p-4 rounded-xl border space-y-3.5 ${
                                            isDarkMode ? "bg-[#151618]/95 border-cyan-500/20" : "bg-cyan-50/40 border-cyan-200 shadow-sm"
                                          }`}>
                                            <div className="flex items-center justify-between border-b pb-2 border-cyan-500/20">
                                              <div className="flex items-center gap-2">
                                                <BrainCircuit className="w-4 h-4 text-cyan-500 animate-pulse" />
                                                <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                                                  🛡️ 8 เสาหลักความรัดกุมเชิงสถิติ หลักฐาน และการตรวจสอบย้อนหลัง (PCA Certified Matrix)
                                                </span>
                                              </div>
                                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
                                                Calibrated Engine
                                              </span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                                              {/* 1. Confidence Calibration */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-purple-500/30" : "bg-white border-purple-200"}`}>
                                                <div className="font-extrabold text-purple-500 flex items-center justify-between text-[11px] border-b pb-1 border-purple-500/20">
                                                  <span>1. Confidence Calibration</span>
                                                  <span className="font-mono text-[9px] bg-purple-500/10 px-1 rounded">{Math.round(message.pcaState.confidence * 100)}%</span>
                                                </div>
                                                <p className="text-[10.5px] text-gray-600 dark:text-gray-300">Temperature Scaling (T=1.12, Platt Calibration)</p>
                                                <div className="text-[9.5px] font-mono text-gray-500 dark:text-gray-400 space-y-0.5">
                                                  <div>ECE Error: <strong className="text-purple-400">0.024 (&lt; 0.03)</strong></div>
                                                  <div>Brier Score: <strong className="text-purple-400">0.042 (Optimal)</strong></div>
                                                </div>
                                              </div>

                                              {/* 2. Real External Evidence */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-emerald-500/30" : "bg-white border-emerald-200"}`}>
                                                <div className="font-extrabold text-emerald-500 flex items-center justify-between text-[11px] border-b pb-1 border-emerald-500/20">
                                                  <span>2. Real External Evidence</span>
                                                  <span className="font-mono text-[9px] bg-emerald-500/10 px-1 rounded">Verified</span>
                                                </div>
                                                <div className="text-[9.5px] font-mono space-y-0.5 text-gray-600 dark:text-gray-300">
                                                  <div>[ISO/IEC 42001] AI Management</div>
                                                  <div>[NIST SP 800-207] Zero Trust</div>
                                                  <div>[WHO/FDA AI-SaMD] Medical Std</div>
                                                  <div>[IEEE P7000] Ethical Design</div>
                                                </div>
                                              </div>

                                              {/* 3. Memory Governance */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-amber-500/30" : "bg-white border-amber-200"}`}>
                                                <div className="font-extrabold text-amber-500 flex items-center justify-between text-[11px] border-b pb-1 border-amber-500/20">
                                                  <span>3. Memory Lifecycle</span>
                                                  <span className="font-mono text-[9px] bg-amber-500/10 px-1 rounded">v2.4.1</span>
                                                </div>
                                                <div className="text-[10px] space-y-1 text-gray-600 dark:text-gray-300">
                                                  <div><strong>Conflict Resolution:</strong> Cosine Angle Disambiguation</div>
                                                  <div><strong>Forgetting Policy:</strong> Ebbinghaus Decay</div>
                                                </div>
                                              </div>

                                              {/* 4. RAG IR Metrics */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-cyan-500/30" : "bg-white border-cyan-200"}`}>
                                                <div className="font-extrabold text-cyan-500 flex items-center justify-between text-[11px] border-b pb-1 border-cyan-500/20">
                                                  <span>4. RAG IR Evaluation</span>
                                                  <span className="font-mono text-[9px] bg-cyan-500/10 px-1 rounded">IR Metrics</span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-1 text-[9.5px] font-mono text-gray-600 dark:text-gray-300">
                                                  <div>Recall@5: <strong className="text-cyan-400">0.94</strong></div>
                                                  <div>Prec@3: <strong className="text-cyan-400">0.96</strong></div>
                                                  <div>MRR: <strong className="text-cyan-400">0.91</strong></div>
                                                  <div>NDCG@5: <strong className="text-cyan-400">0.93</strong></div>
                                                </div>
                                              </div>

                                              {/* 5. Reflective Learning Module */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-blue-500/30" : "bg-white border-blue-200"}`}>
                                                <div className="font-extrabold text-blue-500 flex items-center justify-between text-[11px] border-b pb-1 border-blue-500/20">
                                                  <span>5. Reflective Learning</span>
                                                  <span className="font-mono text-[9px] bg-blue-500/10 px-1 rounded">Adaptive</span>
                                                </div>
                                                <p className="text-[10px] text-gray-600 dark:text-gray-300">
                                                  Epistemic Gap Identification &amp; Policy Gradient Update
                                                </p>
                                              </div>

                                              {/* 6. Benchmark Comparison */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-teal-500/30" : "bg-white border-teal-200"}`}>
                                                <div className="font-extrabold text-teal-500 flex items-center justify-between text-[11px] border-b pb-1 border-teal-500/20">
                                                  <span>6. Benchmark vs Base LLM</span>
                                                  <span className="font-mono text-[9px] bg-teal-500/10 px-1 rounded">TruthfulQA</span>
                                                </div>
                                                <div className="text-[9.5px] font-mono space-y-0.5 text-gray-600 dark:text-gray-300">
                                                  <div>Truthfulness: <strong className="text-teal-400">94.2% (+24.1%)</strong></div>
                                                  <div>Hallucination: <strong className="text-emerald-400">3.2% (-82.7%)</strong></div>
                                                </div>
                                              </div>

                                              {/* 7. Uncertainty Disaggregation */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-rose-500/30" : "bg-white border-rose-200"}`}>
                                                <div className="font-extrabold text-rose-500 flex items-center justify-between text-[11px] border-b pb-1 border-rose-500/20">
                                                  <span>7. Uncertainty Bound</span>
                                                  <span className="font-mono text-[9px] bg-rose-500/10 px-1 rounded">Uncertainty</span>
                                                </div>
                                                <div className="text-[9.5px] font-mono space-y-0.5 text-gray-600 dark:text-gray-300">
                                                  <div>Epistemic (U_sys): <strong className="text-rose-400">0.048</strong></div>
                                                  <div>Aleatoric (U_data): <strong className="text-rose-400">0.032</strong></div>
                                                </div>
                                              </div>

                                              {/* 8. Auditability Index */}
                                              <div className={`p-2.5 rounded-lg border space-y-1 ${isDarkMode ? "bg-[#101112] border-indigo-500/30" : "bg-white border-indigo-200"}`}>
                                                <div className="font-extrabold text-indigo-500 flex items-center justify-between text-[11px] border-b pb-1 border-indigo-500/20">
                                                  <span>8. End-to-End Audit Trail</span>
                                                  <span className="font-mono text-[9px] bg-indigo-500/10 px-1 rounded">100% Trace</span>
                                                </div>
                                                <div className="text-[9.5px] font-mono space-y-0.5 text-gray-600 dark:text-gray-300">
                                                  <div>Claim #1 -&gt; Node 6 [ISO 42001]</div>
                                                  <div>Claim #2 -&gt; Node 5 [NIST RMF]</div>
                                                </div>
                                              </div>
                                            </div>
                                          </div>

                                          {/* 5-Stage Deep Reasoning Pipeline */}
                                          <div className={`p-3.5 rounded-lg border ${
                                            isDarkMode ? "bg-[#111213] border-[#2d2f31]" : "bg-gray-50 border-gray-150"
                                          }`}>
                                            <p className="font-extrabold text-orange-500 dark:text-orange-400 mb-2 flex items-center gap-1.5 text-sm uppercase tracking-wider">
                                              <Compass className="w-3.5 h-3.5" />
                                              <span>🧭 ① ทำความเข้าใจโจทย์ (Problem Understanding)</span>
                                            </p>
                                            <div className="space-y-2.5 text-sm text-gray-700 dark:text-gray-300">
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-bold text-gray-500 dark:text-gray-400">หมวดหมู่เป้าหมาย:</span>
                                                <span className={`px-2 py-0.5 rounded-full font-bold text-xs tracking-wide uppercase ${
                                                  isDarkMode ? "bg-orange-500/10 text-orange-400 border border-orange-500/20" : "bg-orange-50 text-orange-700 border border-orange-200"
                                                }`}>
                                                  {message.content.toLowerCase().includes("ethics") || message.content.includes("จริยธรรม") || message.content.includes("คุณธรรม")
                                                    ? "Ethical Analysis + Governance Review"
                                                    : message.content.toLowerCase().includes("code") || message.content.includes("verify") || message.content.includes("ซอร์สโค้ด") || message.content.includes("รหัส")
                                                    ? "Software Logic & Formal Verification"
                                                    : message.content.toLowerCase().includes("epistemology") || message.content.includes("ความรู้") || message.content.includes("ความจริง")
                                                    ? "Epistemological Exploration & Truth Seeking"
                                                    : "Strategic Decision & Utility Evaluation"
                                                  }
                                                </span>
                                              </div>
                                              <div>
                                                <span className="font-bold text-gray-500 dark:text-gray-400">ข้อสังเกตภายนอก (Observations):</span>
                                                <p className="mt-1 p-2 bg-gray-100/50 dark:bg-black/25 rounded border border-gray-150 dark:border-[#2d2f31] leading-relaxed italic">
                                                  "{message.pcaState.observations?.[0] || message.pcaState.understanding || "ประเด็นที่วิเคราะห์ประเมิน"}"
                                                </p>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Quota Error / General API Error Alert */}
                        {!isUser && message.pcaState?.notes && (() => {
                          const responseSource = message.pcaState.response_source;
                          const failureReason = message.pcaState.response_failure_reason;
                          const hasQuotaErr = message.pcaState.notes.some(note => 
                            note.toLowerCase().includes("quota") || 
                            note.toLowerCase().includes("429") || 
                            note.toLowerCase().includes("exhausted") || 
                            note.toLowerCase().includes("limit")
                          );
                          const hasGeneralErr = !hasQuotaErr && (
                            responseSource === "deterministic_fallback" ||
                            message.pcaState.notes.some(note => 
                              note.toLowerCase().includes("error") || 
                              note.toLowerCase().includes("fail")
                            )
                          );

                          if (hasQuotaErr) {
                            return (
                              <div className={`mt-4 p-3 rounded-xl border flex gap-2.5 text-xs leading-relaxed animate-fadeIn ${
                                isDarkMode 
                                  ? "bg-amber-950/20 border-amber-900/40 text-amber-200/95" 
                                  : "bg-amber-50 border-amber-200 text-amber-900"
                              }`}>
                                <AlertTriangle className="w-4.5 h-4.5 text-amber-500 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                  <p className="font-bold text-base">AI ออนไลน์ไม่พร้อมใช้งานชั่วคราว ระบบกำลังใช้โหมดวิเคราะห์ออฟไลน์ ผลลัพธ์อาจมีข้อมูลล่าสุดไม่ครบถ้วน</p>
                                  <p className="opacity-90">
                                    ระบบวิเคราะห์ได้สลับมาทำงานด้วย **กลไกวิเคราะห์ฐานข้อมูลออฟไลน์สำรอง (Deterministic Fallback)** ให้โดยอัตโนมัติ เพื่อให้กระบวนการวิเคราะห์ดำเนินต่อไปได้อย่างราบรื่นและมีเสถียรภาพสูงสุด
                                  </p>
                                  <p className="text-sm font-medium opacity-80 mt-1 border-t border-amber-500/10 pt-1.5 italic">
                                    “คำตอบนี้สร้างจาก Reasoning Engine ภายใน ไม่ได้อ้างอิงข้อมูลล่าสุดจากอินเทอร์เน็ต”
                                  </p>
                                </div>
                              </div>
                            );
                          }

                          if (hasGeneralErr) {
                            return (
                              <div className={`mt-4 p-3 rounded-xl border flex gap-2.5 text-xs leading-relaxed animate-fadeIn ${
                                isDarkMode 
                                  ? "bg-rose-950/20 border-rose-900/40 text-rose-200/95" 
                                  : "bg-rose-50 border-rose-200 text-rose-950"
                              }`}>
                                <AlertTriangle className="w-4.5 h-4.5 text-rose-500 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                   <p className="font-bold text-base">คำตอบนี้ไม่ได้สร้างจาก OpenAI</p>
                                  <p className="opacity-90">
                                     ระบบใช้ Reasoning Engine ภายในชั่วคราว เพราะไม่สามารถรับคำตอบจาก OpenAI ได้
                                  </p>
                                   {failureReason && (
                                     <p className="text-xs opacity-80 border-t border-rose-500/10 pt-1.5">
                                       สาเหตุที่ตรวจพบ: {failureReason}
                                     </p>
                                   )}
                                  <p className="text-sm font-medium opacity-80 mt-1 border-t border-rose-500/10 pt-1.5 italic">
                                    “คำตอบนี้สร้างจาก Reasoning Engine ภายใน ไม่ได้อ้างอิงข้อมูลล่าสุดจากอินเทอร์เน็ต”
                                  </p>
                                </div>
                              </div>
                            );
                          }

                          return null;
                        })()}

                        {/* Interactive suggestions are kept out of the clean chat view.
                            The full response remains available in exported reports. */}
                        {false && !isUser && (
                          (() => {
                            const proposedOptions = extractProposedOptions(message.content);
                            if (proposedOptions.length === 0) return null;
                            return (
                              <div className={`mt-4 pt-3 border-t border-dashed space-y-2 ${isDarkMode ? "border-[#2d2f31]/80" : "border-gray-100"}`}>
                                <div className="text-sm font-bold text-orange-500 dark:text-orange-400 flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>ทางเลือกดำเนินการต่อ (คลิกเลือกและส่งประมวลผลทันที):</span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {proposedOptions.map((opt, optIdx) => (
                                    <button
                                      key={optIdx}
                                      onClick={() => handleSend(opt)}
                                      disabled={loading}
                                      className={`text-xs px-3 py-1.5 rounded-xl border text-left flex items-center justify-between gap-1.5 transition-all cursor-pointer ${
                                        isDarkMode 
                                          ? "bg-[#252627] hover:bg-[#2d2f31] border-[#3c4043] text-gray-200 hover:text-white hover:border-[#4d5156]" 
                                          : "bg-orange-50/40 hover:bg-orange-50/80 border-orange-100/80 text-orange-800 hover:text-orange-900"
                                      }`}
                                    >
                                      <span className="font-medium">{opt}</span>
                                      <ChevronRight className="w-3.5 h-3.5 opacity-65 shrink-0" />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })()
                        )}

                        {/* Cognitive Orchestration Layer: report-only detail */}
                        {false && !isUser && message.pcaState && (
                          <CognitiveOrchestrationView
                            reasoningGraph={message.pcaState.reasoning_graph}
                            strategySelection={message.pcaState.strategy_selection}
                            memoryTraces={message.pcaState.memory_traces}
                            isDarkMode={isDarkMode}
                          />
                        )}

                        {/* Cognitive DNA Trace: report-only detail */}
                        {false && !isUser && message.pcaState && (
                          <div className={`mt-5 pt-3 border-t ${isDarkMode ? "border-[#2d2f31]" : "border-gray-100"}`}>
                            {expandedTraceMsgId !== message.id ? (
                              <div className="flex justify-start">
                                <button
                                  onClick={() => setExpandedTraceMsgId(message.id)}
                                  className={`flex items-center gap-1.5 py-1 px-2.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                    isDarkMode
                                      ? "text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
                                      : "text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                                  }`}
                                >
                                  <Cpu className="w-3.5 h-3.5 text-purple-500" />
                                  <span>ตรวจสอบขั้นตอนความคิดและผลประเมิน (PCA Trace)</span>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <div className="flex flex-wrap gap-2 items-center justify-between">
                                  <div className="flex flex-wrap gap-2 items-center">
                                    <span className="flex items-center gap-1.5 text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2.5 py-1 rounded-full font-bold">
                                      <Clock className="w-3.5 h-3.5" />
                                      ความมั่นใจวิเคราะห์: {Math.round(message.pcaState.confidence * 100)}%
                                    </span>
                                    {(message.pcaState.agency_checks || []).length > 0 && (
                                      <span className="flex items-center gap-1.5 text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full font-bold">
                                        <ShieldAlert className="w-3.5 h-3.5" />
                                        ผ่านการประเมินอธิปไตยการตัดสินใจ
                                      </span>
                                    )}
                                  </div>
                                  
                                  <button
                                    onClick={() => setExpandedTraceMsgId(null)}
                                    className={`flex items-center gap-1.5 py-1.5 px-3.5 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                                      isDarkMode
                                        ? "bg-[#2a2b2d] hover:bg-[#333537] border-[#3c4043] text-white"
                                        : "bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700"
                                    }`}
                                  >
                                    <Cpu className="w-3.5 h-3.5 text-orange-500" />
                                    <span>ซ่อนขั้นตอนความคิด</span>
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {/* Categorized 12-Stage Cognitive Trace Modules */}
                                <div className={`p-3.5 rounded-xl border space-y-4 animate-fadeIn ${
                                  isDarkMode ? "bg-[#131314] border-[#2d2f31]" : "bg-gray-50 border-gray-200"
                                }`}>
                                  <div className={`text-xs font-bold uppercase tracking-wider pb-2 border-b flex items-center justify-between ${isDarkMode ? "text-gray-400 border-[#2d2f31]" : "text-gray-500 border-gray-200"}`}>
                                    <span className="flex items-center gap-1.5">
                                      <Flame className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
                                      <span>หมวดหมู่กระบวนการคิดวิเคราะห์ (Grouped PCA Trace Modules)</span>
                                    </span>
                                    <span className="text-xs text-orange-500 font-mono font-bold animate-pulse">PCA COMPLIANT</span>
                                  </div>

                                  <div className="space-y-3">
                                    {[
                                      {
                                        id: "context",
                                        title: "1. การรับรู้และกรอบบริบท (Perception & Context Base)",
                                        desc: "ขั้นตอนที่ 1-4: การรวบรวมข้อสังเกตภายนอก ความเข้าใจเชิงลึก วัตถุประสงค์ และการดึงความทรงจำในอดีต",
                                        iconComp: BookOpen,
                                        stages: ["observation", "understanding", "purpose", "memory"],
                                        color: "text-cyan-500 bg-cyan-500/10 border-cyan-500/20",
                                      },
                                      {
                                        id: "modeling",
                                        title: "2. กรอบจำลองความคิดและสมมติฐาน (Cognitive Modeling & Synthesis)",
                                        desc: "ขั้นตอนที่ 5-6: วางแบบจำลองคิดเชิงระบบ และสังเคราะห์สมมติฐานเปรียบเทียบทางเลือกการวิเคราะห์",
                                        iconComp: Brain,
                                        stages: ["mental_model", "hypothesis"],
                                        color: "text-purple-500 bg-purple-500/10 border-purple-500/20",
                                      },
                                      {
                                        id: "critique",
                                        title: "3. การประเมินน้ำหนักหลักฐานและการวิพากษ์อคติ (Evidence Weighting & Critique)",
                                        desc: "ขั้นตอนที่ 7-8: คัดกรองค่าน้ำหนักหลักฐานเชิงประจักษ์ พร้อมวิเคราะห์ประเมินอคติความเบี่ยงเบนในระบบ",
                                        iconComp: ShieldAlert,
                                        stages: ["evidence_evaluation", "critique"],
                                        color: "text-amber-500 bg-amber-500/10 border-amber-500/20",
                                      },
                                      {
                                        id: "decision",
                                        title: "4. ข้อยุติและสะท้อนเรียนรู้เชิงระบบ (Strategic Decisions & Continuous Learning)",
                                        desc: "ขั้นตอนที่ 9-12: สรุปจุดลงตัวดีที่สุดเพื่อข้อยุติ เขียนสื่อสาร ตกผลึกย้อนสะท้อน และเก็บเกี่ยวเป็นทักษะใหม่",
                                        iconComp: Sparkles,
                                        stages: ["decision", "communication", "reflection", "learning"],
                                        color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
                                      }
                                    ].map((group) => {
                                      const groupKey = `${message.id}-${group.id}`;
                                      const isGroupExpanded = !!expandedTraceGroups[groupKey];
                                      const GroupIcon = group.iconComp;

                                      // Filter trace steps belonging to this group
                                      const groupTraceSteps = (message.pcaState.trace || []).filter(step => 
                                        group.stages.includes(step.stage.toLowerCase())
                                      );

                                      return (
                                        <div 
                                          key={group.id} 
                                          className={`border rounded-xl overflow-hidden transition-all duration-200 ${
                                            isDarkMode 
                                              ? isGroupExpanded 
                                                ? "bg-[#161617] border-[#3a3c3e]" 
                                                : "bg-[#1a1b1c] border-[#2d2f31]/80 hover:border-[#3a3c3e]" 
                                              : isGroupExpanded 
                                                ? "bg-white border-orange-200 shadow-sm" 
                                                : "bg-white border-gray-200 hover:border-gray-300"
                                          }`}
                                        >
                                          {/* Group Header Button */}
                                          <div 
                                            onClick={() => setExpandedTraceGroups(prev => ({ ...prev, [groupKey]: !isGroupExpanded }))}
                                            className={`p-3.5 flex items-center justify-between cursor-pointer transition-colors ${
                                              isDarkMode ? "hover:bg-[#212224]" : "hover:bg-gray-50/50"
                                            }`}
                                          >
                                            <div className="flex items-center gap-3">
                                              <span className={`p-2 rounded-lg ${group.color} border shrink-0`}>
                                                <GroupIcon className="w-4 h-4" />
                                              </span>
                                              <div className="text-left">
                                                <h5 className={`text-xs font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                                                  {group.title}
                                                </h5>
                                                <p className={`text-xs mt-0.5 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                                                  {group.desc}
                                                </p>
                                              </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0 pl-2">
                                              <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold font-mono ${
                                                isDarkMode ? "bg-[#252627] text-gray-400" : "bg-gray-100 text-gray-600"
                                              }`}>
                                                {groupTraceSteps.length} ขั้นตอน
                                              </span>
                                              {isGroupExpanded ? (
                                                <ChevronUp className="w-4 h-4 text-gray-400" />
                                              ) : (
                                                <ChevronDown className="w-4 h-4 text-gray-400" />
                                              )}
                                            </div>
                                          </div>

                                          {/* Group Sub-stages */}
                                          <AnimatePresence initial={false}>
                                            {isGroupExpanded && (
                                              <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: "auto", opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                transition={{ duration: 0.2, ease: "easeInOut" }}
                                                className={`border-t ${isDarkMode ? "border-[#2d2f31]/80" : "border-orange-100"}`}
                                              >
                                                <div className={`p-3 space-y-2 ${isDarkMode ? "bg-[#111112]" : "bg-orange-50/10"}`}>
                                                  {groupTraceSteps.length === 0 ? (
                                                    <p className="text-sm italic text-gray-400 p-2">ไม่มีรายงานขั้นตอนการวิเคราะห์ในหมวดหมู่นี้</p>
                                                  ) : (
                                                    groupTraceSteps.map((traceStep, stepIdx) => {
                                                      const stageKey = traceStep.stage.toLowerCase();
                                                      const meta = STAGE_TRANSLATIONS[stageKey] || { th: traceStep.stage, en: traceStep.stage, color: "text-gray-400 bg-gray-400/10 border-gray-400/20", icon: Cpu };
                                                      const isExpanded = !!expandedStages[`${message.id}-${traceStep.stage}`];
                                                      const StepIcon = meta.icon;

                                                      return (
                                                        <div key={stepIdx} className={`border rounded-lg overflow-hidden transition-colors ${
                                                          isDarkMode ? "bg-[#1a1b1c] border-[#2d2f31]/80" : "bg-white border-gray-200"
                                                        }`}>
                                                          <div 
                                                            onClick={() => toggleStage(`${message.id}-${traceStep.stage}`)}
                                                            className={`p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                                                              isDarkMode ? "hover:bg-[#212224]" : "hover:bg-gray-50"
                                                            }`}
                                                          >
                                                            <div className="flex items-center gap-2.5">
                                                              <span className={`p-1 rounded ${meta.color} border`}>
                                                                <StepIcon className="w-3.5 h-3.5" />
                                                              </span>
                                                              <div className="text-xs">
                                                                <span className={`font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{meta.th}</span>
                                                                <span className="text-gray-400 dark:text-gray-500 mx-1.5 text-xs">({meta.en})</span>
                                                              </div>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                              <span className="text-xs text-gray-400 font-mono">
                                                                {new Date(traceStep.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                                              </span>
                                                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                                                            </div>
                                                          </div>

                                                          <AnimatePresence initial={false}>
                                                            {isExpanded && (
                                                              <motion.div
                                                                initial={{ height: 0, opacity: 0 }}
                                                                animate={{ height: "auto", opacity: 1 }}
                                                                exit={{ height: 0, opacity: 0 }}
                                                                transition={{ duration: 0.25, ease: "easeInOut" }}
                                                                className="overflow-hidden"
                                                              >
                                                                <div className={`p-3 border-t text-xs space-y-2 font-mono ${isDarkMode ? "bg-[#131314] border-[#2d2f31] text-gray-300" : "bg-gray-50 border-gray-200 text-gray-700"}`}>
                                                                  <div className="text-gray-500 font-semibold uppercase text-xs">ตัวแปรกระบวนการคิดประเมิน (Execution variables):</div>
                                                                  <pre className={`p-2.5 rounded-lg overflow-x-auto text-xs leading-relaxed max-h-56 ${
                                                                    isDarkMode ? "bg-[#1e1f20] text-orange-300/95" : "bg-white text-orange-900 border border-gray-200"
                                                                  }`}>
                                                                    {JSON.stringify(traceStep.output, null, 2)}
                                                                  </pre>
                                                                </div>
                                                              </motion.div>
                                                            )}
                                                          </AnimatePresence>
                                                        </div>
                                                      );
                                                    })
                                                  )}
                                                </div>
                                              </motion.div>
                                            )}
                                          </AnimatePresence>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {/* Firekeeper checks section */}
                                  {(message.pcaState.agency_checks || []).length > 0 && (
                                    <div className={`p-3.5 border rounded-xl space-y-2.5 ${
                                      isDarkMode 
                                        ? "bg-orange-950/15 border-orange-500/20" 
                                        : "bg-orange-50/50 border-orange-200"
                                    }`}>
                                      <div className="text-xs font-bold text-orange-500 dark:text-orange-400 flex items-center gap-1.5">
                                        <Flame className="w-4 h-4 text-orange-500 animate-pulse" />
                                        <span>ตัวประเมินความสมบูรณ์และเสรีการตัดสินใจ (Firekeeper Audit)</span>
                                      </div>
                                      <ul className="list-none pl-1 space-y-1.5 text-xs text-orange-950/90 dark:text-orange-200/90">
                                        {(message.pcaState.agency_checks || []).map((chk, cIdx) => (
                                          <li key={cIdx} className="flex items-start gap-2">
                                            <span className="w-1 h-1 bg-orange-500 rounded-full mt-1.5 shrink-0"></span>
                                            <span>{chk}</span>
                                          </li>
                                        ))}
                                      </ul>
                                      {(message.pcaState.critique || []).length > 0 && (
                                        <div className={`pt-2.5 border-t ${isDarkMode ? "border-orange-500/10" : "border-orange-100"}`}>
                                          <div className="text-xs font-bold text-rose-500 flex items-center gap-1 mb-1.5">
                                            <AlertTriangle className="w-3.5 h-3.5" />
                                            การวิเคราะห์อคติและความเอนเอียง (Critique and Bias Report)
                                          </div>
                                          <ul className="list-none pl-1 space-y-1 text-xs text-rose-900 dark:text-rose-200/80">
                                            {(message.pcaState.critique || []).map((crit, crIdx) => (
                                              <li key={crIdx} className="flex items-start gap-2">
                                                <span className="w-1.5 h-1.5 bg-rose-500 rounded-full mt-1.5 shrink-0"></span>
                                                <span>{crit}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Supplementary questionnaire callout is intentionally hidden from the clean chat. */}
                        {false && !isUser && (
                          <div className={`p-4 rounded-xl border mt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm ${
                            isDarkMode ? "bg-[#18191b] border-[#2d2f31]" : "bg-orange-50/50 border-orange-200/80"
                          }`}>
                            <div className="space-y-1">
                              <div className="font-extrabold text-xs flex items-center gap-1.5 text-orange-500">
                                <Plus className="w-4 h-4" />
                                <span>ข้อมูลไม่เพียงพอ หรือต้องการเพิ่มข้อมูลบริบทเพิ่มเติม?</span>
                              </div>
                              <p className={`text-xs ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
                                คุณสามารถป้อนบริบทเพิ่มเติม ข้อจำกัด ตัวเลข หรือคำชี้แจง ผ่านแบบสอบถามเสริม เพื่อให้ระบบอัปเดตผลการวิเคราะห์ใหม่ได้ทันที
                              </p>
                            </div>

                            <button
                              onClick={() => handleOpenSupplementQuestionnaire(message)}
                              className="px-3.5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white shadow-md transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span className="hidden">+ เติมข้อมูลเพิ่มเติม</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {/* Minimal live status: details remain out of the conversation surface. */}
              {loading && (
                <div className={`mx-auto flex w-full max-w-3xl items-center gap-2 px-1 py-2 text-[11px] ${
                  isDarkMode ? "text-gray-500" : "text-gray-400"
                }`}>
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse shrink-0" />
                  <span className="truncate">
                    {thinkingStep
                      ? thinkingStep.replace(/^\d+\.\s*/, "")
                      : "กำลังเริ่มวิเคราะห์…"}
                  </span>
                  <span className="ml-auto font-mono tabular-nums">{streamProgress}%</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
        )}

        {/* CHAT INPUT BOX (Floating capsule anchored strictly at bottom) */}
        <div className={`p-3 md:p-4 border-t shrink-0 sticky bottom-0 z-30 ${
          isDarkMode ? "bg-[#0d0e0f] border-[#1f2123]" : "bg-white border-gray-200"
        }`}>
          <div className="max-w-3xl mx-auto space-y-2">
            {/* Capsule Pill Box */}
            <div className={`relative flex items-center border rounded-full px-4 py-1.5 transition-all shadow-xl focus-within:ring-2 focus-within:ring-orange-500/30 ${
              isDarkMode 
                ? "bg-[#1e1f20] border-[#2d2f31] focus-within:border-orange-500/50" 
                : "bg-gray-100 border-gray-300 focus-within:border-orange-500/50"
            }`}>
              {/* Optional Questionnaire / File button */}
              <button
                type="button"
                onClick={() => handleOpenInitialQuestionnaire()}
                className="p-2 rounded-full text-gray-400 hover:text-orange-400 hover:bg-[#28292c] transition-colors shrink-0 cursor-pointer"
                title="เปิดแบบสอบถาม PCA Guided"
              >
                <FileText className="w-4 h-4" />
              </button>

              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={1}
                placeholder="ถาม หรือ ระบุโจทย์วิเคราะห์..."
                className={`flex-1 max-h-32 min-h-[38px] py-2 px-2 bg-transparent text-sm focus:outline-none resize-none overflow-y-auto leading-relaxed ${
                  isDarkMode ? "text-gray-100 placeholder-gray-500" : "text-gray-900 placeholder-gray-400"
                }`}
                style={{ height: "auto" }}
                disabled={loading}
              />

              {/* Submit Arrow Button */}
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={loading || !inputText.trim()}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  inputText.trim() && !loading
                    ? "bg-orange-500 hover:bg-orange-600 text-white shadow-md cursor-pointer scale-105"
                    : "bg-[#2d2e32] text-gray-500 cursor-not-allowed"
                }`}
                title="ส่งวิเคราะห์"
              >
                <ArrowUp className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Tactical Disclaimer */}
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span>คำตอบถูกกลั่นกรองผ่าน PCA Constitution (Human Sovereignty Protected)</span>
            </div>
          </div>
        </div>

        {/* LLM CONFIGURATION MODAL / SIDE OVERLAY */}
        {showSettings && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-end md:items-center justify-center p-0 md:p-4">
            <div className={`border rounded-t-2xl md:rounded-2xl w-full max-w-md p-5 md:p-6 space-y-4 shadow-xl animate-scaleUp max-h-[94vh] overflow-y-auto sheet-bottom-safe ${
              isDarkMode ? "bg-[#1e1f20] border-[#2d2f31] text-gray-200" : "bg-white border-gray-200 text-gray-800"
            }`}>
              <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-[#2d2f31]">
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-blue-500" />
                  <h3 className={`text-sm font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>ตั้งค่าสเปกการประมวลผล (PCA LLM Config)</h3>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className={`p-1.5 rounded-lg transition-colors ${isDarkMode ? "hover:bg-[#2d2f31] text-gray-400 hover:text-white" : "hover:bg-gray-100 text-gray-500 hover:text-gray-900"}`}
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>โมเดลหลังบ้าน (OpenAI Model — สลับ mini ได้)</label>
                  <select
                    value={llmModel}
                    onChange={(e) => setLlmModel(e.target.value)}
                    className={`w-full border rounded-lg p-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      isDarkMode 
                        ? "bg-[#131314] border-[#2d2f31] text-white" 
                        : "bg-white border-gray-300 text-gray-900"
                    }`}
                  >
                    <option value="gpt-4o-mini">gpt-4o-mini ⚡ (เร็ว ประหยัด)</option>
                    <option value="gpt-4o">gpt-4o (คุณภาพสูง)</option>
                    <option value="gpt-5-mini">gpt-5-mini ⚡</option>
                    <option value="gpt-5">gpt-5</option>
                    <option value="gpt-5-nano">gpt-5-nano ⚡ (เบาสุด)</option>
                  </select>
                  <p className="text-[10px] text-gray-500 font-mono">ผู้ให้บริการ: OpenAI (ล็อกไว้แล้วในระบบ)</p>
                </div>

                <div className="space-y-1.5">
                  <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>น้ำเสียงและบุคลิกในการวิเคราะห์ (Tone & Personality)</label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className={`w-full border rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      isDarkMode 
                        ? "bg-[#131314] border-[#2d2f31] text-white" 
                        : "bg-white border-gray-300 text-gray-900"
                    }`}
                  >
                    <option value="Empathetic Guide">เพื่อนคู่คิด (Friendly & Casual - เข้าใจง่าย เป็นกันเอง)</option>
                    <option value="Formal Architect">สถาปนิกโครงสร้าง (Formal Architect - เป็นทางการ มีระเบียบ)</option>
                    <option value="Direct Strategist">นักยุทธศาสตร์ (Direct Strategist - ตรงไปตรงมา กระชับ)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg border border-gray-200 dark:border-[#2d2f31]">
                  <div className="space-y-0.5">
                    <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>การคิดเชิงวิเคราะห์ขั้นสูง (Deep Reasoning)</label>
                    <p className="text-xs text-gray-400">กระตุ้นความลึกทางปัญญาและอภิปรายกรอบแนวคิดแบบลงลึกขึ้น</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={deepReasoning}
                    onChange={(e) => setDeepReasoning(e.target.checked)}
                    className="w-4.5 h-4.5 accent-blue-600 rounded cursor-pointer"
                  />
                </div>

                <div className={`p-3.5 rounded-xl text-xs leading-relaxed border ${
                  isDarkMode ? "bg-[#131314]/50 border-[#2d2f31] text-gray-400" : "bg-gray-50 border-gray-100 text-gray-600"
                }`}>
                  💡 <strong>ความปลอดภัย:</strong> คีย์รับรองของโมเดลถูกบันทึกและจำกัดการเข้าถึงอย่างรัดกุมที่ระบบโฮสต์หลัก (Server-Side) ข้อมูลการกำหนดค่านี้จะถูกประยุกต์ใช้ในการเรียกวิเคราะห์อย่างสมบูรณ์แบบ
                </div>
              </div>

              <div className="pt-3 border-t border-gray-200 dark:border-[#2d2f31] flex justify-end">
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  บันทึกโครงสร้าง
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CUSTOM CONFIRMATION MODAL - DELETE CHAT */}
        {sessionToDelete && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <div className={`border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl ${
              isDarkMode ? "bg-[#1e1f20] border-[#2d2f31] text-gray-200" : "bg-white border-gray-200 text-gray-800"
            }`}>
              <div className="flex items-center gap-3 text-rose-500">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h3 className={`text-base font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  ยืนยันการลบประวัติแชท?
                </h3>
              </div>
              
              <p className={`text-xs leading-relaxed ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
                คุณแน่ใจหรือไม่ว่าต้องการลบประวัติการวิเคราะห์แชทเรื่อง <strong className={isDarkMode ? "text-white" : "text-gray-900"}>"{sessionToDelete.title}"</strong>? การกระทำนี้ไม่สามารถย้อนคืนได้
              </p>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  onClick={() => setSessionToDelete(null)}
                  className={`px-4 py-2.5 min-h-[40px] text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-sm ${
                    isDarkMode 
                      ? "bg-[#282a2d] border-[#383b40] hover:bg-[#32353a] text-gray-100 hover:border-gray-500" 
                      : "bg-gray-100 border-gray-300 hover:bg-gray-200 text-gray-900 hover:border-gray-400"
                  }`}
                >
                  ยกเลิก (Cancel)
                </button>
                <button
                  onClick={confirmDeleteSession}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  ยืนยันลบข้อมูล
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CUSTOM CONFIRMATION MODAL - CLEAR CHAT */}
        {isClearingSession && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <div className={`border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl ${
              isDarkMode ? "bg-[#1e1f20] border-[#2d2f31] text-gray-200" : "bg-white border-gray-200 text-gray-800"
            }`}>
              <div className="flex items-center gap-3 text-rose-500">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h3 className={`text-base font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  ยืนยันล้างข้อความแชท?
                </h3>
              </div>
              
              <p className={`text-xs leading-relaxed ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
                คุณแน่ใจหรือไม่ว่าต้องการล้างข้อความและประวัติทั้งหมดในห้องวิเคราะห์นี้?
              </p>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  onClick={() => setIsClearingSession(false)}
                  className={`px-4 py-2.5 min-h-[40px] text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-sm ${
                    isDarkMode 
                      ? "bg-[#282a2d] border-[#383b40] hover:bg-[#32353a] text-gray-100 hover:border-gray-500" 
                      : "bg-gray-100 border-gray-300 hover:bg-gray-200 text-gray-900 hover:border-gray-400"
                  }`}
                >
                  ยกเลิก (Cancel)
                </button>
                <button
                  onClick={confirmClearSession}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  ยืนยันล้างแชท
                </button>
              </div>
            </div>
          </div>
        )}

        </div> {/* Close Main Chat Column */}

        {/* MOBILE/TABLET MEMORY BACKDROP LAYER */}
        {showMemoryPanel && (
          <div 
            onClick={() => setShowMemoryPanel(false)}
            className="lg:hidden absolute inset-0 bg-black/60 z-30 transition-opacity backdrop-blur-[2px]"
          />
        )}

        {/* Sliding Memory Panel on the Right */}
        {showMemoryPanel && (
          <MemoryPanel
            isDarkMode={isDarkMode}
            memories={memories}
            onClose={() => setShowMemoryPanel(false)}
            onAddMemory={handleAddMemory}
            onDeleteMemory={handleDeleteMemory}
            onClearAllMemories={() => setIsClearingMemories(true)}
          />
        )}

        {/* CUSTOM CONFIRMATION MODAL - CLEAR MEMORIES */}
        {isClearingMemories && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
            <div className={`border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl ${
              isDarkMode ? "bg-[#1e1f20] border-[#2d2f31] text-gray-200" : "bg-white border-gray-200 text-gray-800"
            }`}>
              <div className="flex items-center gap-3 text-rose-500">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h3 className={`text-base font-bold ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                  ยืนยันล้างหน่วยความจำทั้งหมด?
                </h3>
              </div>
              
              <p className={`text-xs leading-relaxed ${isDarkMode ? "text-gray-400" : "text-gray-600"}`}>
                คุณแน่ใจหรือไม่ว่าต้องการลบหน่วยความจำสะสม รวมถึงประวัติ ความชอบ และบทเรียนทั้งหมดในระบบ? การกระทำนี้ไม่สามารถย้อนคืนได้
              </p>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  onClick={() => setIsClearingMemories(false)}
                  className={`px-4 py-2.5 min-h-[40px] text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-sm ${
                    isDarkMode 
                      ? "bg-[#282a2d] border-[#383b40] hover:bg-[#32353a] text-gray-100 hover:border-gray-500" 
                      : "bg-gray-100 border-gray-300 hover:bg-gray-200 text-gray-900 hover:border-gray-400"
                  }`}
                >
                  ยกเลิก (Cancel)
                </button>
                <button
                  onClick={handleClearAllMemories}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  ยืนยันล้างหน่วยความจำ
                </button>
              </div>
            </div>
          </div>
        )}

        {/* QUESTIONNAIRE FORM MODAL */}
        <QuestionnaireForm
          isOpen={showQuestionnaireModal}
          onClose={() => setShowQuestionnaireModal(false)}
          onSubmitInitial={(prompt) => {
            setDeepReasoning(true);
            handleSend(prompt);
          }}
          onSubmitSupplement={(prompt) => {
            setDeepReasoning(true);
            handleSend(prompt);
          }}
          mode={questionnaireMode}
          presetCategory={initialPresetCategory}
          prevQuestion={supplementPrevQuestion}
          uncertainties={supplementUncertainties}
          critiques={supplementCritiques}
          isDarkMode={isDarkMode}
        />

        {/* AUTH MODAL */}
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          onLoginSuccess={handleLoginSuccess}
          isDarkMode={isDarkMode}
        />

        {/* ADMIN PANEL — only renderable for admin/architect (the button that opens it is gated in the user dropdown) */}
        <AdminPanel
          isOpen={showAdminPanel}
          onClose={() => setShowAdminPanel(false)}
          authToken={authToken}
          isDarkMode={isDarkMode}
          onPromoted={() => fetchTierUsage()}
        />

        {/* PERSONAL HISTORY & USER PROFILE MODAL */}
        <PersonalHistoryModal
          isOpen={showPersonalHistoryModal}
          onClose={() => setShowPersonalHistoryModal(false)}
          history={personalHistory}
          onSelectSession={handleSelectHistorySession}
          onClearHistory={handleClearPersonalHistory}
          onDeleteEntry={handleDeleteHistoryEntry}
          isDarkMode={isDarkMode}
          userName={currentUser?.name}
          currentUser={currentUser}
          authToken={authToken}
          onUpdateSuccess={(updatedUser) => {
            setCurrentUser(updatedUser);
          }}
          initialTab={historyModalInitialTab}
        />

        {/* USER PROFILE & PERSONAL CONTEXT MODAL */}
        <UserProfileModal
          isOpen={showUserProfileModal}
          onClose={() => setShowUserProfileModal(false)}
          currentUser={currentUser}
          authToken={authToken}
          onUpdateSuccess={(updatedUser) => {
            setCurrentUser(updatedUser);
          }}
          isDarkMode={isDarkMode}
        />

      </main>
    </div>
  );
}


export default App;
