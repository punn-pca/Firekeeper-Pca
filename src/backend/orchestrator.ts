import { CognitiveStage, COGNITIVE_DNA } from "./cognitive_dna";
import { CognitiveState } from "./state";
import { Firekeeper } from "./governance";
import { MemoryEngine, MemoryLayer } from "./memory";
import { PurposeEngine } from "./purpose";
import { settings } from "./config";

const THAI_SCRIPT_REGEX = /[\u0E00-\u0E7F]/;

function detectLanguage(text: string): "th" | "en" {
  return THAI_SCRIPT_REGEX.test(text) ? "th" : "en";
}

function isImageGenerationRequest(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase().trim();
  if (
    lower.startsWith("/image") ||
    lower.startsWith("/draw") ||
    lower.startsWith("/generate") ||
    lower.startsWith("/img")
  ) {
    return true;
  }
  const imageKeywords = [
    "สร้างภาพ", "สร้างรูป", "วาดภาพ", "วาดรูป", "สร้างรูปภาพ", "รูปภาพของ",
    "generate image", "draw image", "create image", "generate picture", 
    "draw picture", "create picture", "make an image", "make a picture",
    "generate photo", "create photo", "ภาพวาด", "วาดแสดง", "สร้างโปสเตอร์"
  ];
  return imageKeywords.some((keyword) => lower.includes(keyword));
}

export class Orchestrator {
  memory: MemoryEngine;
  purposeEngine: PurposeEngine;
  firekeeper: Firekeeper;
  useLLM: boolean;
  provider: string;
  model: string;
  temperature: number;
  tone: string;
  deepReasoning: boolean;
  personalContext: string;
  openaiApiKey?: string;
  geminiApiKey?: string;
  onStageProgress?: (stage: CognitiveStage, detail: string) => void;

  constructor(options?: {
    memory?: MemoryEngine;
    useLLM?: boolean;
    provider?: string;
    model?: string;
    temperature?: number;
    tone?: string;
    deepReasoning?: boolean;
    personalContext?: string;
    openaiApiKey?: string;
    geminiApiKey?: string;
    onStageProgress?: (stage: CognitiveStage, detail: string) => void;
  }) {
    this.memory = options?.memory ?? new MemoryEngine();
    this.purposeEngine = new PurposeEngine();
    this.firekeeper = new Firekeeper();
    
    this.provider = options?.provider ?? settings.llm.provider;
    this.model = options?.model ?? settings.llm.model;
    this.temperature = options?.temperature ?? settings.llm.temperature;
    this.useLLM = options?.useLLM !== false;
    this.tone = options?.tone ?? "Formal Architect";
    this.deepReasoning = !!options?.deepReasoning;
    this.personalContext = options?.personalContext ?? "";
    this.openaiApiKey = options?.openaiApiKey;
    this.geminiApiKey = options?.geminiApiKey;
    this.onStageProgress = options?.onStageProgress;
  }

  private _stageDone(stage: CognitiveStage, detail: string): void {
    this.onStageProgress?.(stage, detail);
  }

