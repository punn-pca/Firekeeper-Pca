import React, { useState, useEffect } from "react";
import {
  Flame,
  History,
  Search,
  Trash2,
  RotateCcw,
  Download,
  Calendar,
  Brain,
  CheckCircle2,
  X,
  Sparkles,
  User,
  Mail,
  Lock,
  ShieldCheck,
  KeyRound,
  UserCheck,
  Image as ImageIcon,
  BookOpen,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export interface PersonalHistoryEntry {
  id: string;
  userId: string;
  question: string;
  response: string;
  understanding?: string;
  purpose?: string;
  decision?: string;
  confidence?: number;
  critique?: string[];
  notes?: string[];
  llm_provider?: string;
  llm_model?: string;
  execution_time_ms?: number;
  created_at: string;
  questionnaireData?: any;
}

export interface UserProfileData {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl?: string;
  personalContext?: string;
}

interface PersonalHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: PersonalHistoryEntry[];
  onSelectSession: (entry: PersonalHistoryEntry) => void;
  onClearHistory: () => void;
  onDeleteEntry: (historyId: string) => void;
  isDarkMode: boolean;
  userName?: string;
  currentUser?: UserProfileData | null;
  authToken?: string;
  onUpdateSuccess?: (updatedUser: UserProfileData) => void;
  initialTab?: "history" | "profile";
}

const CONTEXT_PRESETS = [
  {
    title: "สถาปนิกยุทธศาสตร์องค์กร (Enterprise Architect)",
    text: "ฉันเป็นสถาปนิกยุทธศาสตร์องค์กร เน้นความมั่นคงทางเทคโนโลยี สถาปัตยกรรมระดับซอฟต์แวร์ การกำกับดูแลความเสี่ยง (Governance) และการตัดสินใจเชิงโครงสร้างระยะยาว",
  },
  {
    title: "นักลงทุน & ผู้บริหาร Tech (Tech Executive & Investor)",
    text: "ฉันเป็นผู้บริหารเทคโนโลยี เน้นความรวดเร็วในการส่งมอบสินค้า ความคุ้มค่าการลงทุน (ROI) การบริหารทรัพยากรมนุษย์ และการประเมินความเสี่ยงทางธุรกิจ",
  },
  {
    title: "นักวิจัย & การวิเคราะห์เชิงลึก (Deep Tech Researcher)",
    text: "ฉันเป็นนักวิจัยเน้นความถูกต้องเชิงตรรกะ ตรวจสอบตรรกะพิสูจน์ (Formal Verification) การประเมินจริยธรรม AI และหลักฐานเชิงประจักษ์แบบวิชาการ",
  },
  {
    title: "ผู้ประกอบการนวัตกรรม (Agile Founder)",
    text: "ฉันเป็นผู้ก่อตั้งธุรกิจนวัตกรรม เน้นการทดลองและปรับเปลี่ยนรวดเร็ว (Agile Iteration) การแก้ปัญหาหน้างาน และการคิดแบบมองข้ามกรอบเดิม",
  },
];

