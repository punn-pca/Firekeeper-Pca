import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, ShieldCheck, Users, RefreshCw, ChevronDown, Crown, Sparkles, BarChart3 } from "lucide-react";

// Tier definitions — duplicated here (vs. src/backend/user_store.ts) so the
// component stays out of the server bundle. Keep in sync if pricing changes.
type TierKey = "free" | "standard" | "pro" | "ultimate";

interface TierConfig {
  key: TierKey;
  label: string;
  labelTh: string;
  priceThb: number;
  monthlyTokens: number;
}

const TIERS: Record<TierKey, TierConfig> = {
  free:     { key: "free",     label: "Free",     labelTh: "ฟรี",     priceThb:   0, monthlyTokens:     50_000 },
  standard: { key: "standard", label: "Standard", labelTh: "มาตรฐาน", priceThb: 199, monthlyTokens:    200_000 },
  pro:      { key: "pro",      label: "Pro",      labelTh: "โปร",    priceThb: 599, monthlyTokens:    700_000 },
  ultimate: { key: "ultimate", label: "Ultimate", labelTh: "พรีเมียม", priceThb: 999, monthlyTokens: 1_500_000 },
};

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  tier: TierKey;
  tokens_used: number;
  tokens_remaining: number;
  monthly_quota: number;
  percent_used: number;
  reset_at: string;
  last_login_at: string;
}

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  authToken: string;
  isDarkMode: boolean;
  onPromoted?: () => void;
}

const TIER_LABELS: Record<TierConfig["key"], { th: string; price: number }> = {
  free:     { th: "ฟรี",     price: 0   },
  standard: { th: "มาตรฐาน", price: 199 },
  pro:      { th: "โปร",    price: 599 },
  ultimate: { th: "พรีเมียม", price: 999 },
};

function formatNumber(n: number): string {
  return n.toLocaleString("th-TH");
}

function formatDate(iso: string): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
}

