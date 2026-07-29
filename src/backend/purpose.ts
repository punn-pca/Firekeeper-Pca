import { CognitiveState } from "./state";

const DEFAULT_CONSTRAINTS = [
  "Do not replace human judgment.",
  "State uncertainty explicitly.",
  "Prefer evidence over assumption.",
];

export class PurposeEngine {
  process(state: CognitiveState): CognitiveState {
    const request = state.user_input.trim();
    
    // Determine query type
    const isPhilosophy = /จริยธรรม|คุณธรรม|ผิดถูก|ดีชั่ว|ethics|moral|philosophy|ปรัชญา|ความจริง|สัจจะ|ความรู้|epistemology|truth/i.test(request);
    const isAI = /ai|ปัญญาประดิษฐ์|alignment|safety|control|agi|model|llm/i.test(request);
    const isVerification = /code|program|verify|correctness|พิสูจน์|ตรรกะ|formal|logic/i.test(request);
    const isDecision = /ตัดสินใจ|เลือก|ดีไหม|ทางเลือก|decision|choice|select/i.test(request);
    const isComparison = /เปรียบเทียบ|เทียบ|ข้อดีข้อเสีย|vs|difference|ดีกว่า/i.test(request);

    if (state.language === "th") {
      if (!request) {
        state.purpose = "ขอให้ผู้ใช้ระบุคำถามก่อนที่จะสร้างคำตอบ";
      } else if (isComparison) {
        state.purpose = `เปรียบเทียบโครงสร้างและข้อแตกต่างอย่างเป็นกลางเพื่อให้เห็นแง่มุมรอบด้าน`;
      } else if (isPhilosophy || isAI) {
        state.purpose = `อธิบายหลักการ ทฤษฎี หรือแนวคิดเชิงลึกเพื่อให้ผู้ใช้เข้าใจแก่นแท้อย่างถ่องแท้`;
      } else if (isVerification) {
        state.purpose = `แยกแยะองค์ประกอบ ประเมินข้อเท็จจริง และความสมเหตุสมผลเพื่อรับประกันความน่าเชื่อถือเชิงระบบ`;
      } else if (isDecision) {
        state.purpose = `ช่วยจัดเรียงหลักคิด ถ่วงน้ำหนักผลกระทบ และสนับสนุนการตัดสินใจด้วยตัวคุณเอง`;
      } else {
        state.purpose = `ช่วยวิเคราะห์ ตรวจสอบข้อมูล และเสนอทางเลือกให้ตัดสินใจได้อย่างรอบคอบ`;
      }
    } else {
      if (!request) {
        state.purpose = "Ask the user for a question before generating a response.";
      } else if (isComparison) {
        state.purpose = `Objectively compare structures and trade-offs`;
      } else if (isPhilosophy || isAI) {
        state.purpose = `Explain principles, theories, or deep concepts`;
      } else if (isVerification) {
        state.purpose = `Analyze components, evaluate facts, and verify correctness`;
      } else if (isDecision) {
        state.purpose = `Organize thoughts, weigh impacts, support user-owned decisions`;
      } else {
        state.purpose = `Analyze, verify data, and present alternatives`;
      }
    }

    state.constraints = [...DEFAULT_CONSTRAINTS];
    return state;
  }
}