export default function PersonalHistoryModal({
  isOpen,
  onClose,
  history,
  onSelectSession,
  onClearHistory,
  onDeleteEntry,
  isDarkMode,
  userName = "ผู้ใช้งาน",
  currentUser,
  authToken = "",
  onUpdateSuccess,
  initialTab = "history",
}: PersonalHistoryModalProps) {
  const [activeTab, setActiveTab] = useState<"history" | "profile">("history");
  const [profileSubTab, setProfileSubTab] = useState<"info" | "context" | "password">("info");

  // Search & history selection
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEntry, setSelectedEntry] = useState<PersonalHistoryEntry | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Profile States
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [personalContext, setPersonalContext] = useState("");

  // Password Form States
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // UI Feedback States
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || "");
      setEmail(currentUser.email || "");
      setAvatarUrl(currentUser.avatarUrl || "");
      setPersonalContext(currentUser.personalContext || "");
    }
  }, [currentUser, isOpen]);

  if (!isOpen) return null;

  const filteredHistory = history.filter((item) => {
    const term = searchTerm.toLowerCase();
    return (
      item.question.toLowerCase().includes(term) ||
      (item.response && item.response.toLowerCase().includes(term)) ||
      (item.decision && item.decision.toLowerCase().includes(term))
    );
  });

  const exportAsJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(history, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `pca_personal_history_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ name, email, avatarUrl, personalContext }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "บันทึกข้อมูลโปรไฟล์ไม่สำเร็จ");
      }

      onUpdateSuccess?.(data.user);
      setStatusMsg({ type: "success", text: "อัปเดตข้อมูลส่วนตัวเรียบร้อยแล้ว!" });
    } catch (err: any) {
      setStatusMsg({ type: "error", text: err.message || "เกิดข้อผิดพลาดในการบันทึก" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveContext = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ personalContext }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "บันทึกบริบทเฉพาะตัวไม่สำเร็จ");
      }

      onUpdateSuccess?.(data.user);
      setStatusMsg({ type: "success", text: "บันทึกบริบทเฉพาะตัวเรียบร้อยแล้ว! ระบบจะนำบริบทนี้ไปผสมผสานในการวิเคราะห์ยุทธศาสตร์ถัดไป" });
    } catch (err: any) {
      setStatusMsg({ type: "error", text: err.message || "เกิดข้อผิดพลาดในการบันทึก" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: "error", text: "รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน" });
      return;
    }

    if (newPassword.length < 6) {
      setStatusMsg({ type: "error", text: "รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร" });
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ oldPassword, newPassword }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ");
      }

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setStatusMsg({ type: "success", text: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว!" });
    } catch (err: any) {
      setStatusMsg({ type: "error", text: err.message || "เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/70 backdrop-blur-md md:overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className={`w-full max-w-4xl md:h-[88vh] max-h-[94vh] p-4 sm:p-6 rounded-t-2xl md:rounded-2xl border shadow-2xl flex flex-col relative overflow-hidden sheet-grab-card sheet-bottom-safe ${
            isDarkMode
              ? "bg-[#141517] border-[#2c2e32] text-white"
              : "bg-white border-gray-300 text-gray-900"
          }`}
        >
          {/* Header Bar showing ONLY "FIRE KEEPER" app title */}
          <div className="flex items-center justify-between pb-3.5 border-b border-gray-200 dark:border-gray-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-orange-500/15 text-orange-500 border border-orange-500/30 flex items-center justify-center">
                <Flame className="w-6 h-6 text-orange-500 animate-pulse" />
              </div>
              <div>
                <h3 className="font-extrabold text-xl sm:text-2xl tracking-wide flex items-center gap-2.5">
                  <span className={isDarkMode ? "text-white font-black" : "text-gray-900 font-black"}>FIRE KEEPER</span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-orange-500/20 text-orange-400 font-bold border border-orange-500/30 uppercase tracking-wider">
                    {activeTab === "history" ? `${history.length} รายการ` : "SETTINGS"}
                  </span>
                </h3>
              </div>
            </div>

            {/* Top Right Action & Large Accessible Close Button */}
            <div className="flex items-center gap-2">
              {activeTab === "history" && (
                <button
                  onClick={exportAsJson}
                  disabled={history.length === 0}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    isDarkMode
                      ? "bg-[#222427] border-[#32353a] text-gray-200 hover:text-white hover:bg-[#2b2e33]"
                      : "bg-gray-100 border-gray-300 text-gray-800 hover:bg-gray-200"
                  }`}
                  title="ส่งออกประวัติเป็นไฟล์ JSON"
                >
                  <Download className="w-4 h-4 text-orange-500" />
                  <span className="hidden sm:inline">ส่งออก JSON</span>
                </button>
              )}

              {/* Large, Easy-to-click Close Button */}
              <button
                onClick={onClose}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border shadow-sm ${
                  isDarkMode
                    ? "bg-[#222427] border-[#32353a] text-gray-200 hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/40"
                    : "bg-gray-100 border-gray-300 text-gray-800 hover:bg-rose-100 hover:text-rose-600 hover:border-rose-300"
                }`}
                title="ปิดหน้าต่าง (Close)"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Combined Top Navigation Tabs */}
          <div className={`flex items-center gap-2 p-1.5 rounded-xl my-3 shrink-0 border ${
            isDarkMode ? "bg-[#1c1d20] border-[#2c2e32]" : "bg-gray-100 border-gray-300"
          }`}>
            <button
              onClick={() => setActiveTab("history")}
              className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === "history"
                  ? isDarkMode
                    ? "bg-[#26282c] text-orange-400 border border-orange-500/30 shadow-md"
                    : "bg-white text-orange-600 border border-gray-300 shadow-sm"
                  : isDarkMode
                  ? "text-gray-300 hover:text-white hover:bg-[#222427]"
                  : "text-gray-700 hover:text-gray-900 hover:bg-gray-200"
              }`}
            >
              <History className="w-4 h-4 text-orange-500" />
              <span>ประวัติแชท &amp; การวิเคราะห์ ({history.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("profile")}
              className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === "profile"
                  ? isDarkMode
                    ? "bg-[#26282c] text-orange-400 border border-orange-500/30 shadow-md"
                    : "bg-white text-orange-600 border border-gray-300 shadow-sm"
                  : isDarkMode
                  ? "text-gray-300 hover:text-white hover:bg-[#222427]"
                  : "text-gray-700 hover:text-gray-900 hover:bg-gray-200"
              }`}
            >
              <User className="w-4 h-4 text-orange-500" />
              <span>ตั้งค่าข้อมูลส่วนบุคคล &amp; บริบท</span>
            </button>
          </div>

          {/* TAB 1: Chat & Analysis History */}
          {activeTab === "history" && (
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Search bar & Clear history */}
              <div className="pb-3 flex items-center gap-3 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ค้นหาประวัติการวิเคราะห์จากคำถาม คีย์เวิร์ด หรือข้อสรุป..."
                    className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                      isDarkMode
                        ? "bg-[#202225] border-[#32353a] text-white placeholder-gray-400 focus:border-orange-500"
                        : "bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-500 focus:border-orange-500"
                    }`}
                  />
                </div>

                {showClearConfirm ? (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-rose-500/10 border border-rose-500/30 rounded-xl shrink-0">
                    <span className="text-xs font-bold text-rose-400">ล้างประวัติทั้งหมด?</span>
                    <button
                      onClick={() => {
                        onClearHistory();
                        setSelectedEntry(null);
                        setShowClearConfirm(false);
                      }}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-extrabold cursor-pointer transition-colors shadow-sm"
                    >
                      ลบทั้งหมด
                    </button>
                    {/* Easy to click Cancel button */}
                    <button
                      onClick={() => setShowClearConfirm(false)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold cursor-pointer transition-all border ${
                        isDarkMode
                          ? "bg-[#2b2d31] border-[#3a3d43] text-gray-200 hover:bg-gray-700 hover:text-white"
                          : "bg-gray-200 border-gray-300 text-gray-800 hover:bg-gray-300"
                      }`}
                    >
                      ยกเลิก
                    </button>
                  </div>
                ) : (
                  history.length > 0 && (
                    <button
                      onClick={() => setShowClearConfirm(true)}
                      className="px-3 py-2.5 rounded-xl border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="hidden sm:inline">ล้างประวัติทั้งหมด</span>
                    </button>
                  )
                )}
              </div>

              {/* History Grid */}
              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Left History List */}
                <div className="md:col-span-5 overflow-y-auto space-y-2.5 pr-1 max-h-[50vh] md:max-h-none">
                  {filteredHistory.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400 border border-dashed border-gray-700 rounded-xl">
                      {searchTerm ? "ไม่พบประวัติการวิเคราะห์ที่ตรงกับการค้นหา" : "ยังไม่มีประวัติการใช้งานส่วนบุคคล"}
                    </div>
                  ) : (
                    filteredHistory.map((item) => {
                      const isSelected = selectedEntry?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedEntry(item)}
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer relative group ${
                            isSelected
                              ? isDarkMode
                                ? "bg-orange-500/15 border-orange-500/50 text-white shadow-md"
                                : "bg-orange-50 border-orange-400 text-gray-900 shadow-sm"
                              : isDarkMode
                              ? "bg-[#1d1f22] border-[#2e3136] hover:border-gray-500 text-gray-200"
                              : "bg-gray-50 border-gray-200 hover:border-gray-400 text-gray-800"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <span className="text-[10px] font-extrabold text-orange-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(item.created_at).toLocaleDateString("th-TH", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (selectedEntry?.id === item.id) {
                                  setSelectedEntry(null);
                                }
                                onDeleteEntry(item.id);
                              }}
                              className="touch-visible opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-rose-400 active:text-rose-500 transition-opacity"
                              title="ลบรายการนี้"
                              aria-label="ลบรายการนี้"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <h4 className={`text-xs font-bold line-clamp-2 leading-relaxed mb-1 break-words ${
                            isDarkMode ? "text-white" : "text-gray-900 font-black"
                          }`}>
                            {item.question}
                          </h4>

                          {item.decision && (
                            <p className={`text-[11px] line-clamp-1 break-words ${isDarkMode ? "text-gray-300" : "text-gray-900 font-bold"}`}>
                              💡 {item.decision}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Right Entry Detail View */}
                <div className={`md:col-span-7 border rounded-xl p-4 overflow-y-auto space-y-4 min-w-0 max-w-full ${
                  isDarkMode ? "bg-[#1a1c1e] border-[#2e3136] text-white" : "bg-gray-100/90 border-gray-300 text-gray-900"
                }`}>
                  {selectedEntry ? (
                    <div className="space-y-4 min-w-0 max-w-full overflow-hidden">
                      <div className="flex items-center justify-between pb-2 border-b border-gray-200 dark:border-gray-800">
                        <span className="text-xs font-extrabold text-orange-400 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-orange-500" />
                          <span>รายละเอียดเซสชันยุทธศาสตร์</span>
                        </span>

                        <button
                          onClick={() => {
                            onSelectSession(selectedEntry);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>โหลดเซสชันนี้ขึ้นพื้นที่ทำงาน</span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <h5 className={`text-xs font-bold uppercase tracking-wide ${isDarkMode ? "text-gray-300" : "text-gray-900 font-black"}`}>โจทย์คำถาม:</h5>
                        <div className={`p-3 rounded-xl border text-xs font-bold leading-relaxed break-words ${
                          isDarkMode ? "bg-[#121315] border-gray-800 text-white" : "bg-white border-gray-300 text-gray-900 shadow-sm"
                        }`}>
                          {selectedEntry.question}
                        </div>
                      </div>

                      {selectedEntry.understanding && (
                        <div className="space-y-1">
                          <h5 className={`text-xs font-bold uppercase ${isDarkMode ? "text-gray-300" : "text-gray-900 font-black"}`}>ความเข้าใจโจทย์ (Understanding):</h5>
                          <p className={`text-xs leading-relaxed break-words ${isDarkMode ? "text-gray-200" : "text-gray-900 font-bold"}`}>
                            {selectedEntry.understanding}
                          </p>
                        </div>
                      )}

                      {selectedEntry.decision && (
                        <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                          isDarkMode ? "bg-amber-500/15 border-amber-500/30 text-amber-200" : "bg-amber-50 border-amber-300 text-amber-950"
                        }`}>
                          <span className="font-extrabold text-amber-500 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>ข้อสรุปและทางเลือกยุทธศาสตร์:</span>
                          </span>
                          <p className={`leading-relaxed font-semibold break-words ${isDarkMode ? "text-amber-100" : "text-amber-950 font-black"}`}>
                            {selectedEntry.decision}
                          </p>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <h5 className={`text-xs font-bold uppercase ${isDarkMode ? "text-gray-300" : "text-gray-900 font-black"}`}>คำตอบการประมวลผลฉบับเต็ม:</h5>
                        <div className={`p-3.5 rounded-xl border text-xs leading-relaxed font-mono whitespace-pre-wrap break-words max-h-60 overflow-y-auto max-w-full ${
                          isDarkMode ? "bg-[#121315] border-gray-800 text-gray-100" : "bg-white border-gray-300 text-gray-900 shadow-sm"
                        }`}>
                          {selectedEntry.response}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400 space-y-2 min-h-[220px]">
                      <Brain className="w-10 h-10 text-orange-500/40" />
                      <p className={`text-xs font-bold ${isDarkMode ? "text-gray-300" : "text-gray-900 font-black"}`}>
                        เลือกรายการประวัติการวิเคราะห์ฝั่งซ้าย เพื่อดูรายละเอียดฉบับเต็ม
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Personal Profile & Context Settings */}
          {activeTab === "profile" && (
            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto pr-1">
              {/* User Avatar Header Banner */}
              <div className={`p-4 rounded-xl border mb-4 flex items-center justify-between shrink-0 ${
                isDarkMode ? "bg-[#1d1f22] border-[#2e3136]" : "bg-gray-50 border-gray-300"
              }`}>
                <div className="flex items-center gap-3">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={name} className="w-12 h-12 rounded-xl object-cover ring-2 ring-orange-500/50" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-orange-500 to-rose-600 text-white flex items-center justify-center font-extrabold text-lg shadow-md">
                      {name ? name[0] : (userName ? userName[0] : "U")}
                    </div>
                  )}
                  <div>
                    <h4 className={`font-extrabold text-base flex items-center gap-2 ${isDarkMode ? "text-white" : "text-gray-900"}`}>
                      <span>{name || userName}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-orange-500/20 text-orange-400 font-bold border border-orange-500/30 uppercase">
                        {currentUser?.role || "User"}
                      </span>
                    </h4>
                    <p className={`text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}>
                      {email || "ตั้งค่าและปรับแต่งข้อมูลประจำตัวสำหรับระบบ FIRE KEEPER"}
                    </p>
                  </div>
                </div>

                {/* Sub Tab Switches */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => { setProfileSubTab("info"); setStatusMsg(null); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      profileSubTab === "info"
                        ? "bg-orange-500 text-white shadow-sm"
                        : isDarkMode ? "text-gray-300 hover:bg-[#2b2d31]" : "text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    ข้อมูลโปรไฟล์
                  </button>
                  <button
                    onClick={() => { setProfileSubTab("context"); setStatusMsg(null); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      profileSubTab === "context"
                        ? "bg-orange-500 text-white shadow-sm"
                        : isDarkMode ? "text-gray-300 hover:bg-[#2b2d31]" : "text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    บริบทเฉพาะตัว
                  </button>
                  <button
                    onClick={() => { setProfileSubTab("password"); setStatusMsg(null); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      profileSubTab === "password"
                        ? "bg-orange-500 text-white shadow-sm"
                        : isDarkMode ? "text-gray-300 hover:bg-[#2b2d31]" : "text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    เปลี่ยนรหัสผ่าน
                  </button>
                </div>
              </div>

              {statusMsg && (
                <div
                  className={`p-3 mb-4 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 ${
                    statusMsg.type === "success"
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                      : "bg-rose-500/15 border-rose-500/40 text-rose-300"
                  }`}
                >
                  {statusMsg.type === "success" ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
                  <span>{statusMsg.text}</span>
                </div>
              )}

              {/* Sub Tab 1: Info Form */}
              {profileSubTab === "info" && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      ชื่อ - นามสกุล หรือ ฉายาทางยุทธศาสตร์
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                          isDarkMode
                            ? "bg-[#202225] border-[#32353a] text-white focus:border-orange-500"
                            : "bg-gray-50 border-gray-300 text-gray-900 focus:border-orange-500"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      อีเมล (Email Address)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                          isDarkMode
                            ? "bg-[#202225] border-[#32353a] text-white focus:border-orange-500"
                            : "bg-gray-50 border-gray-300 text-gray-900 focus:border-orange-500"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      ลิงก์รูปโปรไฟล์ (Avatar Image URL)
                    </label>
                    <div className="relative">
                      <ImageIcon className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="url"
                        placeholder="https://images.unsplash.com/photo-..."
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                          isDarkMode
                            ? "bg-[#202225] border-[#32353a] text-white focus:border-orange-500"
                            : "bg-gray-50 border-gray-300 text-gray-900 focus:border-orange-500"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>{isLoading ? "กำลังบันทึก..." : "บันทึกข้อมูลส่วนตัว"}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Sub Tab 2: Context Form */}
              {profileSubTab === "context" && (
                <form onSubmit={handleSaveContext} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-orange-500/15 border border-orange-500/30 text-xs space-y-1">
                    <span className="font-extrabold text-orange-400 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-orange-500" />
                      <span>ระบบบริบทเฉพาะตัว (Personal Context Engine):</span>
                    </span>
                    <p className={`leading-relaxed ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      เพิ่มกรอบความคิด บทบาท ข้อจำกัดเฉพาะองค์กร หรือสไตล์การตัดสินใจของคุณ
                      ระบบสถาปัตยกรรม PCA จะนำข้อมูลนี้ไปหลอมรวมในขั้นตอน Knowledge Integration โดยอัตโนมัติ
                    </p>
                  </div>

                  {/* Presets */}
                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold flex items-center gap-1 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
                      <BookOpen className="w-3.5 h-3.5 text-orange-500" />
                      <span>เลือกชุดบริบทแม่แบบสำเร็จรูป:</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {CONTEXT_PRESETS.map((preset, idx) => (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => setPersonalContext(preset.text)}
                          className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                            isDarkMode
                              ? "bg-[#202225] border-[#32353a] hover:border-orange-500/60 text-gray-200 hover:bg-[#27292d]"
                              : "bg-gray-50 border-gray-300 hover:border-orange-500 text-gray-900 hover:bg-orange-50/50"
                          }`}
                        >
                          <div className="font-bold text-orange-500 mb-1">{preset.title}</div>
                          <p className={`text-[11px] leading-relaxed line-clamp-2 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
                            {preset.text}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      ข้อความบริบทและหลักการเฉพาะตัวของคุณ:
                    </label>
                    <textarea
                      rows={4}
                      value={personalContext}
                      onChange={(e) => setPersonalContext(e.target.value)}
                      placeholder="เช่น: ฉันเป็น CTO บริษัทการเงิน ให้ความสำคัญกับความปลอดภัยทาง cyber มาตรฐาน PDPA และภาษาที่ตรงไปตรงมา..."
                      className={`w-full p-3 rounded-xl text-xs font-medium border outline-none transition-all leading-relaxed ${
                        isDarkMode
                          ? "bg-[#202225] border-[#32353a] text-white placeholder-gray-400 focus:border-orange-500"
                          : "bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-500 focus:border-orange-500"
                      }`}
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{isLoading ? "กำลังบันทึก..." : "บันทึกบริบทเฉพาะตัว"}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Sub Tab 3: Password Form */}
              {profileSubTab === "password" && (
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      รหัสผ่านเดิม (Old Password)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="password"
                        required
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                          isDarkMode
                            ? "bg-[#202225] border-[#32353a] text-white focus:border-orange-500"
                            : "bg-gray-50 border-gray-300 text-gray-900 focus:border-orange-500"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      รหัสผ่านใหม่ (New Password)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="อย่างน้อย 6 ตัวอักษร"
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                          isDarkMode
                            ? "bg-[#202225] border-[#32353a] text-white focus:border-orange-500"
                            : "bg-gray-50 border-gray-300 text-gray-900 focus:border-orange-500"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`text-xs font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>
                      ยืนยันรหัสผ่านใหม่ (Confirm New Password)
                    </label>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                        className={`w-full pl-10 pr-3 py-2.5 rounded-xl text-xs font-medium border outline-none transition-all ${
                          isDarkMode
                            ? "bg-[#202225] border-[#32353a] text-white focus:border-orange-500"
                            : "bg-gray-50 border-gray-300 text-gray-900 focus:border-orange-500"
                        }`}
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 px-4 bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{isLoading ? "กำลังเปลี่ยน..." : "ยืนยันเปลี่ยนรหัสผ่าน"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
