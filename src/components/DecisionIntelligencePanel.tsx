import { useMemo, useState } from "react";
import { GitFork, ShieldAlert, Users, BarChart3, CheckCircle2 } from "lucide-react";

type ScoreRow = {
  option: string;
  net_score: number;
  risk: string;
  benefit: string;
  budget: string;
};

type Audit = {
  raw: number;
  penalty: number;
  alignment: number;
  final: number;
  formula: string;
  basis: string[];
};

type Stakeholder = {
  group: string;
  action: string;
  message: string;
  timing: string;
};

type Risk = {
  title: string;
  severity: "High" | "Medium" | "Low";
  likelihood: "High" | "Medium" | "Low";
  description: string;
  mitigation: string;
};

interface Props {
  scorecard?: ScoreRow[];
  audit?: Audit;
  stakeholders?: Stakeholder[];
  decision?: string;
  confidence?: number;
  isDarkMode?: boolean;
}

const fallbackRisks: Risk[] = [
  {
    title: "ข้อมูลหรือบริบทไม่ครบ",
    severity: "High",
    likelihood: "Medium",
    description: "ข้อสรุปอาจเปลี่ยนเมื่อมีข้อมูลสำคัญเพิ่มเข้ามา",
    mitigation: "กำหนดหลักฐานที่ต้องตรวจเพิ่มก่อนขยายผล",
  },
  {
    title: "ต้นทุนการเปลี่ยนผ่าน",
    severity: "Medium",
    likelihood: "Medium",
    description: "การเปลี่ยนแปลงอาจเพิ่มภาระทีมและงบประมาณชั่วคราว",
    mitigation: "เริ่ม pilot ขนาดเล็กและตั้งจุดหยุดตรวจสอบ",
  },
  {
    title: "ผู้มีส่วนได้เสียไม่เห็นพ้อง",
    severity: "Medium",
    likelihood: "Low",
    description: "การนำไปใช้อาจช้าหากสารและเจ้าของการตัดสินใจไม่ชัด",
    mitigation: "ใช้แผนสื่อสารแยกตามกลุ่มและรับ feedback เป็นรอบ",
  },
];

