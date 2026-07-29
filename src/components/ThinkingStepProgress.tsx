import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Compass, 
  BookOpen, 
  Lightbulb, 
  Layers, 
  FileText, 
  Cpu, 
  CheckCircle2, 
  AlertTriangle, 
  Settings2, 
  Sparkles, 
  Info, 
  HelpCircle,
  Flame,
  ChevronDown,
  ChevronUp,
  Check,
  Zap,
  Brain
} from "lucide-react";

export interface PcaStageDefinition {
  num: number;
  key: string;
  th: string;
  en: string;
  icon: React.ElementType;
}

export const PCA_12_STAGES: PcaStageDefinition[] = [
  { num: 1, key: "observation", th: "การสังเกตการณ์", en: "Observation", icon: Compass },
  { num: 2, key: "understanding", th: "ความเข้าใจบริบท", en: "Understanding", icon: BookOpen },
  { num: 3, key: "purpose", th: "การกำหนดเป้าหมาย", en: "Purpose", icon: Lightbulb },
  { num: 4, key: "memory", th: "การดึงข้อมูลอดีต", en: "Memory", icon: Layers },
  { num: 5, key: "mental_model", th: "แบบจำลองความคิด", en: "Mental Model", icon: FileText },
  { num: 6, key: "hypothesis", th: "การตั้งสมมติฐาน", en: "Hypothesis", icon: Cpu },
  { num: 7, key: "evidence_evaluation", th: "การประเมินหลักฐาน", en: "Evidence Eval", icon: CheckCircle2 },
  { num: 8, key: "critique", th: "การวิพากษ์อคติ", en: "Critique Engine", icon: AlertTriangle },
  { num: 9, key: "decision", th: "ข้อสรุปยุทธศาสตร์", en: "Strategic Decision", icon: Settings2 },
  { num: 10, key: "communication", th: "สร้างคำตอบสื่อสาร", en: "Communication", icon: Sparkles },
  { num: 11, key: "reflection", th: "การสะท้อนคิด", en: "Reflection", icon: Info },
  { num: 12, key: "learning", th: "การถอดบทเรียน", en: "Learning Memory", icon: HelpCircle },
];

interface ThinkingStepProgressProps {
  thinkingStep: string;
  streamProgress: number;
  activeStageIndex?: number;
  isDarkMode: boolean;
}