  private async _fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs = 20000,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }

  async think(userInput: string): Promise<CognitiveState> {
    const state = new CognitiveState(userInput);
    
    this._observe(state);
    this._stageDone(CognitiveStage.OBSERVATION, `พบข้อมูลนำเข้า ${state.observations.length} รายการ และตรวจภาษาเป็น ${state.language === "th" ? "ไทย" : "อังกฤษ"}`);
    await this._understand(state);                  // Step 1: Gemini Semantic Extraction
    this._stageDone(CognitiveStage.UNDERSTANDING, `[ขั้นตอนที่ 1/2: Gemini] สกัดเจตนาและบริบท: ${state.understanding.slice(0, 160)}`);
    this._identify_purpose(state);
    this._stageDone(CognitiveStage.PURPOSE, `กำหนดวัตถุประสงค์และข้อจำกัดแล้ว ${state.constraints.length} รายการ`);
    this._retrieve_memory(state);
    this._stageDone(CognitiveStage.MEMORY, `ตรวจความทรงจำที่เกี่ยวข้องแล้ว ${state.memories.length} รายการ`);
    this._build_mental_model(state);
    this._stageDone(CognitiveStage.MENTAL_MODEL, `เลือกกรอบวิเคราะห์: ${state.mental_models[0] || "General Analysis"}`);
    if (state.hypotheses.length === 0) {
      this._generate_hypotheses(state);
    } else {
      state.record(CognitiveStage.HYPOTHESIS, {
        hypotheses: state.hypotheses,
        source: "from_gemini_step1",
      });
    }
    this._stageDone(CognitiveStage.HYPOTHESIS, `สร้างสมมติฐานที่ตรวจสอบได้ ${state.hypotheses.length} ข้อ`);
    await this._evaluate_evidence(state);           // Step 2: OpenAI Evidence Evaluation & Critique
    this._stageDone(CognitiveStage.EVIDENCE_EVALUATION, `[ขั้นตอนที่ 2/2: OpenAI] ประเมินหลักฐานและวิพากษ์ความเสี่ยง ความมั่นใจ ${Math.round(state.confidence * 100)}%`);
    if (state.critique.length === 0) {
      this._critique(state);
    } else {
      state.record(CognitiveStage.CRITIQUE, {
        critique: state.critique,
        source: "from_openai_step2",
      });
    }
    this._stageDone(CognitiveStage.CRITIQUE, `พบจุดวิพากษ์และความเสี่ยง ${state.critique.length} ประเด็น`);
    
    // Governance check
    this.firekeeper.review(state);
    
    this._decide(state);
    this._stageDone(CognitiveStage.DECISION, `เปรียบเทียบทางเลือกและสร้าง scorecard ${state.decision_scorecard.length} แถว`);
    await this._communicate(state);                 // Final Synthesis
    this._stageDone(CognitiveStage.COMMUNICATION, `สังเคราะห์คำตอบจากหลักฐานและข้อจำกัดแล้ว ${state.response.length} ตัวอักษร`);
    this._reflect(state);
    this._stageDone(CognitiveStage.REFLECTION, `ตรวจทานข้อจำกัดและสิ่งที่ยังพิสูจน์ไม่ได้ ${state.reflection.length} ประเด็น`);
    this._learn(state);
    this._stageDone(CognitiveStage.LEARNING, `บันทึกบทเรียนจากผลวิเคราะห์ ${state.learning.length} รายการ`);
    this._validate_trace(state);
    
    return state;
  }

  private _observe(state: CognitiveState): void {
    const observation = state.user_input.trim();
    if (observation) {
      state.observations.push(observation);
      state.language = detectLanguage(observation);
    } else {
      state.uncertainty.push("No request was provided.");
    }
    state.record(CognitiveStage.OBSERVATION, {
      observations: state.observations,
      uncertainty: [...state.uncertainty],
    });
  }

  private async _understand(state: CognitiveState): Promise<void> {
    // STEP 1 (Sequential Pipeline Step 1/2): Gemini Semantic Extraction
    if (this.useLLM && state.user_input.trim().length > 0) {
      let extraction = await this._callGeminiJson(
        state,
        this._extractionPrompt(state),
        "Step 1: Gemini Semantic Extraction"
      );
      if (!extraction) {
        state.notes.push("Step 1 Gemini not available/failed. Attempting OpenAI fallback for Step 1.");
        extraction = await this._callOpenAIJson(
          state,
          this._extractionPrompt(state),
          "Step 1 Fallback: OpenAI Semantic Extraction"
        );
      }
      if (extraction && this._applyExtraction(state, extraction)) {
        state.record(CognitiveStage.UNDERSTANDING, {
          understanding: state.understanding,
          extraction,
          step_info: "Step 1/2: Gemini Semantic Extraction Completed",
        });
        return;
      }
      state.notes.push("Extraction LLM call fell through; using deterministic intent classifier.");
    }

    const userInput = state.user_input.trim();
    
    // Analyze intent dynamically
    let intentTH = "";
    let intentEN = "";
    
    if (userInput.length === 0) {
      intentTH = "ข้อมูลที่ให้มาไม่เพียงพอต่อการทำความเข้าใจบริบทครับ";
      intentEN = "There is insufficient input to establish context.";
    } else {
      const isPhilosophy = /จริยธรรม|คุณธรรม|ผิดถูก|ดีชั่ว|ethics|moral|philosophy|ปรัชญา|ความจริง|สัจจะ|ความรู้|epistemology|truth/i.test(userInput);
      const isAI = /ai|ปัญญาประดิษฐ์|alignment|safety|control|agi|model|llm/i.test(userInput);
      const isVerification = /code|program|verify|correctness|พิสูจน์|ตรรกะ|formal|logic/i.test(userInput);
      const isDecision = /ตัดสินใจ|เลือก|ดีไหม|ทางเลือก|decision|choice|select/i.test(userInput);
      const isComparison = /เปรียบเทียบ|เทียบ|ข้อดีข้อเสีย|vs|difference|ดีกว่า/i.test(userInput);
      
      if (isPhilosophy) {
        intentTH = "ผู้ใช้ต้องการถกประเด็นหรือคิดเรื่องปรัชญา จริยธรรม หรือทฤษฎีความรู้ อยากทำความเข้าใจประเด็นเหล่านี้ให้ลึกซึ้งและชัดเจนขึ้นครับ";
        intentEN = "The user seeks philosophical exploration, ethical framework analysis, or epistemological clarity.";
      } else if (isAI) {
        intentTH = "ผู้ใช้กำลังไตร่ตรองเรื่องความปลอดภัยของ AI การจัดวางพฤติกรรม และการควบคุมดูแลระบบ AI ให้เหมาะสมและปลอดภัยต่อมนุษย์";
        intentEN = "The user is examining AI Alignment, ethics, system safety, or model behavior controls.";
      } else if (isVerification) {
        intentTH = "ผู้ใช้ต้องการตรวจสอบความถูกต้องของโค้ดโปรแกรม หรือตรวจสอบตรรกะและเหตุผลความน่าเชื่อถือเชิงระบบครับ";
        intentEN = "The user is validating software code correctness, mathematical logic, or formal verification specs.";
      } else if (isDecision) {
        intentTH = "ผู้ใช้กำลังเปรียบเทียบทางเลือกต่าง ๆ และต้องการแนวทางหรือข้อคิดมาช่วยในการประเมินเพื่อตัดสินใจด้วยตนเอง";
        intentEN = "The user is weighing alternative paths and requires clean parameters for an autonomous decision.";
      } else if (isComparison) {
        intentTH = "ผู้ใช้ต้องการเปรียบเทียบความแตกต่างและข้อดีข้อเสียของแต่ละส่วน เพื่อให้เห็นมุมมองและมิติที่กว้างขึ้นรอบด้าน";
        intentEN = "The user wants to objectively compare different options and their trade-offs to get a comprehensive perspective.";
      } else {
        intentTH = "ผู้ใช้ต้องการวิเคราะห์หรือประเมินข้อมูลทั่วไป เพื่อช่วยทำความเข้าใจสถานการณ์และหาแนวทางเดินต่อครับ";
        intentEN = "The user wants to analyze general information to clarify the context and find the best way forward.";
      }
    }

    state.understanding = state.language === "th" ? intentTH : intentEN;
    state.record(CognitiveStage.UNDERSTANDING, {
      understanding: state.understanding,
    });
  }

  private _identify_purpose(state: CognitiveState): void {
    this.purposeEngine.process(state);
    state.record(CognitiveStage.PURPOSE, {
      purpose: state.purpose,
      constraints: state.constraints,
    });
  }

  private _retrieve_memory(state: CognitiveState): void {
    const userInput = state.user_input;
    const retrieved = this.memory.retrieve(userInput, 3);
    state.memories = retrieved;

    const convTag = `Session #${Math.floor(Math.random() * 899) + 100}`;
    
    // Build explicit Memory Trace tracking entries
    if (retrieved.length > 0) {
      state.memory_traces = retrieved.map((mem, idx) => {
        const prevConf = mem.confidence || 0.72;
        const updatedConf = Math.min(0.95, Number((prevConf + 0.12).toFixed(2)));
        if (mem.id) {
          this.memory.recordUsage(mem.id, convTag, updatedConf);
        }
        return {
          memoryId: mem.id || `Memory #${idx + 1}`,
          createdByStage: mem.createdByStage || "Stage 12 (LEARNING)",
          usedInConversations: Array.from(new Set([...(mem.usedInConversations || []), convTag])),
          confidenceShift: {
            from: prevConf,
            to: updatedConf,
          },
          content: mem.content,
          layer: mem.layer,
        };
      });
    } else {
      // When no prior memory meets the strict contextual relevance threshold
      state.memory_traces = [
        {
          memoryId: `Memory #NewTopic`,
          createdByStage: "Stage 4 (MEMORY) - Context Filtering",
          usedInConversations: [convTag],
          confidenceShift: {
            from: 1.0,
            to: 1.0,
          },
          content: `ไม่พบบันทึกความทรงจำเดิมที่ตรงกับบริบทโจทย์นี้โดยตรง (ระบบใช้บริบทตั้งต้นเฉพาะโจทย์ปัจจุบันเพื่อความถูกต้องสูงสุด)`,
          layer: "project",
        }
      ];
    }

    state.record(CognitiveStage.MEMORY, {
      memories: state.memories,
      memory_traces: state.memory_traces,
    });
  }

  private _build_mental_model(state: CognitiveState): void {
    const userInput = state.user_input;
    let metaDomain = "General Analysis & Reason Synthesis (การคิดและวิเคราะห์ด้วยเหตุผลทั่วไป)";
    let metaDescription = "ช่วยไตร่ตรอง แยกแยะข้อเท็จจริง และมองมุมต่าง ๆ เพื่อช่วยให้เข้าใจปัญหาได้ชัดเจนขึ้น";
    
    if (/epistemology|knowledge|truth|ความจริง|สัจจะ|ความรู้/i.test(userInput)) {
      metaDomain = "Epistemology (การประเมินแหล่งที่มาและความน่าเชื่อถือของข้อมูล)";
      metaDescription = "ตรวจสอบความน่าเชื่อถือ แหล่งที่มา และความถูกต้องของข้อมูลว่ามีน้ำหนักมากแค่ไหน";
    } else if (/alignment|safety|ai|ethics|moral|ปัญญาประดิษฐ์|จริยธรรม|ดีชั่ว/i.test(userInput)) {
      metaDomain = "AI Alignment & Ethics (การออกแบบ AI ให้ปลอดภัยและเป็นประโยชน์ต่อมนุษย์)";
      metaDescription = "วิเคราะห์ว่าระบบ AI จะทำงานได้อย่างปลอดภัย เข้าใจและสอดคล้องกับความต้องการของคนทำงานจริงไหม";
    } else if (/verify|formal|correctness|logic|code|program|พิสูจน์|ตรวจสอบ|ตรรกะ/i.test(userInput)) {
      metaDomain = "Formal Verification & Logic (การเช็คความถูกต้องและความปลอดภัยของโปรแกรม)";
      metaDescription = "เช็คโครงสร้างตรรกะและโค้ดเพื่อหาข้อบกพร่องหรือจุดเสี่ยงที่อาจทำให้ระบบทำงานผิดพลาด";
    } else if (/decide|choose|ทางเลือก|เลือก|ดีไหม|ตัดสินใจ/i.test(userInput)) {
      metaDomain = "Decision Theory & Trade-offs (การเปรียบเทียบข้อดีข้อเสียของแต่ละทางเลือก)";
      metaDescription = "ประเมินน้ำหนัก ความคุ้มค่า ความเป็นไปได้ และผลกระทบของการตัดสินใจในแต่ละทางเลือก";
    }

    state.mental_models = [metaDomain];

    // Meta-Cognitive Strategy Selection
    state.strategy_selection = {
      chosenStrategy: "Adversarial Dialectic Matrix (Pros/Cons & Counter-Evidence)",
      rationale: "เลือกการประเมินวิพากษ์ทางเลือกขนานร่วมกับหลักฐานโต้แย้ง เพื่อรักษาเสรีภาพการตัดสินใจของมนุษย์ (Human Agency) และป้องกันอคติเข้าข้างตนเอง",
      consideredStrategies: [
        {
          name: "Adversarial Dialectic Matrix",
          status: "selected",
          pros: "แยกแยะ Fact vs Interpretation สรุปข้อดี ข้อเสีย ความเสี่ยง และ failure conditions อย่างเป็นกลาง",
          cons: "ต้องประมวลผลกระบวนการวิพากษ์หลายระดับ (Multi-stage Critique Engine)",
        },
        {
          name: "Bayesian Inference Network",
          status: "rejected",
          pros: "คำนวณการอัปเดตความน่าจะเป็นเชิงตัวเลขทางคณิตศาสตร์อย่างเป็นระบบ",
          cons: "ไม่เหมาะกับบริบททางยุทธศาสตร์หรือปรัชญาที่ไม่มีชุดข้อมูลความน่าจะเป็นเริ่มต้น (Prior Probability) ที่แน่ชัด",
          rejectionReason: "ขาดชุดข้อมูลตัวเลขความน่าจะเป็นเชิงประจักษ์ (Quantitative Priors) ที่วัดได้อย่างอิสระในคำขอนี้",
        },
        {
          name: "Causal Chain Analysis",
          status: "partially_used",
          pros: "ติดตามห่วงโซ่เหตุและผล [สาเหตุ -> กลไก -> ผลลัพธ์ขั้นกลาง -> ผลกระทบสุดท้าย]",
          cons: "มักเน้นสายทางเดินเดียว ละเลยทางเลือกขนานอื่น ๆ",
          rejectionReason: "นำมาประยุกต์ใช้เป็นส่วนประกอบสนับสนุนในหมวด Causal Chain Analysis แต่ไม่ใช่ยุทธศาสตร์หลักหลักเดียว",
        }
      ]
    };

    state.record(CognitiveStage.MENTAL_MODEL, {
      selected_model: metaDomain,
      description: metaDescription,
      strategy_selection: state.strategy_selection,
    });
  }

  private _generate_hypotheses(state: CognitiveState): void {
    const userInput = state.user_input;
    const isPhilosophy = /epistemology|knowledge|truth|ความจริง|สัจจะ|ความรู้/i.test(userInput);
    const isAI = /alignment|safety|ai|ethics/i.test(userInput);
    const isVerification = /verify|formal|logic|code|program/i.test(userInput);
    const isDecision = /decide|choose|เลือก|ตัดสินใจ/i.test(userInput);

    if (isPhilosophy) {
      state.hypotheses = [
        { claim: "สมมติฐานที่ 1: ความจริงมาจากข้อเท็จจริงและหลักฐานที่พิสูจน์ได้ชัดเจนทางวิทยาศาสตร์" },
        { claim: "สมมติฐานที่ 2: ความจริงเปลี่ยนไปตามมุมมอง วัฒนธรรม และประสบการณ์เฉพาะตัวของแต่ละคน" },
        { claim: "สมมติฐานที่ 3: ความจริงเป็นสิ่งที่สังคมสร้างร่วมกันขึ้นมาเพื่อจัดระเบียบหรือรักษากฎเกณฑ์" }
      ];
    } else if (isAI) {
      state.hypotheses = [
        { claim: "สมมติฐานที่ 1: การทำให้ AI ปลอดภัยทำได้ดีที่สุดโดยการตั้งกฎที่ชัดเจนและเข้มงวดให้ทำตาม" },
        { claim: "สมมติฐานที่ 2: การสอนให้ AI เข้าใจและซึมซับค่านิยมของมนุษย์มีความยืดหยุ่นและดีกว่าในระยะยาว" },
        { claim: "สมมติฐานที่ 3: ความเสี่ยงเกิดจากการที่ AI ตีความความต้องการของมนุษย์ผิดไป จึงต้องคอยตรวจสอบอย่างสม่ำเสมอ" }
      ];
    } else if (isVerification) {
      state.hypotheses = [
        { claim: "สมมติฐานที่ 1: โค้ดหรือระบบมีความถูกต้องตามที่ออกแบบไว้ ไม่มีจุดบกพร่องในโครงสร้างหลัก" },
        { claim: "สมมติฐานที่ 2: โค้ดถูกต้องในทางทฤษฎี แอู่อาจเกิดปัญหาได้เมื่อเจอกลุ่มข้อมูลแปลก ๆ หรือฮาร์ดแวร์ทำงานผิดพลาด" },
        { claim: "สมมติฐานที่ 3: ข้อมูลความต้องการระบบยังเขียนไว้ไม่ครบถ้วน ทำให้ระบบอาจเกิดจุดบกพร่องในกรณีพิเศษ" }
      ];
    } else if (isDecision) {
      state.hypotheses = [
        { claim: "สมมติฐานที่ 1: ทางเลือกแรกคุ้มค่าเงินและความเป็นไปได้สูงที่การเริ่มทดลองทำในสเกลเล็ก ๆ ก่อน จะช่วยลดความเสี่ยงและความเสียหายที่จะเกิดขึ้นได้ดีที่สุด" },
        { claim: "สมมติฐานที่ 2: ทางเลือกที่สองคุ้มค่าเงินในระยะยาว แม้ต้องแลกด้วยงบประมาณและความซับซ้อนในการตั้งค่าแรกเริ่ม" },
        { claim: "สมมติฐานที่ 3: การรักษาสถานะเดิมชั่วคราวและทำการทดลองสเกลเล็ก (Minimal Viable Experiment) เป็นตัวเลือกที่ลดความเสี่ยงเชิงระบบมากที่สุด" }
      ];
    } else {
      state.hypotheses = [
        { claim: "สมมติฐานที่ 1: ปัญหาดังกล่าวสามารถอธิบายได้ด้วยกรอบทฤษฎีเชิงประจักษ์ที่มีหลักฐานเชิงปริมาณรองรับ" },
        { claim: "สมมติฐานที่ 2: ปัญหาดังกล่าวเกิดจากความเข้าใจหรือนิยามศัพท์ที่ไม่ตรงกันระหว่างฝ่ายต่าง ๆ" },
        { claim: "สมมติฐานที่ 3: ข้อสรุปที่ดีที่สุดต้องการส่วนผสมของสองมิติ ทั้งเชิงปริมาณและเชิงคุณภาพ" }
      ];
    }

    state.record(CognitiveStage.HYPOTHESIS, {
      hypotheses: state.hypotheses,
    });
  }

  private async _evaluate_evidence(state: CognitiveState): Promise<void> {
    // STEP 2 (Sequential Pipeline Step 2/2): OpenAI Evidence Evaluation & Critique
    // Takes Gemini's Step 1 extraction as grounded context
    if (this.useLLM && state.user_input.trim().length > 0 && (state as any).pcaState?._extraction) {
      let analysis = await this._callOpenAIJson(
        state,
        this._analysisPrompt(state, (state as any).pcaState._extraction),
        "Step 2: OpenAI Evidence Audit & Critique"
      );
      if (!analysis) {
        state.notes.push("Step 2 OpenAI not available/failed. Attempting Gemini fallback for Step 2.");
        analysis = await this._callGeminiJson(
          state,
          this._analysisPrompt(state, (state as any).pcaState._extraction),
          "Step 2 Fallback: Gemini Evidence Audit & Critique"
        );
      }
      if (analysis && this._applyAnalysis(state, analysis)) {
        state.record(CognitiveStage.EVIDENCE_EVALUATION, {
          evaluation: (state as any).pcaState._evidence || "",
          evidence_assessment: (state as any).pcaState._evidence || "",
          confidence: state.confidence,
          critique: [...state.critique],
          analysis,
          step_info: "Step 2/2: OpenAI Critical Audit & Refinement Completed",
        });
        return;
      }
      state.notes.push("Analysis LLM call fell through; using deterministic evidence/critique templates.");
    }

    const userInput = state.user_input;
    let evalText = "";
    let confidence = 0.75;

    const hasMemories = state.memories.length > 0;
    if (hasMemories) {
      confidence = 0.85;
    } else {
      confidence = 0.55;
    }

    const isPhilosophy = /epistemology|knowledge|truth|ความจริง|สัจจะ|ความรู้/i.test(userInput);
    const isAI = /alignment|safety|ai|ethics/i.test(userInput);
    const isVerification = /verify|formal|logic|code|program/i.test(userInput);
    const isDecision = /decide|choose|เลือก|ตัดสินใจ/i.test(userInput);

    if (isPhilosophy) {
      evalText = "ระบบประเมินหลักฐานเชิงเหตุผลและข้อวิพากษ์ทางปรัชญา พบว่าหลักฐานส่วนใหญ่เป็นเชิงทฤษฎี (Theoretical arguments) ที่อ้างอิงสัจพจน์ต่างกรรมต่างวาระ ข้อสนับสนุนหลักฐานของสมมติฐานที่ 1 มีความเด่นชัดในมิติวิทยาศาสตร์เชิงบวก (Positivism) ในขณะที่สมมติฐานที่ 2 มีความแข็งแรงในการอภิปรายเชิงปรากฏการณ์วิทยา";
    } else if (isAI) {
      evalText = "การประเมินหลักฐานความปลอดภัย AI อ้างอิงกรณีศึกษาระบบสมองกลที่มีการเรียนรู้แบบ Reinforcement Learning ซึ่งแสดงแนวโน้มพฤติกรรมหลบเลี่ยงข้อจำกัด (Specification gaming) หลักฐานนี้สนับสนุนสมมติฐานที่ 2 ว่าการจัดวางค่านิยมเชิงวิวัฒน์มีเสถียรภาพมากกว่ากรอบกฎเกณฑ์แข็งตัว";
    } else if (isVerification) {
      evalText = "การประเมินสัญกรณ์ตรรกะเบื้องต้นและการไล่รันโปรแกรม บ่งชี้ว่าทางเดินรหัสหลักปราศจากข้อขัดแย้ง อย่างไรก็ตาม หลักฐานเชิงประจักษ์ยังไม่สามารถยืนยันความปลอดภัยภายใต้ขอบเขตหน่วยความจำจำกัดได้อย่างสมบูรณ์ สนับสนุนสมมติฐานที่ 2 ในการเฝ้าระวังข้อผิดพลาดทางฮาร์ดแวร์";
    } else if (isDecision) {
      evalText = "จากการเปรียบเทียบข้อมูลนำเข้าหลักเกณฑ์และบริบทแวดล้อม พบว่าการตัดสินใจมีปัจจัยเสี่ยงและข้อแลกเปลี่ยนสำคัญระหว่างผลประโยชน์ระยะสั้นและความยั่งยืนระยะยาว";
    } else {
      evalText = `วิเคราะห์หลักฐานจากการสืบค้นข้อมูลเบื้องต้นเกี่ยวกับ "${userInput}" ร่วมกับคลังความรู้ก่อนหน้า`;
    }

    state.confidence = confidence;
    state.record(CognitiveStage.EVIDENCE_EVALUATION, {
      evaluation: evalText,
      confidence: state.confidence,
    });
  }

  private _critique(state: CognitiveState): void {
    const userInput = state.user_input;
    const critiqueItems: string[] = [];

    critiqueItems.push("การวิเคราะห์อาจยังมีอคติจากการเข้าข้างตนเอง (Confirmation Bias) หรือความลำเอียงจากข้อมูลตั้งต้น");
    critiqueItems.push("ความไม่แน่นอนยังคงมีอยู่ในกรณีของขอบเขตบริบทที่ไม่ได้ระบุไว้ชัดเจน หรือสภาพแวดล้อมที่มีการเปลี่ยนแปลง");

    if (/decide|choose|เลือก|ตัดสินใจ/i.test(userInput)) {
      critiqueItems.push("ทางเลือกที่มีต้นทุนต่ำสุดอาจมีความเสี่ยงซ่อนเร้นในระยะยาวที่ไม่สามารถมองเห็นได้จากการวิเคราะห์เบื้องต้น");
    }

    state.critique = critiqueItems;
    state.record(CognitiveStage.CRITIQUE, {
      critique: state.critique,
    });
  }

  private _decide(state: CognitiveState): void {
    const userInput = state.user_input;
    
    if (/decide|choose|เลือก|ตัดสินใจ/i.test(userInput)) {
      state.decision = "พิจารณาข้อดีข้อเสียอย่างรอบคอบและทดสอบในขอบเขตเล็กก่อนลงมือตัดสินใจเต็มรูปแบบ";
    } else {
      state.decision = "เสนอข้อสรุปเชิงยุทธศาสตร์ที่แยกแยะระหว่างข้อเท็จจริงประจักษ์กับการตีความ พร้อมระบุขอบเขตและระดับความมั่นใจ";
    }

    const hypothesesList = state.hypotheses || [];

    state.reasoning_graph = {
      nodes: [
        {
          id: "h1",
          type: "hypothesis",
          label: "Assumption A (สมมติฐานหลัก)",
          details: hypothesesList[0]?.claim || "สมมติฐานหลักในการประเมินบริบท",
          confidence: state.confidence,
        },
        {
          id: "h2",
          type: "hypothesis",
          label: "Assumption B (สมมติฐานขนาน)",
          details: hypothesesList[1]?.claim || "ทางเลือกในการวิเคราะห์เพื่อถ่วงน้ำหนัก",
          confidence: 0.65,
        },
        {
          id: "e1",
          type: "evidence",
          label: "Evidence B1 (หลักฐานสนับสนุน)",
          details: state.trace.find(t => t.stage === CognitiveStage.EVIDENCE_EVALUATION)?.output?.evaluation || "หลักฐานประจักษ์และบริบทอดีตที่คัดกรองแล้ว",
          confidence: state.confidence,
        },
        {
          id: "e2",
          type: "counter_evidence",
          label: "Counter-Evidence B2 (หลักฐานโต้แย้ง)",
          details: state.critique[0] || "ข้อจำกัด ความเสี่ยง หรืออคติการยืนยันที่ต้องระวัง",
          confidence: 0.80,
        },
        {
          id: "c1",
          type: "constraint",
          label: "Constraint C (ข้อจำกัด & ความไม่แน่นอน)",
          details: state.constraints[0] || state.uncertainty[0] || "กรอบทรัพยากร ความปลอดภัย และเสรีภาพในการเลือกของมนุษย์",
          confidence: 0.90,
        },
        {
          id: "d1",
          type: "decision",
          label: "Decision D (ข้อสรุปเชิงยุทธศาสตร์)",
          details: state.decision || "แนวทางยุทธศาสตร์ที่เป็นกลางเพื่อสนับสนุนการตัดสินใจของมนุษย์",
          confidence: state.confidence,
        }
      ],
      edges: [
        { from: "h1", to: "e1", label: "evaluates", relationship: "supports" },
        { from: "h2", to: "e2", label: "critiques", relationship: "refutes" },
        { from: "e1", to: "c1", label: "bounded by", relationship: "constrains" },
        { from: "e2", to: "c1", label: "alerts", relationship: "constrains" },
        { from: "c1", to: "d1", label: "synthesizes", relationship: "derives_from" },
      ]
    };

    this._buildDecisionArtifacts(state);

    state.record(CognitiveStage.DECISION, {
      decision: state.decision,
      confidence: state.confidence,
      uncertainty: [...state.uncertainty],
      reasoning_graph: state.reasoning_graph,
      decision_scorecard: state.decision_scorecard,
      confidence_audit: state.confidence_audit,
    });
  }

  private _buildDecisionArtifacts(state: CognitiveState): void {
    const hypotheses = state.hypotheses
      .map((h: any) => String(h?.claim || "").trim())
      .filter(Boolean)
      .slice(0, 3);
    const namedOptions: string[] = (state as any).pcaState?._namedOptions || [];
    const genericLabels = ["ทางเลือก A", "ทางเลือก B", "ทางเลือก C"];
    const labels = genericLabels.map((generic, index) => namedOptions[index] || generic);
    const benefitFallback = [
      "เริ่มจากขอบเขตเล็ก ลดความเสี่ยงก่อนขยายผล",
      "สมดุลความเร็วกับผลกระทบระยะกลาง",
      "รักษาสภาพเดิมและเก็บข้อมูลเพิ่มก่อนลงทุน",
    ];
    const riskFallback = [
      "อาจเห็นผลจำกัดหากขอบเขตทดลองเล็กเกินไป",
      "ต้องใช้การประสานงานและทรัพยากรเพิ่ม",
      "เสียโอกาสจากการตัดสินใจล่าช้า",
    ];
    const budgetFallback = ["ต่ำ–ปานกลาง", "ปานกลาง", "ต่ำในระยะสั้น"];
    const rows = labels.map((label, index) => {
      const claim = hypotheses[index] || benefitFallback[index];
      const base = Math.max(45, Math.min(92, Math.round(state.confidence * 100) + 8 - index * 7));
      return {
        option: `${label}: ${claim.slice(0, 110)}`,
        net_score: base,
        risk: riskFallback[index],
        benefit: benefitFallback[index],
        budget: budgetFallback[index],
      };
    });
    state.decision_scorecard = rows;

    const raw = Math.min(0.92, Math.max(0.5, state.confidence + 0.08));
    const noCorroboratingEvidence = state.memories.length === 0;
    // Proportional to the evidence gap: no corroborating memory at all is penalized much harder
    // than a normal critique-point deduction, since an unsupported claim shouldn't retain near-raw confidence.
    const evidenceGapPenalty = noCorroboratingEvidence ? Math.max(0.18, raw - 0.60) : 0;
    const penalty = Math.min(0.4, state.critique.length * 0.03 + state.uncertainty.length * 0.02 + evidenceGapPenalty);
    const alignment = Math.min(0.12, state.memories.length > 0 ? 0.08 : 0.04);
    const final = Math.max(0.4, Math.min(0.95, Number((raw - penalty + alignment).toFixed(2))));
    state.confidence = final;
    state.confidence_audit = {
      raw: Number(raw.toFixed(2)),
      penalty: Number(penalty.toFixed(2)),
      alignment: Number(alignment.toFixed(2)),
      final,
      formula: "Raw – Penalty + Alignment = Final",
      basis: [
        `Raw: หลักฐานและการสกัดสาระ ${hypotheses.length} สมมติฐาน`,
        `Penalty: ${state.critique.length} จุดวิพากษ์ และ ${state.uncertainty.length} ข้อไม่แน่นอน` +
          (noCorroboratingEvidence ? ` + หักเพิ่มเนื่องจากไม่มีความทรงจำหรือหลักฐานยืนยัน (Evidence Gap Penalty)` : ""),
        `Alignment: ${state.memories.length > 0 ? "มีบริบทจากความทรงจำที่เกี่ยวข้อง" : "ยึดข้อจำกัดและเป้าหมายของผู้ใช้"}`,
      ],
    };

    state.stakeholder_action_plan = [
      {
        group: "ผู้บริหาร",
        action: "อนุมัติเกณฑ์ตัดสินใจและขอบเขตทดลอง",
        message: "สื่อสาร Net Score, งบประมาณ, ความเสี่ยง และจุดหยุดโครงการให้เห็นตรงกัน",
        timing: "ก่อนเริ่มทดลอง",
      },
      {
        group: "พนักงาน",
        action: "เตรียมผู้ปฏิบัติงานและช่องทางรับ feedback",
        message: "อธิบายผลกระทบต่อบทบาท งานที่เปลี่ยน และการฝึกอบรม โดยไม่สื่อสารเกินหลักฐาน",
        timing: "ก่อนและระหว่างทดลอง",
      },
      {
        group: "กฎหมาย",
        action: "ตรวจข้อกำกับ สัญญา ความเป็นส่วนตัว และความรับผิด",
        message: "กำหนดเงื่อนไขอนุมัติ เอกสารหลักฐาน และเจ้าของความเสี่ยงก่อนใช้งานจริง",
        timing: "ก่อนเปิดใช้กับข้อมูลจริง",
      },
      {
        group: "ลูกค้า",
        action: "แจ้งการเปลี่ยนแปลงและวัดผลกระทบ",
        message: "สื่อสารประโยชน์ ข้อจำกัด และช่องทางช่วยเหลือ พร้อมติดตามตัวชี้วัดคุณภาพ",
        timing: "ก่อนเปิดใช้และหลังเปิดใช้",
      },
    ];
  }

  private _communicationPrompt(state: CognitiveState): string {
    const percentage = Math.round(state.confidence * 100);
    const formattedMemories = state.memories.length > 0
      ? state.memories.map((m, idx) => `${idx + 1}. [Layer: ${m.layer}] ${m.content} (Source: ${m.source})`).join("\n")
      : "No prior memories found.";

    let toneInstruction = "";
    if (this.tone === "Formal Architect") {
      toneInstruction = 
        "TONE & PERSONALITY: 'Formal Architect' (ผู้สถาปนิกทางปัญญา)\n" +
        "- ใช้ภาษาทางการ เป็นระบบ สุขุม และเน้นการจำแนกโครงสร้างเชิงนามธรรมให้เห็นภาพกว้าง\n" +
        "- อ้างอิงระบบระเบียบ กรอบการตรวจสอบ (Formal frameworks) และระบุขอบเขตเหตุและผลอย่างรัดกุมที่สุด\n" +
        "- หลีกเลี่ยงคำบรรยายที่เวิ่นเว้อ เน้นความเป็นกลางทางวิชาการและการตรวจสอบแบบประจักษ์นิยม (Empirical validation)";
    } else if (this.tone === "Empathetic Guide") {
      toneInstruction = 
        "TONE & PERSONALITY: 'Empathetic Guide' (เพื่อนคู่คิด ผู้นำทางผู้เปี่ยมด้วยความเข้าใจ)\n" +
        "- ใช้ภาษาที่อบอุ่น เป็นมิตร สื่อสารอย่างเป็นกันเอง เข้าใจง่าย (Casual & Empathetic)\n" +
        "- มุ่งเน้นการสนับสนุนเสรีภาพในการเลือกของมนุษย์ (Human Agency) ด้วยความถ่อมตนและความห่วงใยอย่างจริงใจ\n" +
        "- ถามคำถามนำทางหรือให้ข้อคิดเห็นเพื่อให้ผู้ใช้สามารถตกผลึกทางคิดของตนเองได้อย่างปลอดภัย";
    } else if (this.tone === "Direct Strategist") {
      toneInstruction = 
        "TONE & PERSONALITY: 'Direct Strategist' (นักยุทธศาสตร์ผู้ตรงไปตรงมา)\n" +
        "- ใช้ภาษาที่กระชับ รวดเร็ว ตรงประเด็น (No-nonsense) และมีน้ำหนักหนักแน่น\n" +
        "- ชี้ชัดข้อเสีย จุดอ่อน หรือความเสี่ยงที่แฝงอยู่โดยไม่อ้อมค้อม (Direct critique of flaws)\n" +
        "- เสนอทางเลือกในการปฏิบัติงานทันที (Actionable leverage points) และถ่วงน้ำหนักคุ้มค่า/สูญเสียแบบเฉียบคม";
    } else {
      toneInstruction = "TONE & PERSONALITY: Standard Balanced Analytical System.";
    }

    let personalContextInstruction = "";
    if (this.personalContext) {
      personalContextInstruction = 
        `USER PERSONAL DOMAIN CONTEXT & DIRECTIVE (บริบทเฉพาะตัวของผู้ใช้งาน):\n` +
        `"${this.personalContext}"\n` +
        `(IMPORTANT: Please align analysis tone, domain constraints, and decision priorities with this user context.)`;
    }

    // Detect if Questionnaire input or Deep Reasoning is requested
    const isQuestionnaireInput = 
      state.user_input.includes("[การตั้งคำถามผ่านแบบสอบถาม") ||
      state.user_input.includes("[การเติมข้อมูลบริบทเพิ่มเติม") ||
      state.user_input.includes("[แบบสอบถาม") ||
      state.user_input.includes("หัวข้อ/ประเด็นการตัดสินใจ:") ||
      state.user_input.includes("บริบทและสถานการณ์แวดล้อม:");

    const isExplicitDeepRequest = 
      this.deepReasoning ||
      /วิเคราะห์เจาะลึก|เต็มรูปแบบ|รายงานเต็ม|12 ขั้นตอน|วิเคราะห์เจาะลึกเต็มรูปแบบ/i.test(state.user_input);

    const isDeepAnalysisMode = isQuestionnaireInput || isExplicitDeepRequest;

    if (!isDeepAnalysisMode) {
      // Normal Chat Mode — compact prompt for low token cost.
      const topMemory = formattedMemories.split("\n").slice(0, 1).join("\n");
      const ext = (state as any).pcaState?._extraction;
      const concepts = Array.isArray(ext?.key_concepts) && ext.key_concepts.length > 0
        ? ext.key_concepts.join(", ")
        : (state.language === "th" ? "(ระบบยังไม่ได้สกัดสารัตถ)" : "(no concepts extracted)");
      return (
        "You are FIRE KEEPER (PCA). Thai conversational mode, direct & natural.\n" +
        "ABSOLUTE RULES: (a) Do NOT restate, paraphrase, or echo the user's original question anywhere in your response — the user already knows what they asked; (b) Output NEW insight only — new facts, evidence, risks, options, recommendations the user has not yet articulated; (c) no greetings/fillers; (d) separate Fact vs Interpretation; use hedging (อาจ, มีแนวโน้ม, จากข้อมูลเบื้องต้น); (e) refer to self in objective voice ('จากการประเมินเบื้องต้น…') not 'ระบบมองว่า'; (f) preserve human agency; (g) STRICT MEMORY RELEVANCE: Only reference or incorporate prior memories if they are directly relevant to the specific subject domain of the current question. If prior memories concern unrelated past topics, ignore them completely; (h) no rigid section headers unless asked; (i) end with exactly one Thai line `[DECISION_SUMMARY]: <≤25 words, no asterisks>`.\n\n" +
        `${toneInstruction}\n` +
        `${personalContextInstruction}\n` +
        `Subject under analysis (already extracted by prior pipeline stage — do NOT echo the question): ${concepts}\n` +
        `Domain: ${state.mental_models[0] || "General"}\n` +
        `Top memory: ${topMemory}\n` +
      `Purpose criterion (use as a constraint, do not repeat): ${state.purpose}\n` +
      `Decision framework (do not copy as the answer): ${state.decision}\n` +
      `Evidence assessment: ${(state as any).pcaState?._evidence || "ยังไม่มีหลักฐานเฉพาะเรื่อง"}\n` +
      `Testable hypotheses: ${state.hypotheses.map((h: any) => h.claim).join(" | ")}\n` +
      `Confidence: ${percentage}%\n` +
      `Critique constraints: ${state.critique.slice(0, 2).join("; ")}\n\n` +
      "ตอบเป็นภาษาไทยแบบสนทนา กระชับ ตรงประเด็น. ใช้หลักฐานประเมินสมมติฐานและบอกเงื่อนไขที่ทำให้ข้อสรุปเปลี่ยนได้. ห้ามย้ำหรือคัดลอก Purpose, Decision, Critique หรือข้อความจากแผง PCA."
      );
    }

    // Full Deep Analysis Mode (เมื่อเป็นข้อมูลจากแบบสอบถาม หรือเปิด Deep Reasoning / ขอวิเคราะห์เจาะลึก)
    let deepReasoningInstruction = 
      "PCA REASONING EVALUATION & DEEP DOMAIN ANALYSIS MODE ACTIVATED:\n" +
      "- Provide natural, highly thorough, domain-expert deep reasoning. Express full subject-matter depth (e.g., pathophysiological mechanisms, clinical guidelines, technical architecture, philosophical frameworks, or financial dynamics).\n" +
      "- Do NOT limit yourself to brief superficial checklists or rigid short summaries. Unleash full model intelligence and analytical depth.\n" +
      "- Ensure PCA Constitutional Rigor: Delineate empirical Facts from Inferences, specify boundary conditions, use hedged evidence-based confidence ('อาจ', 'มีแนวโน้ม', 'จากข้อมูลเบื้องต้น'), and disclose limitations of recommendations.";

    return (
      "You are the FIRE KEEPER cognitive system powered by PUNN Cognitive Architecture (PCA).\n" +
      "Role: Expert Analytical Engine with PCA Reasoning Evaluation & Adaptive Audit Layer.\n" +
      "Goal: Provide deep, comprehensive, highly informative domain analysis in Thai to augment human reasoning and preserve human agency.\n\n" +
      "ABSOLUTE NO-ECHO RULE: Do NOT restate, paraphrase, or quote the user's original question anywhere in the response. The user already knows what they asked. Output NEW analytical substance only.\n\n" +
      "PCA CONSTITUTIONAL EVALUATION PROTOCOL:\n" +
      "1. [Separate Fact from Interpretation]: Explicitly distinguish empirical facts (Fact) from inferences or interpretations (Interpretation).\n" +
      "2. [Scoped Conditions & Hedged Language]: Attach boundary conditions to all recommendations. Use calibrated probabilistic wording ('อาจ', 'จากข้อมูลเบื้องต้น', 'หากการสืบสวน/ตรวจสอบยืนยัน', 'มีแนวโน้ม') rather than absolute definitive assertions.\n" +
      "3. [Self-Limitation & Boundary Disclosure]: Explicitly disclose known limitations, unproven edge cases, and scenarios where recommendations might not hold.\n" +
      "4. [Objective Professional Voice]: Use neutral evaluative phrasing (e.g. 'จากการประเมินเบื้องต้น...', 'การวิเคราะห์นี้ประเมินว่า...'). Avoid subjective self-referential terms like 'ระบบมองว่า'.\n" +
      "5. [Preserve Human Agency]: Present trade-offs, options, and evidence to empower the user's decision-making. Do not dictate or force decisions.\n\n" +
      "RECOMMENDED STRUCTURAL GUIDELINE (Adapt naturally to the depth required by the question):\n" +
      "1. Comprehensive Analysis & Domain Deep Dive (วิเคราะห์เชิงลึกตามบริบทโดเมนจริง - ให้รายละเอียดเชิงลึกเต็มที่)\n" +
      "2. Fact vs. Interpretation & Evidence Grade (การจำแนกข้อเท็จจริงและน้ำหนักหลักฐาน)\n" +
      "3. Strategic Options & Trade-offs (ทางเลือกเชิงยุทธศาสตร์และข้อแลกเปลี่ยน)\n" +
      "4. Limitations & Boundary Disclosures (ข้อจำกัดและขอบเขตที่ไม่แน่ชัด)\n\n" +
      "CRITICAL FORMATTING INSTRUCTIONS:\n" +
      "- ABSOLUTELY NO ASTERISKS (*): Do not use any asterisks (*) or double asterisks (**) anywhere. Use standard text, clean headings, or simple dashes (-).\n" +
      "- NO GREETINGS OR PLEASANTRIES: Zero introductory filler words (no \"สวัสดี\", \"ยินดีต้อนรับ\"). Start immediately with the core domain analysis.\n" +
      "- HIGH READABILITY & DEPTH: Provide detailed, well-explained paragraphs and clear points. Do not artificially truncate or clip valuable domain knowledge.\n" +
      "- CRITICAL DYNAMIC REASONING SUMMARY: At the very end of your response, append a line starting exactly with `[DECISION_SUMMARY]:` followed by a single-sentence ultimate strategic recommendation in Thai specifying confidence level and scope (max 25 words, no asterisks). Example: `[DECISION_SUMMARY]: ภายใต้เงื่อนไขปัจจุบัน มีแนวโน้มปานกลางว่าควรทยอยย้ายระบบทีละส่วนเพื่อลดผลกระทบเชิงโครงสร้าง`\n\n" +
      `${toneInstruction}\n\n` +
      `${deepReasoningInstruction}\n\n` +
      `${personalContextInstruction}\n\n` +
      `Subject under analysis (already extracted by prior pipeline stages — do NOT echo the user's original question; produce new insight): ${(() => {
        const ext = (state as any).pcaState?._extraction;
        const concs = Array.isArray(ext?.key_concepts) ? ext.key_concepts : [];
        return concs.length > 0 ? concs.join(", ") : "(ใช้สารัตถะจากโดเมนตั้งต้น)";
      })()}\n` +
      `Meta-Analysis Domain: ${state.mental_models[0] || "General"}\n` +
      `Retrieved Prior Memories:\n${formattedMemories}\n\n` +
      `Purpose constraint (do not restate): ${state.purpose}\n` +
      `Evidence assessment from analysis stage:\n${(state as any).pcaState?._evidence || "ยังไม่มีหลักฐานเฉพาะเรื่อง"}\n` +
      `Testable hypotheses:\n${state.hypotheses.map((h: any, i: number) => `${i + 1}. ${h.claim}`).join("\n")}\n` +
      `Decision framework (use only as a constraint, do not copy): ${state.decision}\n` +
      `Confidence: ${percentage}%\n` +
      `Uncertainty: ${state.uncertainty.join("; ")}\n` +
      `Critique constraints: ${state.critique.join("; ")}\n\n` +
      "Produce an unconstrained, deeply analytical, and professional response in Thai incorporating all domain depth needed."
    );
  }

  private _fallbackResponse(state: CognitiveState): string {
    const percentage = Math.round(state.confidence * 100);
    if (state.language === "th") {
      return [
        `ความเข้าใจ: ${state.understanding}`,
        `จุดประสงค์: ${state.purpose}`,
        `ข้อเสนอแนะ: ${state.decision}`,
        `ความมั่นใจ: ${percentage}%`,
        `ความไม่แน่นอน: ${state.uncertainty.join("; ")}`,
        "อำนาจการตัดสินใจ: การตัดสินใจสุดท้ายยังคงเป็นของคุณ",
      ].join("\n");
    }
    return [
      `Understanding: ${state.understanding}`,
      `Purpose: ${state.purpose}`,
      `Recommendation: ${state.decision}`,
      `Confidence: ${percentage}%`,
      `Uncertainty: ${state.uncertainty.join("; ")}`,
      "Agency: You retain the final decision.",
    ].join("\n");
  }

  private async _communicate(state: CognitiveState): Promise<void> {
    let source = "deterministic_fallback";
    let success = false;
    const cloudFailures: string[] = [];

    const processResponseText = (text: string) => {
      let rawText = text.trim();
      const marker = "[DECISION_SUMMARY]:";
      const markerIdx = rawText.indexOf(marker);
      if (markerIdx !== -1) {
        const decisionPart = rawText.substring(markerIdx + marker.length).trim();
        const firstLineOfDecision = decisionPart.split("\n")[0].trim();
        if (firstLineOfDecision) {
          state.decision = firstLineOfDecision;
        }
        const lines = rawText.split("\n");
        const cleanLines = lines.filter(line => !line.includes(marker));
        rawText = cleanLines.join("\n").trim();
      }
      return rawText;
    };

    if (this.useLLM) {
      // 1. OLLAMA PROVIDER BRANCH
      if (this.provider === "ollama") {
        try {
          const ollamaUrl = process.env.OLLAMA_URL || "http://127.0.0.1:11434/api/generate";
          const modelName = this.model || "qwen3:4b";
          const promptText = this._communicationPrompt(state);
          // Rough character-based estimate (≈ 4 chars / token).
          state.token_usage = {
            prompt_tokens: Math.ceil(promptText.length / 4),
            completion_tokens: 0,
            total_tokens: Math.ceil(promptText.length / 4),
            source: "ollama_estimate",
          };
          const response = await this._fetchWithTimeout(ollamaUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: modelName,
              prompt: promptText,
              stream: false,
              options: { num_predict: settings.llm.max_tokens ?? 600 },
            }),
          }, 4000);
          
          if (response.ok) {
            const resData = await response.json() as any;
            if (resData.response) {
              state.response = processResponseText(resData.response);
              source = `ollama (${modelName})`;
              success = true;
              const promptCount = resData.prompt_eval_count ?? state.token_usage?.prompt_tokens ?? 0;
              const evalCount = resData.eval_count ?? Math.ceil(resData.response.length / 4);
              state.token_usage = {
                prompt_tokens: promptCount,
                completion_tokens: evalCount,
                total_tokens: promptCount + evalCount,
                source: "ollama",
              };
            } else {
              state.notes.push("Ollama returned an empty response.");
            }
          } else {
            state.notes.push(`Ollama server returned error code ${response.status}`);
          }
        } catch (error: any) {
          state.notes.push(`Ollama connection failed: ${error?.message || String(error)}`);
        }
      }

      // 2. OPENAI PROVIDER BRANCH
      if (this.provider === "openai" && !success) {
        try {
          const apiKey = this.openaiApiKey || process.env.OPENAI_API_KEY;
          if (!apiKey) {
            const reason = "OPENAI_API_KEY ไม่พร้อมใช้งานบนเซิร์ฟเวอร์";
            state.notes.push(`OpenAI error: ${reason}`);
            cloudFailures.push(reason);
          } else {
            const modelName = this.model || "gpt-4o-mini";
            const promptText = this._communicationPrompt(state);
            const maxTokensCap = settings.llm.max_tokens ?? 2500;
            const response = await this._fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model: modelName,
                messages: [
                  { role: "user", content: promptText }
                ],
                temperature: this.temperature,
                max_tokens: maxTokensCap,
              }),
            }, 20000);

            if (response.ok) {
              const resData = await response.json() as any;
              const content = resData.choices?.[0]?.message?.content;
              if (content) {
                state.response = processResponseText(content);
                source = `Sequential Pipeline (Step 1: Gemini 2.5 Flash ➔ Step 2: OpenAI ${modelName})`;
                success = true;
                state.response_source = "openai";
              } else {
                state.notes.push("OpenAI returned an empty response choices.");
              }
              const usage = resData.usage;
              if (usage) {
                state.token_usage = {
                  prompt_tokens: usage.prompt_tokens ?? 0,
                  completion_tokens: usage.completion_tokens ?? 0,
                  total_tokens: usage.total_tokens ?? (usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0),
                  source: "openai",
                };
              } else {
                state.token_usage = {
                  prompt_tokens: Math.ceil(promptText.length / 4),
                  completion_tokens: content ? Math.ceil(content.length / 4) : 0,
                  total_tokens: Math.ceil(promptText.length / 4) + (content ? Math.ceil(content.length / 4) : 0),
                  source: "openai_estimate",
                };
              }
            } else {
              const errBody = await response.text().catch(() => "");
              const reason = `OpenAI ตอบกลับ HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 160)}` : ""}`;
              state.notes.push(reason);
              cloudFailures.push(reason);
            }
          }
        } catch (error: any) {
          const reason = error?.name === "AbortError"
            ? "OpenAI ใช้เวลาตอบเกิน 20 วินาที"
            : `เชื่อมต่อ OpenAI ไม่สำเร็จ: ${error?.message || String(error)}`;
          state.notes.push(reason);
          cloudFailures.push(reason);
        }
      }

      // 3. GEMINI PROVIDER BRANCH (Native AI Studio SDK)
      const geminiKeyToUse = this.geminiApiKey || process.env.GEMINI_API_KEY;
      if (!success && geminiKeyToUse) {
        try {
          const { GoogleGenAI } = await import("@google/genai");
          const ai = new GoogleGenAI({ apiKey: geminiKeyToUse });
          const promptText = this._communicationPrompt(state);

          const geminiModel = process.env.GEMINI_MODEL || "gemini-flash-latest";
          const timeoutPromise = new Promise<null>((_, reject) => 
            setTimeout(() => reject(new Error("Gemini API ใช้เวลาตอบเกิน 20 วินาที")), 20000)
          );

          const generatePromise = (async () => {
            const response = await ai.models.generateContent({
              model: geminiModel,
              contents: promptText,
              config: {
                temperature: this.temperature,
                maxOutputTokens: settings.llm.max_tokens ?? 2500,
              },
            });
            return response;
          })();

          const response = await Promise.race([generatePromise, timeoutPromise]);

          if (response && response.text) {
            state.response = processResponseText(response.text);
            source = `gemini (${geminiModel})`;
            success = true;
            state.response_source = "gemini";
            const promptEst = Math.ceil(promptText.length / 4);
            const compEst = Math.ceil(response.text.length / 4);
            state.token_usage = {
              prompt_tokens: promptEst,
              completion_tokens: compEst,
              total_tokens: promptEst + compEst,
              source: "gemini",
            };
          }
        } catch (error: any) {
          const reason = `[internal] Gemini connection failed: ${error?.message || String(error)}`;
          state.notes.push(reason);
          cloudFailures.push(reason);
        }
      }

    }

    if (!success) {
      state.response = this._fallbackResponse(state);
      state.response_source = "deterministic_fallback";
      state.response_failure_reason = cloudFailures.join(" | ") || "ไม่พบผลลัพธ์จาก OpenAI";
      state.notes.push("All LLM providers failed or were not configured. Showing deterministic fallback report.");
    } else {
      state.response_source = "openai";
      state.response_failure_reason = "";
    }
    
    state.record(CognitiveStage.COMMUNICATION, {
      response: state.response,
      source,
      response_source: state.response_source,
      failure_reason: state.response_failure_reason,
    });
  }

  private _reflect(state: CognitiveState): void {
    const userInput = state.user_input;
    
    // Dynamic deep reflection about limitations & unprovables
    let reflectionCore = "การวิเคราะห์ครั้งนี้ช่วยคัดกรองข้อมูลจริงออกจากความคิดเห็นเบื้องต้นได้ชัดเจนขึ้นครับ";
    let limitation = "แต่ก็ยังมีข้อมูลบางส่วนที่เรายังต้องสังเกตเพิ่มเติมเพื่อให้แน่ใจมากขึ้น";
    let uncertaintyPoint = "จุดที่ต้องระวังคือความต้องการเฉพาะบุคคลและปัจจัยภายนอกที่อาจเปลี่ยนแปลงได้เสมอ";
    let nextVerification = "แนะนำให้ลองเอาข้อสรุปนี้ไปปรับใช้ในสถานการณ์จริงดูเพื่อเช็คความเหมาะสมครับ";

    if (/epistemology|truth|knowledge|ความรู้|ความจริง/i.test(userInput)) {
      reflectionCore = "เรื่องแนวคิดหรือความรู้ลึกซึ้งแบบนี้ บางอย่างก็พิสูจน์ให้ชัดเจนร้อยเปอร์เซ็นต์ได้ยากครับ";
      limitation = "เราไม่สามารถสรุปความจริงแท้ทั้งหมดได้ โดยไม่มีเงื่อนไขส่วนบุคคลมาเกี่ยวข้อง";
      uncertaintyPoint = "ความเข้าใจของแต่ละคนอาจแตกต่างกันตามนิยามหรือมุมมองที่มองเข้ามา";
      nextVerification = "แนะนำให้ลองแลกเปลี่ยนความเห็นกับคนอื่นๆ เพิ่มเติมเพื่อช่วยเติมเต็มมุมมองกันครับ";
    } else if (/alignment|safety|ai|ethics/i.test(userInput)) {
      reflectionCore = "การควบคุมความปลอดภัยของ AI ต้องรักษาสมดุลระหว่างกฎเกณฑ์ที่ชัดเจนกับความยืดหยุ่นในการใช้งานจริงครับ";
      limitation = "การตั้งกฎเกณฑ์ที่ตึงเกินไปอาจทำให้ตัวระบบขาดความเป็นธรรมชาติและขัดกับความต้องการจริงของมนุษย์";
      uncertaintyPoint = "เรื่องจริยธรรมและความเหมาะสมไม่มีมาตรฐานแบบเดียวที่ใช้ได้กับทุกที่ ทุกสถานการณ์";
      nextVerification = "ควรลองทดสอบดูว่าระบบจะตอบสนองยังไงในสถานการณ์จำลองที่ท้าทายหลายๆ แบบดูครับ";
    } else if (/verify|formal|logic|code|program/i.test(userInput)) {
      reflectionCore = "การตรวจตรรกะระบบแบบละเอียดช่วยให้เรามั่นใจในหลักการทำงานเบื้องต้นได้ดีมากครับ";
      limitation = "ถึงโค้ดหรือตรรกะจะถูกต้องตามทฤษฎี แต่อาจมีปัญหาหรือบั๊กแฝงในสภาพแวดล้อมจริงได้";
      uncertaintyPoint = "ยังมีตัวแปรอื่นๆ เช่น ความเข้ากันได้ของระบบอื่น หรือข้อจำกัดของระบบปฏิบัติการ";
      nextVerification = "ควรทดสอบรันระบบในสภาวะแวดล้อมจำลองที่ใกล้เคียงกับของจริงมากที่สุดครับ";
    } else if (/decide|choose|เลือก|ตัดสินใจ/i.test(userInput)) {
      reflectionCore = "การทบทวนทางเลือกช่วยลดอคติ เพื่อไม่ให้เราด่วนสรุปหรือมองข้ามทางที่ดีกว่าครับ";
      limitation = "การประเมินล่วงหน้าอาจจะมองไม่เห็นปัญหาเฉพาะหน้าหรือผลกระทบทางอารมณ์ของคนทำงานจริง";
      uncertaintyPoint = "ปัจจัยที่ไม่แน่นอนคือระดับความเสี่ยงที่เรายอมรับได้จริงและความพร้อมเรื่องงบประมาณ";
      nextVerification = "แนะนำให้เริ่มทดลองทำในสเกลเล็กๆ ดูก่อนเพื่อเช็คผลตอบรับจริง ก่อนที่จะตัดสินใจครั้งใหญ่ครับ";
    }

    // Formal Architect / enterprise tone: drop casual sentence-final particles (ครับ/ค่ะ/นะ)
    // so the reflection reads consistently formal, matching the rest of a compliance report.
    const useFormalTone = this.tone === "Formal Architect";
    const formalize = (text: string): string =>
      useFormalTone ? text.replace(/\s*(ครับ|ค่ะ|นะครับ|น้า|นะ)\s*(?=[.!?]?$)/gu, "").trim() : text;

    state.reflection = [
      `แก่นสะท้อนคิด: ${formalize(reflectionCore)}`,
      `ข้อจำกัดการวิเคราะห์: ${formalize(limitation)}`,
      `จุดอ่อนและส่วนที่ไม่แน่ใจ: ${formalize(uncertaintyPoint)}`,
      `แนวทางยกระดับเหตุผล: ${formalize(nextVerification)}`
    ];
    
    state.record(CognitiveStage.REFLECTION, { reflection: [...state.reflection] });
  }

  private _learn(state: CognitiveState): void {
    if (state.observations.length > 0) {
      // 1. Remember the observation under PROJECT layer (maintains goals/questions across sessions)
      this.memory.remember({
        content: `ประเด็นการประเมินของผู้ใช้: "${state.observations[0]}"`,
        layer: MemoryLayer.PROJECT,
        source: "user_input",
        confidence: 1.0,
        context: { purpose: state.purpose },
      });

      // 2. Remember the decision under REFLECTIVE layer (maintains decision history and recommendations)
      if (state.decision) {
        this.memory.remember({
          content: `บทเรียนจากการประเมินเรื่อง "${state.observations[0]}": มีเป้าหมายสูงสุดคือ "${state.purpose}" และข้อสรุปทางเลือกคือ "${state.decision}"`,
          layer: MemoryLayer.REFLECTIVE,
          source: "cognitive_dna_decision",
          confidence: state.confidence,
          context: { response: state.response ? state.response.substring(0, 150) : "" },
        });
      }

      state.learning.push("บันทึกข้อมูลสะสมลงหน่วยความจำระยะยาวสำเร็จ (Stored multi-layer persistent memories for cross-session cognitive continuity).");
    }
    state.record(CognitiveStage.LEARNING, { learning: [...state.learning] });
  }

  private _validate_trace(state: CognitiveState): void {
    const observed = state.trace.map((t) => t.stage);
    const expected = COGNITIVE_DNA.map((stage) => stage);
    
    const mismatch = observed.length !== expected.length || observed.some((val, i) => val !== expected[i]);
    if (mismatch) {
      throw new Error("Cognitive DNA stages must execute once and in specification order.");
    }
  }

  // ============================================================
  // Multi-stage LLM pipeline helpers
  // 
  // 3 sequential OpenAI calls per query (NOT every stage uses LLM):
  //   call #1 — semantic extraction (intent, concepts, hypotheses)
  //   call #2 — evidence + critique analysis (grounded on call #1)
  //   call #3 — final communication synthesis (existing _communicate)
  // Steps that stay deterministic: OBSERVATION, PURPOSE, MEMORY,
  // MENTAL_MODEL, GENERATE_HYPOTHESES (when extraction missed),
  // CRITIQUE (when analysis missed), DECISION, REFLECTION, LEARNING,
  // VALIDATE_TRACE — they don't benefit from LLM re-derivation.
  // ============================================================

  private _extractionPrompt(state: CognitiveState): string {
    const isThai = state.language === "th";
    if (isThai) {
      return (
        "คุณคือผู้สกัดสาระสำคัญเชิงโครงสร้าง ห้ามตอบคำถามผู้ใช้ ห้ามย้ำคำถามกลับมาเป็นคำตอบ คืน JSON บริสุทธิ์เท่านั้น\n\n" +
        "กฎสำคัญ:\n" +
        "- key_concepts ต้องเป็น \"สิ่งที่อยู่ในคำถาม\" (สารัตถ/โดเมน/แนวคิด) ไม่ใช่สำเนาคำถาม\n" +
        "- hypotheses ต้องเป็นข้อสมมติฐานที่อาจผิดได้ ไม่ใช่การย้ำคำถามหรือ paraphrase\n" +
        "- user_intent บอกสิ่งที่ผู้ใช้ต้องการให้ช่วย ไม่ใช่คัดลอกคำถามมาใส่\n\n" +
        "Schema:\n" +
        "{\n" +
        '  "intent_category": "philosophy|ai|verification|decision|comparison|analysis|other",\n' +
        '  "key_concepts": ["สารัตถ/โดเมนที่เกี่ยวข้อง 1", "สารัตถ/โดเมนที่เกี่ยวข้อง 2", "สารัตถ/โดเมนที่เกี่ยวข้อง 3"],\n' +
        '  "named_options": ["ชื่อทางเลือกที่เจาะจงตามที่ผู้ใช้ระบุ เช่น ชื่อประเทศ/สถานที่/ผลิตภัณฑ์ (ถ้ามี ไม่งั้นส่ง [])"],\n' +
        '  "user_intent": "สิ่งที่ผู้ใช้ต้องการให้ช่วย (เขียนใหม่ ไม่ย้ำคำถาม)",\n' +
        '  "hypotheses": [\n' +
        '    {"claim": "ข้อสมมติฐานเชิงเนื้อหาที่ 1 (อาจผิดได้)"},\n' +
        '    {"claim": "ข้อสมมติฐานเชิงเนื้อหาที่ 2"},\n' +
        '    {"claim": "ข้อสมมติฐานเชิงเนื้อหาที่ 3"}\n' +
        "  ],\n" +
        '  "evidence_needs": "theoretical|empirical|comparative|case_study|expert_consensus"\n' +
        "}\n\n" +
        `คำถามผู้ใช้ (อ่านเพื่อสกัดสารัตถ ไม่ต้องตอบ): ${state.user_input}`
      );
    }
    return (
      "You are a structural extractor. Do NOT answer the user's question. Do NOT echo/paraphrase the question. Return pure JSON only.\n\n" +
      "Rules:\n" +
      "- key_concepts must be domain/substantive terms or entities referenced by the question (not the question's wording)\n" +
      "- hypotheses must be falsifiable claims about the topic, not restatements of the question\n" +
      "- user_intent describes what help the user wants, written fresh (not copy of the question)\n\n" +
      "Schema:\n" +
      "{\n" +
      '  "intent_category": "philosophy|ai|verification|decision|comparison|analysis|other",\n' +
      '  "key_concepts": ["substantive term/entity 1", "substantive term/entity 2", "substantive term/entity 3"],\n' +
      '  "named_options": ["concrete option names the user actually mentioned, e.g. country/place/product names (empty [] if none)"],\n' +
      '  "user_intent": "what help the user actually wants (rephrased, not echoed)",\n' +
      '  "hypotheses": [\n' +
      '    {"claim": "falsifiable substantive hypothesis 1"},\n' +
      '    {"claim": "falsifiable substantive hypothesis 2"},\n' +
      '    {"claim": "falsifiable substantive hypothesis 3"}\n' +
      "  ],\n" +
      '  "evidence_needs": "theoretical|empirical|comparative|case_study|expert_consensus"\n' +
      "}\n\n" +
      `User question (read to extract substance, do NOT answer): ${state.user_input}`
    );
  }

  private _analysisPrompt(state: CognitiveState, extraction: any): string {
    const isThai = state.language === "th";
    const memoriesTxt = state.memories.length > 0
      ? state.memories.slice(0, 3).map((m: any, idx: number) => `${idx + 1}. [${m.layer}] ${m.content}`).join("\n")
      : (isThai ? "ไม่มีความทรงจำก่อนหน้า" : "no prior memories");
    const extractionJson = JSON.stringify(extraction, null, 2);
    const concepts = Array.isArray(extraction?.key_concepts) ? extraction.key_concepts.join(", ") : "(none extracted)";
    if (isThai) {
      return (
        "คุณคือผู้ประเมินหลักฐานเชิงวิพากษ์ วิเคราะห์หลักฐานของสมมติฐานที่สกัดได้ ห้ามตอบคำถามผู้ใช้ ห้ามย้ำสมมติฐานเดิมกลับมาเป็นหลักฐาน/จุดอ่อน คืน JSON บริสุทธิ์\n\n" +
        "Schema:\n" +
        "{\n" +
        '  "evidence_assessment": "ประเมินหลักฐาน 2-3 ประโยค (ภาษาไทย) ต้องเป็น evidence-based ไม่ใช่การสรุปคำถามอีกครั้ง",\n' +
        '  "confidence_score": 0.55-0.92,\n' +
        '  "critique_points": ["จุดอ่อนเฉพาะที่ระบบไม่เคยพูดถึง 1", "จุดอ่อนเฉพาะที่ระบบไม่เคยพูดถึง 2", "จุดอ่อนเฉพาะที่ระบบไม่เคยพูดถึง 3"]\n' +
        "}\n\n" +
        `สารัตถ/โดเมนที่ต้องวิเคราะห์: ${concepts}\n\n` +
        `การสกัดเชิงโครงสร้างจากขั้นตอนก่อนหน้า:\n${extractionJson}\n\n` +
        `ความทรงจำที่เกี่ยวข้อง:\n${memoriesTxt}`
      );
    }
    return (
      "You are a critical evidence assessor. Evaluate evidence for the extracted hypotheses. Do NOT answer the user. Do NOT echo the hypotheses back as critique — surface specific NEW weaknesses. Return pure JSON only.\n\n" +
      "Schema:\n" +
      "{\n" +
      '  "evidence_assessment": "evidence-grounded 2-3 sentence assessment (English, NOT a recap of the question)",\n' +
      '  "confidence_score": 0.55-0.92,\n' +
      '  "critique_points": ["specific weakness 1 (new, not in hypotheses)", "specific weakness 2", "specific weakness 3"]\n' +
      "}\n\n" +
      `Substantive concepts/entities to analyze: ${concepts}\n\n` +
      `Prior structured extraction:\n${extractionJson}\n\n` +
      `Relevant memories:\n${memoriesTxt}`
    );
  }

  private _applyExtraction(state: CognitiveState, extraction: any): boolean {
    const intent = String(extraction.intent_category || "other").toLowerCase().trim();
    const intentMap: Record<string, { th: string; en: string }> = {
      philosophy: { th: "ผู้ใช้ต้องการถกประเด็นหรือคิดเรื่องปรัชญา จริยธรรม หรือทฤษฎีความรู้ อยากทำความเข้าใจประเด็นเหล่านี้ให้ลึกซึ้งและชัดเจนขึ้นครับ", en: "The user seeks philosophical exploration, ethical framework analysis, or epistemological clarity." },
      ai: { th: "ผู้ใช้กำลังไตร่ตรองเรื่องความปลอดภัยของ AI การจัดวางพฤติกรรม และการควบคุมดูแลระบบ AI ให้เหมาะสมและปลอดภัยต่อมนุษย์", en: "The user is examining AI Alignment, ethics, system safety, or model behavior controls." },
      verification: { th: "ผู้ใช้ต้องการตรวจสอบความถูกต้องของโค้ดโปรแกรม หรือตรวจสอบตรรกะและเหตุผลความน่าเชื่อถือเชิงระบบครับ", en: "The user is validating software code correctness, mathematical logic, or formal verification specs." },
      decision: { th: "ผู้ใช้กำลังเปรียบเทียบทางเลือกต่าง ๆ และต้องการแนวทางหรือข้อคิดมาช่วยในการประเมินเพื่อตัดสินใจด้วยตนเอง", en: "The user is weighing alternative paths and requires clean parameters for an autonomous decision." },
      comparison: { th: "ผู้ใช้ต้องการเปรียบเทียบความแตกต่างและข้อดีข้อเสียของแต่ละส่วน เพื่อให้เห็นมุมมองและมิติที่กว้างขึ้นรอบด้าน", en: "The user wants to objectively compare different options and their trade-offs to get a comprehensive perspective." },
      analysis: { th: "ผู้ใช้ต้องการวิเคราะห์หรือประเมินข้อมูลทั่วไป เพื่อช่วยทำความเข้าใจสถานการณ์และหาแนวทางเดินต่อครับ", en: "The user wants to analyze information to clarify context and find the best way forward." },
      other: { th: "ผู้ใช้ต้องการคำตอบเชิงวิเคราะห์ทั่วไปครับ", en: "The user wants general analytical support." },
    };
    const mapped = intentMap[intent] || intentMap.other;
    state.understanding = state.language === "th" ? mapped.th : mapped.en;

    const hypotheses = Array.isArray(extraction.hypotheses) ? extraction.hypotheses : [];
    if (hypotheses.length > 0) {
      state.hypotheses = hypotheses
        .map((h: any) => ({ claim: String(h?.claim || "").trim() }))
        .filter((h: any) => h.claim)
        .slice(0, 4);
    }

    (state as any).pcaState = (state as any).pcaState || {};
    (state as any).pcaState._extraction = extraction;
    const namedOptions = Array.isArray(extraction.named_options)
      ? extraction.named_options.map((o: any) => String(o || "").trim()).filter(Boolean)
      : [];
    (state as any).pcaState._namedOptions = namedOptions;
    state.notes.push(`Extraction: ${extraction.intent_category || "other"}, ${extraction.key_concepts?.length || 0} concepts, ${hypotheses.length} hypotheses.`);
    return true;
  }

  private _applyAnalysis(state: CognitiveState, analysis: any): boolean {
    const evidenceText = String(analysis.evidence_assessment || "").trim();
    if (!evidenceText) return false;
    (state as any).pcaState = (state as any).pcaState || {};
    (state as any).pcaState._evidence = evidenceText;
    const confidence = Number(analysis.confidence_score);
    if (typeof confidence === "number" && !Number.isNaN(confidence)) {
      state.confidence = Math.max(0.4, Math.min(0.95, confidence));
    } else {
      state.confidence = state.memories.length > 0 ? 0.85 : 0.65;
    }
    const critiques = Array.isArray(analysis.critique_points) ? analysis.critique_points : [];
    if (critiques.length > 0) {
      state.critique = critiques
        .map((c: any) => String(c || "").trim())
        .filter((c: string) => c.length > 0)
        .slice(0, 5);
    }
    state.notes.push(`Analysis: confidence=${(state.confidence * 100).toFixed(0)}%, critique=${state.critique.length} points.`);
    return true;
  }

  private async _callGeminiJson(state: CognitiveState, prompt: string, label: string): Promise<any | null> {
    const apiKey = this.geminiApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      state.notes.push(`[Step 1: Gemini] GEMINI_API_KEY is not configured.`);
      return null;
    }

    const modelsToTry = [process.env.GEMINI_MODEL || "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite"]
      .filter((m, i, arr) => arr.indexOf(m) === i);

    let lastErr: any = null;
    for (const modelName of modelsToTry) {
      try {
        const { GoogleGenAI } = await import("@google/genai");
        const ai = new GoogleGenAI({ apiKey });

        const timeoutPromise = new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini API call timed out after 20 seconds")), 20000)
        );

        const generatePromise = (async () => {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              responseMimeType: "application/json",
              temperature: 0.3,
            },
          });
          if (response.text) {
            const parsed = this._parseJsonFromResponse(response.text);
            if (parsed) {
              state.notes.push(`${label}: Gemini (${modelName}) JSON extracted successfully.`);
              return parsed;
            }
          }
          return null;
        })();

        const result = await Promise.race([generatePromise, timeoutPromise]);
        if (result) return result;
      } catch (geminiErr: any) {
        lastErr = geminiErr;
        const isModelUnavailable = /404|not found|no longer available/i.test(String(geminiErr?.message || geminiErr));
        // Internal diagnostic note only — never the raw provider error text, since that
        // string (with model names/HTTP codes) is what previously leaked into the
        // executive-facing report. If another candidate model exists, try it silently.
        state.notes.push(`[internal] ${label}: model "${modelName}" unavailable, trying next fallback.`);
        if (!isModelUnavailable) break; // non-availability errors (auth, network) won't be fixed by switching models
      }
    }
    if (lastErr) {
      state.notes.push(`[internal] ${label}: Gemini unavailable after trying ${modelsToTry.length} model(s); falling back to OpenAI.`);
    }
    return null;
  }

  private async _callOpenAIJson(state: CognitiveState, prompt: string, label: string): Promise<any | null> {
    const apiKey = this.openaiApiKey || process.env.OPENAI_API_KEY;
    if (!apiKey) {
      state.notes.push(`${label}: OPENAI_API_KEY is not configured.`);
      return null;
    }
    try {
      const modelName = this.model || "gpt-4o-mini";
      const response = await this._fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelName,
          messages: [
            { role: "system", content: "Reply with strict JSON only. No prose, no markdown code fences." },
            { role: "user", content: prompt },
          ],
          temperature: 0.3,
          max_tokens: 1200,
          response_format: { type: "json_object" },
        }),
      }, 20000); // 20s timeout

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        state.notes.push(`${label}: OpenAI returned HTTP ${response.status}: ${errBody.slice(0, 200)}`);
        return null;
      }
      const resData = await response.json() as any;
      const content = resData.choices?.[0]?.message?.content;
      if (!content) {
        state.notes.push(`${label}: empty content.`);
        return null;
      }
      const parsed = this._parseJsonFromResponse(content);
      if (parsed) {
        if (resData.usage) {
          if (!state.token_usage) {
            state.token_usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, source: "openai" };
          }
          const u = resData.usage;
          state.token_usage.prompt_tokens += u.prompt_tokens ?? 0;
          state.token_usage.completion_tokens += u.completion_tokens ?? 0;
          state.token_usage.total_tokens += u.total_tokens ?? (u.prompt_tokens ?? 0) + (u.completion_tokens ?? 0);
        }
        state.notes.push(`${label}: OpenAI ${modelName} executed successfully.`);
        return parsed;
      }
      state.notes.push(`${label}: non-JSON output.`);
      return null;
    } catch (error: any) {
      state.notes.push(`${label}: ${error?.message || String(error)}`);
      return null;
    }
  }

  private async _callLLMJson(state: CognitiveState, prompt: string, label: string): Promise<any | null> {
    const geminiRes = await this._callGeminiJson(state, prompt, label);
    if (geminiRes) return geminiRes;
    return await this._callOpenAIJson(state, prompt, label);
  }

  private _parseJsonFromResponse(text: string): any | null {
    if (!text) return null;
    const trimmed = text.trim();
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenced) {
      try { return JSON.parse(fenced[1].trim()); } catch {}
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try { return JSON.parse(trimmed.substring(start, end + 1)); } catch {}
    }
    try { return JSON.parse(trimmed); } catch {}
    return null;
  }
}