export default function AdminPanel({ isOpen, onClose, authToken, isDarkMode, onPromoted }: AdminPanelProps) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [filter, setFilter] = useState("");

  const loadUsers = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "โหลดข้อมูลไม่สำเร็จ");
      setUsers(data.users || []);
    } catch (err: any) {
      setStatus({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handlePromote = async (userId: string, tier: TierConfig["key"]) => {
    setStatus(null);
    try {
      const res = await fetch("/api/admin/promote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ userId, tier }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "อัปเดต tier ไม่สำเร็จ");
      const tierLabel = TIER_LABELS[tier].th;
      setStatus({ type: "success", text: `อัปเดตเป็น ${tierLabel} เรียบร้อย` });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, tier, tokens_used: 0, percent_used: 0 } : u)));
      onPromoted?.();
    } catch (err: any) {
      setStatus({ type: "error", text: err.message });
    }
  };

  const filtered = users.filter((u) => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    return u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q);
  });

  const stats = users.reduce(
    (acc, u) => {
      acc.total++;
      acc[u.tier] = (acc[u.tier] ?? 0) + 1;
      acc.total_tokens_used += u.tokens_used;
      return acc;
    },
    { total: 0, free: 0, standard: 0, pro: 0, ultimate: 0, total_tokens_used: 0 } as Record<string, number>
  );

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className={`w-full max-w-5xl p-5 md:p-6 rounded-t-2xl md:rounded-2xl border shadow-2xl relative flex flex-col max-h-[94vh] md:max-h-[92vh] sheet-grab-card sheet-bottom-safe ${
            isDarkMode ? "bg-[#18191b] border-[#2f3135] text-white" : "bg-white border-gray-200 text-gray-900"
          }`}
        >
          {/* Large, Easy-to-click Close button */}
          <button
            onClick={onClose}
            className={`absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border shadow-sm ${
              isDarkMode
                ? "bg-[#222427] border-[#32353a] text-gray-200 hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/40"
                : "bg-gray-100 border-gray-300 text-gray-800 hover:bg-rose-100 hover:text-rose-600 hover:border-rose-300"
            }`}
            title="ปิดหน้าต่าง (Close)"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-4 shrink-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <span>แผงควบคุมสมาชิก (Admin Console)</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30">ADMIN</span>
              </h3>
              <p className={`text-xs ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                จัดการ tier และโควต้า token ของผู้ใช้ทุกคน · อัปเกรดด้วยตนเอง (ไม่ต้องเชื่อมต่อ Payment provider)
              </p>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-4 shrink-0">
            {[
              { label: "ผู้ใช้ทั้งหมด", value: stats.total, color: "orange" },
              { label: "ฟรี", value: stats.free ?? 0, color: "gray" },
              { label: "มาตรฐาน 199", value: stats.standard ?? 0, color: "blue" },
              { label: "โปร 599", value: stats.pro ?? 0, color: "purple" },
              { label: "พรีเมียม 999", value: stats.ultimate ?? 0, color: "amber" },
            ].map((s, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border ${
                  isDarkMode ? "bg-[#212326] border-[#32353a]" : "bg-gray-50 border-gray-200"
                }`}
              >
                <div className={`text-[10px] font-bold uppercase ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {s.label}
                </div>
                <div className="text-xl font-extrabold mt-0.5">{s.value}</div>
              </div>
            ))}
          </div>

          {/* Toolbar */}
          <div className="flex items-center gap-2 mb-3 shrink-0">
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="ค้นหาชื่อหรืออีเมล..."
              className={`flex-1 px-3 py-2 rounded-xl text-xs font-medium border outline-none ${
                isDarkMode
                  ? "bg-[#212326] border-[#32353a] text-white focus:border-amber-500"
                  : "bg-white border-gray-200 text-gray-900 focus:border-amber-500"
              }`}
            />
            <button
              onClick={loadUsers}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>รีเฟรช</span>
            </button>
          </div>

          {status && (
            <div
              className={`p-2.5 mb-3 rounded-xl border text-xs font-bold shrink-0 ${
                status.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}
            >
              {status.text}
            </div>
          )}

          {/* User Table */}
          <div className="flex-1 overflow-y-auto pr-1">
            <table className="w-full text-xs">
              <thead className={`sticky top-0 ${isDarkMode ? "bg-[#18191b]" : "bg-white"}`}>
                <tr className={`text-[10px] uppercase font-bold ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                  <th className="text-left py-2 px-2">ผู้ใช้</th>
                  <th className="text-left py-2 px-2">Tier</th>
                  <th className="text-left py-2 px-2">ใช้ไป / โควต้า</th>
                  <th className="text-left py-2 px-2">รีเซ็ตเมื่อ</th>
                  <th className="text-right py-2 px-2">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-gray-400 text-xs">
                      {loading ? "กำลังโหลด..." : "ไม่พบผู้ใช้"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => (
                    <tr
                      key={u.id}
                      className={`border-t ${isDarkMode ? "border-[#2a2c2f] hover:bg-[#212326]" : "border-gray-100 hover:bg-gray-50"}`}
                    >
                      <td className="py-2 px-2">
                        <div className="font-bold text-sm">{u.name}</div>
                        <div className={`text-[10px] ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                          {u.email}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <TierBadge tier={u.tier} isDarkMode={isDarkMode} />
                      </td>
                      <td className="py-2 px-2">
                        <UsageBar used={u.tokens_used} quota={u.monthly_quota} isDarkMode={isDarkMode} />
                        <div className={`text-[10px] mt-0.5 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                          {formatNumber(u.tokens_used)} / {formatNumber(u.monthly_quota)} ({Math.round(u.percent_used)}%)
                        </div>
                      </td>
                      <td className={`py-2 px-2 text-[11px] ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                        {formatDate(u.reset_at)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <PromoteMenu
                          currentTier={u.tier}
                          isDarkMode={isDarkMode}
                          onPromote={(tier) => handlePromote(u.id, tier)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

function TierBadge({ tier, isDarkMode }: { tier: TierConfig["key"]; isDarkMode: boolean }) {
  const palette: Record<TierConfig["key"], { bg: string; text: string; icon: React.ReactNode }> = {
    free:     { bg: "bg-gray-500/20 border-gray-500/30", text: "text-gray-400", icon: null },
    standard: { bg: "bg-blue-500/20 border-blue-500/30",  text: "text-blue-400",  icon: null },
    pro:      { bg: "bg-purple-500/20 border-purple-500/30", text: "text-purple-400", icon: <Sparkles className="w-3 h-3" /> },
    ultimate: { bg: "bg-amber-500/20 border-amber-500/30",  text: "text-amber-400",  icon: <Crown className="w-3 h-3" /> },
  };
  const p = palette[tier];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${p.bg} ${p.text}`}>
      {p.icon}
      {TIERS[tier].labelTh}
    </span>
  );
}

function UsageBar({ used, quota, isDarkMode }: { used: number; quota: number; isDarkMode: boolean }) {
  const pct = quota > 0 ? Math.min(100, (used / quota) * 100) : 0;
  const color =
    pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className={`w-32 h-1.5 rounded-full overflow-hidden ${isDarkMode ? "bg-[#2a2c2f]" : "bg-gray-200"}`}>
      <div className={`h-full ${color} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function PromoteMenu({
  currentTier,
  isDarkMode,
  onPromote,
}: {
  currentTier: TierKey;
  isDarkMode: boolean;
  onPromote: (tier: TierKey) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer border ${
          isDarkMode
            ? "bg-[#212326] border-[#32353a] hover:border-amber-500/50 text-gray-300"
            : "bg-white border-gray-200 hover:border-amber-400 text-gray-700"
        }`}
      >
        <span>เปลี่ยน tier</span>
        <ChevronDown className="w-3 h-3" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className={`absolute right-0 mt-1 w-48 rounded-xl border shadow-xl z-20 p-1 ${
              isDarkMode ? "bg-[#212326] border-[#32353a]" : "bg-white border-gray-200"
            }`}
          >
            {(Object.keys(TIERS) as TierConfig["key"][]).map((k) => {
              const cfg = TIERS[k];
              const isCurrent = k === currentTier;
              return (
                <button
                  key={k}
                  onClick={() => {
                    setOpen(false);
                    if (!isCurrent) onPromote(k);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-[11px] flex items-center justify-between cursor-pointer transition-colors ${
                    isCurrent
                      ? isDarkMode
                        ? "bg-amber-500/10 text-amber-400"
                        : "bg-amber-50 text-amber-600"
                      : isDarkMode
                        ? "hover:bg-[#2a2c2f] text-gray-300"
                        : "hover:bg-gray-100 text-gray-700"
                  }`}
                >
                  <span className="font-bold">{cfg.labelTh}</span>
                  <span className={`text-[10px] ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>
                    {cfg.monthlyTokens.toLocaleString("th-TH")} tokens
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