export const ThinkingStepProgress: React.FC<ThinkingStepProgressProps> = ({
  thinkingStep,
  streamProgress,
  activeStageIndex = 1,
  isDarkMode,
}) => {
  // Keep the live status useful without taking over the conversation.
  // The detailed 12-stage timeline remains available on demand.
  const [showTimeline, setShowTimeline] = useState<boolean>(false);

  // Derive current stage from activeStageIndex or parsing thinkingStep
  let currentStageNum = activeStageIndex;
  const parsedMatch = thinkingStep.match(/^(\d+)\./);
  if (parsedMatch && parsedMatch[1]) {
    currentStageNum = parseInt(parsedMatch[1], 10);
  } else if (streamProgress > 0) {
    currentStageNum = Math.min(12, Math.max(1, Math.ceil((streamProgress / 100) * 12)));
  }

  const activeStageObj = PCA_12_STAGES.find((s) => s.num === currentStageNum) || PCA_12_STAGES[0];
  const ActiveIcon = activeStageObj.icon;

  // Detail text extraction from thinkingStep (after dot or bullet)
  let detailText = thinkingStep;
  if (thinkingStep.includes("·")) {
    detailText = thinkingStep.split("·")[1]?.trim() || thinkingStep;
  } else if (thinkingStep.includes(".")) {
    detailText = thinkingStep.substring(thinkingStep.indexOf(".") + 1).trim();
  }

  return (
    <div className={`w-full rounded-xl p-3 sm:p-4 border transition-all duration-300 shadow-md overflow-hidden space-y-3 ${
      isDarkMode 
        ? "bg-[#18191b] border-[#2d2f31] text-white" 
        : "bg-white border-gray-300 text-gray-900 shadow-orange-500/5"
    }`}>
      {/* Top Header Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-gray-200 dark:border-[#2d2f31]">
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-500">
            <Flame className="w-4 h-4 text-orange-500 animate-pulse" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
          </div>
          <div>
            <div className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
              isDarkMode ? "text-orange-400" : "text-orange-600 font-extrabold"
            }`}>
              <Brain className="w-3.5 h-3.5 text-orange-500" />
            <span>กำลังวิเคราะห์แบบเรียลไทม์</span>
            </div>
            <p className={`text-[11px] font-bold ${isDarkMode ? "text-gray-300" : "text-gray-900"}`}>
              ขั้นตอนที่ {currentStageNum} จาก 12 · {activeStageObj.en}
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowTimeline(!showTimeline)}
          className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            isDarkMode 
              ? "bg-[#252729] hover:bg-[#2d3033] border-[#383b3f] text-gray-200" 
              : "bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-900"
          }`}
          title="สลับการแสดงผลผังขั้นตอนไทม์ไลน์"
        >
          <Zap className="w-3.5 h-3.5 text-orange-500" />
          <span>{showTimeline ? "ซ่อนผังไทม์ไลน์" : "แสดงผังไทม์ไลน์ (1-12)"}</span>
          {showTimeline ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
        </button>
      </div>

      {/* Main Process Area: Circular Ring & Active Stage Visualizer */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        
        {/* Left / Center: Animated Circular Process Ring */}
        <div className="md:col-span-5 flex flex-col items-center justify-center py-2 relative">
          <div className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
            
            {/* SVG Circular Progress Ring */}
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
              {/* Outer Background Track */}
              <circle
                cx="60"
                cy="60"
                r="50"
                className={isDarkMode ? "stroke-[#252729]" : "stroke-gray-200"}
                strokeWidth="6"
                fill="transparent"
              />

              {/* Glowing Stream Segment Track */}
              <circle
                cx="60"
                cy="60"
                r="50"
                stroke="url(#ringGradient)"
                strokeWidth="7"
                strokeDasharray={314.159}
                strokeDashoffset={314.159 - (314.159 * Math.max(streamProgress, (currentStageNum / 12) * 100)) / 100}
                strokeLinecap="round"
                fill="transparent"
                className="transition-all duration-500 ease-out drop-shadow-md"
              />

              <defs>
                <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f97316" />
                  <stop offset="50%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
            </svg>

            {/* 12 Radial Process Stage Dots around perimeter */}
            {PCA_12_STAGES.map((stg) => {
              const angle = (stg.num - 1) * (360 / 12) - 90; // Stage 1 starts top (-90deg)
              const radius = 50; // SVG circle radius matching r=50 in viewBox 120 (center 60,60)
              const rad = (angle * Math.PI) / 180;
              // Percent offset in CSS (center is 50%, radius is 41.6% of container)
              const xPct = 50 + 41.6 * Math.cos(rad);
              const yPct = 50 + 41.6 * Math.sin(rad);

              const isCompleted = stg.num < currentStageNum;
              const isActive = stg.num === currentStageNum;

              return (
                <div
                  key={stg.num}
                  className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 z-10"
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                >
                  {isActive ? (
                    <motion.div 
                      animate={{ scale: [1, 1.25, 1] }}
                      transition={{ repeat: Infinity, duration: 1.5 }}
                      className="w-7 h-7 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white flex items-center justify-center font-black text-xs shadow-lg shadow-orange-500/40 ring-4 ring-orange-500/20"
                      title={`${stg.num}. ${stg.th} (${stg.en})`}
                    >
                      {stg.num}
                    </motion.div>
                  ) : isCompleted ? (
                    <div 
                      className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold shadow-sm"
                      title={`${stg.num}. ${stg.th} - เสร็จสิ้นแล้ว`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  ) : (
                    <div 
                      className={`w-4 h-4 rounded-full border text-[9px] font-mono font-bold flex items-center justify-center transition-colors ${
                        isDarkMode 
                          ? "bg-[#1e2022] border-[#383b3f] text-gray-400" 
                          : "bg-gray-100 border-gray-300 text-gray-700"
                      }`}
                      title={`${stg.num}. ${stg.th} - รอเข้าสู่กระบวนการ`}
                    >
                      {stg.num}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Inner Core Center Badge */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 rounded-full pointer-events-none">
              <motion.div
                key={currentStageNum}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col items-center justify-center space-y-1"
              >
                <div className="p-2 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/30">
                  <ActiveIcon className="w-5 h-5 animate-pulse" />
                </div>
                <div className="text-xl font-black bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500 bg-clip-text text-transparent font-mono leading-none pt-0.5">
                  {currentStageNum} / 12
                </div>
                <span className={`text-[10px] font-extrabold uppercase tracking-tight truncate max-w-[110px] ${
                  isDarkMode ? "text-orange-300" : "text-orange-700"
                }`}>
                  {activeStageObj.en}
                </span>
              </motion.div>
            </div>
          </div>

          <div className="mt-2 text-center">
            <span className={`text-xs font-black font-mono px-3 py-1 rounded-full border ${
              isDarkMode 
                ? "bg-orange-500/10 border-orange-500/30 text-orange-400" 
                : "bg-orange-50 border-orange-300 text-orange-800"
            }`}>
              ความคืบหน้าภาพรวม: {Math.max(streamProgress, Math.round((currentStageNum / 12) * 100))}%
            </span>
          </div>
        </div>

        {/* Right: Active Stage Cards & Detail Highlights */}
        <div className="md:col-span-7 space-y-3">
          {/* Active Stage Highlight Box */}
          <div className={`p-4 rounded-xl border relative overflow-hidden transition-all shadow-md ${
            isDarkMode 
              ? "bg-gradient-to-r from-[#211b18] to-[#1c1d20] border-orange-500/30 text-white" 
              : "bg-gradient-to-r from-orange-50 via-amber-50/50 to-white border-orange-300 text-gray-900"
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-orange-500 text-white shadow-sm">
                Active Stage #{currentStageNum}
              </span>
              <span className="text-xs font-mono font-bold text-orange-500 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
                {activeStageObj.en}
              </span>
            </div>

            <h3 className={`text-base font-black flex items-center gap-2 ${
              isDarkMode ? "text-white" : "text-gray-900"
            }`}>
              <ActiveIcon className="w-5 h-5 text-orange-500 shrink-0" />
              <span>ขั้นตอนที่ {currentStageNum}: {activeStageObj.th}</span>
            </h3>

            <p className={`text-xs font-bold leading-relaxed mt-2 p-3 rounded-lg border break-words ${
              isDarkMode 
                ? "bg-[#121315] border-[#2e3135] text-gray-200" 
                : "bg-white border-orange-200 text-gray-900 shadow-sm"
            }`}>
              💬 {detailText || "ระบบกำลังดำเนินวิเคราะห์อย่างครอบคลุม..."}
            </p>

            {/* Stream Bar */}
            <div className="space-y-1.5 mt-3">
              <div className="flex justify-between text-[11px] font-bold">
                <span className={isDarkMode ? "text-gray-300" : "text-gray-900"}>ความคืบหน้า</span>
                <span className="text-orange-500 font-mono font-black">{streamProgress}%</span>
              </div>
              <div className={`h-2 rounded-full overflow-hidden ${isDarkMode ? "bg-[#282a2d]" : "bg-gray-200"}`}>
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500"
                  initial={{ width: "3%" }}
                  animate={{ width: `${Math.max(streamProgress, (currentStageNum / 12) * 100)}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Expanding PCA 12-Stage Timeline Grid */}
      <AnimatePresence initial={false}>
        {showTimeline && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="pt-3 border-t border-gray-200 dark:border-[#2d2f31] space-y-3"
          >
            <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
              <span className={isDarkMode ? "text-gray-300" : "text-gray-900 font-extrabold"}>
                ผังระยะไทม์ไลน์ 12 ขั้นตอนเชิงลึก (PCA 12-Stage Execution Timeline)
              </span>
              <span className="text-[10px] font-mono text-orange-500">Auto-Tracking Active Stage</span>
            </div>

            {/* Responsive Grid for 12 Steps */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {PCA_12_STAGES.map((stg) => {
                const isCompleted = stg.num < currentStageNum;
                const isActive = stg.num === currentStageNum;
                const StageIcon = stg.icon;

                return (
                  <div
                    key={stg.num}
                    className={`p-2.5 rounded-xl border transition-all duration-300 relative flex flex-col justify-between ${
                      isActive
                        ? isDarkMode
                          ? "bg-gradient-to-r from-[#2a1c15] to-[#251e1a] border-orange-500 text-white shadow-md shadow-orange-500/20 ring-1 ring-orange-500/40"
                          : "bg-gradient-to-r from-orange-100 via-amber-50 to-orange-50 border-orange-500 text-gray-900 font-extrabold shadow-sm ring-1 ring-orange-400"
                        : isCompleted
                        ? isDarkMode
                          ? "bg-[#141d18] border-emerald-500/30 text-emerald-300"
                          : "bg-emerald-50/70 border-emerald-300 text-emerald-950 font-bold"
                        : isDarkMode
                        ? "bg-[#131415] border-[#252729] text-gray-400 opacity-60"
                        : "bg-gray-50 border-gray-200 text-gray-700 opacity-70"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`w-5 h-5 rounded-md text-[10px] font-extrabold font-mono flex items-center justify-center shrink-0 ${
                        isActive 
                          ? "bg-orange-500 text-white" 
                          : isCompleted 
                          ? "bg-emerald-500 text-white" 
                          : isDarkMode 
                          ? "bg-[#222426] text-gray-400" 
                          : "bg-gray-200 text-gray-700"
                      }`}>
                        {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : stg.num}
                      </span>

                      <span className={`p-1 rounded-md ${
                        isActive ? "text-orange-500 bg-orange-500/10" : isCompleted ? "text-emerald-500" : "text-gray-400"
                      }`}>
                        <StageIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div>
                      <h4 className={`text-xs font-bold truncate ${
                        isActive 
                          ? isDarkMode ? "text-white font-extrabold" : "text-gray-900 font-black" 
                          : isCompleted 
                          ? isDarkMode ? "text-emerald-300" : "text-emerald-900 font-bold"
                          : isDarkMode ? "text-gray-400" : "text-gray-900 font-bold"
                      }`}>
                        {stg.num}. {stg.th}
                      </h4>
                      <p className="text-[10px] font-mono opacity-80 truncate">{stg.en}</p>
                    </div>

                    {isActive && (
                      <span className="mt-1.5 text-[9px] font-extrabold uppercase tracking-tight text-orange-500 animate-pulse flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                        กำลังประมวลผล...
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shimmer loading effect preview lines */}
      <div className="space-y-2 pt-1">
        <div className="h-3.5 w-full shimmer rounded-md"></div>
        <div className="h-3.5 w-[88%] shimmer rounded-md"></div>
      </div>
    </div>
  );
};

export default ThinkingStepProgress;
