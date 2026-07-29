import { CognitiveStage } from "./cognitive_dna";

export interface TraceEntry {
  stage: string;
  timestamp: string;
  duration_ms?: number;
  output: Record<string, any>;
}

export interface GraphNode {
  id: string;
  type: "problem" | "assumption" | "evidence" | "counter_evidence" | "constraint" | "decision";
  label: string;
  details?: string;
  confidence?: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  label?: string;
  relationship?: "supports" | "refutes" | "constrains" | "derives_from";
}

export interface ReasoningGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface StrategyOption {
  name: string;
  status: "selected" | "rejected" | "partially_used";
  pros: string;
  cons: string;
  rejectionReason?: string;
}

export interface StrategySelectionData {
  chosenStrategy: string;
  rationale: string;
  consideredStrategies: StrategyOption[];
}

export interface DecisionScorecardRow {
  option: string;
  net_score: number;
  risk: string;
  benefit: string;
  budget: string;
}

export interface ConfidenceAuditData {
  raw: number;
  penalty: number;
  alignment: number;
  final: number;
  formula: string;
  basis: string[];
}

export interface StakeholderActionPlanItem {
  group: "ผู้บริหาร" | "พนักงาน" | "กฎหมาย" | "ลูกค้า";
  action: string;
  message: string;
  timing: string;
}

export interface MemoryTraceData {
  memoryId: string;
  createdByStage: string;
  usedInConversations: string[];
  confidenceShift: {
    from: number;
    to: number;
  };
  content: string;
  layer?: string;
}

export class CognitiveState {
  user_input: string;
  language: string = "en";
  purpose: string = "";
  response: string = "";
  response_source: "openai" | "gemini" | "deterministic_fallback" = "deterministic_fallback";
  response_failure_reason: string = "";
  notes: string[] = [];
  observations: string[] = [];
  understanding: string = "";
  constraints: string[] = [];
  memories: any[] = [];
  mental_models: string[] = [];
  hypotheses: Array<Record<string, any>> = [];
  decision: string = "";
  confidence: number = 0.0;
  uncertainty: string[] = [];
  critique: string[] = [];
  reflection: string[] = [];
  learning: string[] = [];
  agency_checks: string[] = [];
  trace: TraceEntry[] = [];

  // Token usage tracking (OpenAI usage / Ollama estimate)
  token_usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    source: string; // "openai" | "ollama_estimate" | "fallback"
  };

  // PCA Cognitive Orchestration Layer Data Structures
  reasoning_graph?: ReasoningGraphData;
  strategy_selection?: StrategySelectionData;
  memory_traces?: MemoryTraceData[];
  decision_scorecard: DecisionScorecardRow[] = [];
  confidence_audit?: ConfidenceAuditData;
  stakeholder_action_plan: StakeholderActionPlanItem[] = [];

  constructor(userInput: string) {
    this.user_input = userInput;
  }

  record(stage: CognitiveStage, output: Record<string, any>): void {
    this.trace.append?.({
      stage: stage,
      timestamp: new Date().toISOString(),
      output,
    }) || this.trace.push({
      stage: stage,
      timestamp: new Date().toISOString(),
      output,
    });
  }
}