export default function DecisionIntelligencePanel({
  scorecard = [],
  audit,
  stakeholders = [],
  decision,
  confidence = 0,
  isDarkMode = true,
}: Props) {
  const [tab, setTab] = useState<"decision" | "risk" | "stakeholders">("decision");
  const [selectedRisk, setSelectedRisk] = useState<Risk | null>(null);
  const risks = useMemo(() => fallbackRisks, []);
  const rows = scorecard.length > 0 ? scorecard : [
    { option: "ทางเลือก A", net_score: Math.round(confidence * 100), risk: "ต้องตรวจหลักฐานเพิ่ม", benefit: "เริ่มทดลองได้เร็ว", budget: "ต่ำ–ปานกลาง" },
    { option: "ทางเลือก B", net_score: Math.max(45, Math.round(confidence * 100) - 7), risk: "ประสานงานสูง", benefit: "ผลกระทบระยะกลาง", budget: "ปานกลาง" },
    { option: "ทางเลือก C", net_score: Math.max(40, Math.round(confidence * 100) - 14), risk: "ล่าช้า", benefit: "ลดการลงทุนระยะสั้น", budget: "ต่ำ" },
  ];
  const panel = isDarkMode ? "bg-[#111213] border-[#2d2f31]" : "bg-white border-gray-200";
  const muted = isDarkMode ? "text-gray-400" : "text-gray-500";

  return (
    <section className={`rounded-2xl border p-4 md:p-6 space-y-5 ${panel}`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-orange-500" />
            <h2 className="text-base md:text-lg font-extrabold">Decision Intelligence</h2>
          </div>
          <p className={`text-xs mt-1 ${muted}`}>เครื่องมือเสริมจาก FIRE Framework: เปรียบเทียบทางเลือก ตรวจความเสี่ยง และวางแผนผู้มีส่วนได้เสีย</p>
        </div>
        {audit && (
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-violet-400">Closed-loop confidence</div>
            <div className="font-mono font-bold text-violet-300">{Math.round(audit.final * 100)}%</div>
          </div>
        )}
      </div>

      <div className={`flex gap-1 p-1 rounded-xl border ${isDarkMode ? "bg-black/20 border-[#2d2f31]" : "bg-gray-50 border-gray-200"}`}>
        {[
          ["decision", "Scorecard", BarChart3],
          ["risk", "Risk Matrix", ShieldAlert],
          ["stakeholders", "Stakeholders", Users],
        ].map(([value, label, Icon]) => (
          <button
            key={value as string}
            onClick={() => setTab(value as typeof tab)}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition-colors ${
              tab === value ? "bg-orange-500 text-white" : `${muted} hover:text-orange-400`
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label as string}
          </button>
        ))}
      </div>

      {tab === "decision" && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-cyan-500/20">
            <table className="min-w-full text-xs">
              <thead className="bg-cyan-500/10 text-cyan-300">
                <tr><th className="text-left p-2">ทางเลือก</th><th className="p-2">Net Score</th><th className="text-left p-2">Risk</th><th className="text-left p-2">Benefit</th><th className="text-left p-2">Budget</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.option} className="border-t border-gray-800/60">
                    <td className="p-2 font-semibold">{row.option}</td>
                    <td className="p-2 text-center font-mono font-bold text-cyan-300">{row.net_score}</td>
                    <td className={`p-2 ${muted}`}>{row.risk}</td>
                    <td className={`p-2 ${muted}`}>{row.benefit}</td>
                    <td className={`p-2 ${muted}`}>{row.budget}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {decision && <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3 text-xs"><span className="font-bold text-orange-400">ข้อสรุป:</span> {decision}</div>}
          {audit && (
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-300"><CheckCircle2 className="w-4 h-4" /> Confidence Audit</div>
              <div className="font-mono text-xs">{audit.formula}: {Math.round(audit.raw * 100)}% − {Math.round(audit.penalty * 100)}% + {Math.round(audit.alignment * 100)}% = <b>{Math.round(audit.final * 100)}%</b></div>
              <ul className={`list-disc pl-5 text-[11px] ${muted}`}>{audit.basis.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {tab === "risk" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            {(["High", "Medium", "Low"] as const).map((severity) => (
              <div key={severity} className="space-y-2">
                <div className="font-bold text-gray-400 text-center">{severity} impact</div>
                {(["High", "Medium", "Low"] as const).map((likelihood) => {
                  const matches = risks.filter((risk) => risk.severity === severity && risk.likelihood === likelihood);
                  return <div key={likelihood} className={`min-h-16 rounded-lg border p-2 ${severity === "High" ? "bg-rose-500/10 border-rose-500/20" : severity === "Medium" ? "bg-amber-500/10 border-amber-500/20" : "bg-emerald-500/10 border-emerald-500/20"}`}>
                    <div className="opacity-60">{likelihood}</div>
                    {matches.map((risk) => <button key={risk.title} onClick={() => setSelectedRisk(risk)} className="mt-1 block w-full text-left font-semibold hover:text-orange-300">{risk.title}</button>)}
                  </div>;
                })}
              </div>
            ))}
          </div>
          <div className={`rounded-xl border p-4 ${isDarkMode ? "bg-black/20 border-[#2d2f31]" : "bg-gray-50 border-gray-200"}`}>
            {selectedRisk ? <><div className="font-bold text-sm">{selectedRisk.title}</div><p className={`text-xs mt-2 ${muted}`}>{selectedRisk.description}</p><div className="mt-3 text-xs text-emerald-400"><b>Mitigation:</b> {selectedRisk.mitigation}</div></> : <div className={`text-xs ${muted}`}>เลือกความเสี่ยงในตารางเพื่อดูรายละเอียดและแนวทางลดผลกระทบ</div>}
          </div>
        </div>
      )}

      {tab === "stakeholders" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(stakeholders.length ? stakeholders : [
            { group: "ผู้บริหาร", action: "อนุมัติเกณฑ์ตัดสินใจ", message: "ทบทวนคะแนน ความเสี่ยง และงบประมาณ", timing: "ก่อนเริ่มทดลอง" },
            { group: "พนักงาน", action: "เตรียมผู้ปฏิบัติงาน", message: "สื่อสารผลกระทบและเปิดรับ feedback", timing: "ก่อนและระหว่างทดลอง" },
            { group: "กฎหมาย", action: "ตรวจข้อกำกับและความรับผิด", message: "กำหนดเงื่อนไขอนุมัติก่อนใช้ข้อมูลจริง", timing: "ก่อนเปิดใช้" },
            { group: "ลูกค้า", action: "แจ้งการเปลี่ยนแปลง", message: "สื่อสารประโยชน์ ข้อจำกัด และช่องทางช่วยเหลือ", timing: "ก่อนและหลังเปิดใช้" },
          ]).map((item) => (
            <div key={item.group} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
              <div className="flex items-center justify-between"><span className="font-bold text-sm text-amber-300">{item.group}</span><span className={`text-[10px] ${muted}`}>{item.timing}</span></div>
              <div className="text-xs font-semibold mt-2">{item.action}</div>
              <div className={`text-xs mt-1 ${muted}`}>{item.message}</div>
            </div>
          ))}
        </div>
      )}

      <div className={`flex items-center gap-2 text-[11px] ${muted}`}>
        <GitFork className="w-3.5 h-3.5" /> ข้อมูลช่วยตัดสินใจเท่านั้น — อำนาจอนุมัติขั้นสุดท้ายยังเป็นของมนุษย์
      </div>
    </section>
  );
}