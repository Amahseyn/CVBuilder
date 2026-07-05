import { create } from 'zustand';
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware';
import { generateLatexFromJson, generateHtmlFromJson } from '@/lib/templates';

const customStorage: StateStorage = {
  getItem: async (_name: string): Promise<string | null> => {
    // Relative URLs are invalid on the server — skip during SSR
    if (typeof window === 'undefined') return null;
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data || null;
    } catch (e) {
      console.error('Failed to load global store', e);
      return null;
    }
  },
  setItem: async (_name: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    try {
      await fetch('/api/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: value }),
      });
    } catch (e) {
      console.error('Failed to save global store', e);
    }
  },
  removeItem: async (_name: string): Promise<void> => {},
};

export type TemplateId = 'default';

export interface ModelPricing {
  prompt: string | number | null;
  completion: string | number | null;
}

export interface OpenRouterModel {
  id: string;
  name: string;
  description?: string;
  context_length?: number;
  pricing?: ModelPricing;
  architecture?: { tokenizer?: string; instruct_type?: string };
  top_provider?: { context_length?: number; max_completion_tokens?: number };
}

export interface CustomSectionItem {
  id: string;
  title?: string;
  subtitle?: string;
  dates?: string;
  bullets?: string[];
  text?: string;
}

export interface CustomSection {
  id: string;
  title: string;
  type: 'text' | 'bullets' | 'items';
  items: CustomSectionItem[];
}

export interface ResumeJson {
  name: string;
  contact: Record<string, string>;
  summary: string;
  experience: Array<{
    company: string;
    role: string;
    dates: string;
    bullets: string[];
  }>;
  education: Array<{
    institution: string;
    degree: string;
    dates: string;
  }>;
  skills: string[];
  projects?: Array<{
    title: string;
    role?: string;
    dates?: string;
    bullets?: string[];
  }>;
  certifications?: string[];
  languages?: string[];
  customSections?: CustomSection[];
}

export interface QualityReport {
  layout_score: number;
  spacing_issues: string[];
  ats_issues: string[];
  recommendations: string[];
}

export interface StandaloneAnalysis {
   id?: string;
   timestamp?: number;
   originalText?: string;
   targetJob?: string;
   ats_score: number;
   overall_feedback: string;
   strengths: string[];
   weaknesses: string[];
   missing_keywords: string[];
   formatting_issues: string[];
   action_plan: string[];
   skills_gap?: string[];
   section_completeness?: { section: string; present: boolean; feedback?: string }[];
   readability_score?: number;
   quantified_impact_ratio?: number;
 }

export interface GenerationResult {
  id: string;
  timestamp: number;
  ats_score: number;
  keyword_match: number;
  missing_keywords: string[];
  matched_keywords: string[];
  resume_json: ResumeJson;
  resume_html: string;
  resume_latex: string;
  cover_letter: string;
  quality_report: QualityReport;
}

export interface HeuristicIssue {
  type: 'warning' | 'error';
  message: string;
}

export interface JobApplication {
   id: string;
   company: string;
   title: string;
   description: string;
   salary: string;
   location: string;
   resumeText: string;
   coverLetterText: string;
   contactInfo: string;
   status: 'Draft' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected';
   dateAdded: number;
   notes: string;
}

export interface ResumeStyle {
   padding: number; // in px for web, for LaTeX margin in inches (padding/96)
   fontSize: number; // in pt for both (web: convert to px by * 96/72)
   lineSpacing: number; // unitless (line-height)
   fontFamily: string; // empty string means use template's default
   showPageNumbers: boolean;
   color?: string;
   sectionSpacing?: number;
}

interface AppState {
  // Auth / Config
  apiKey: string;
  setApiKey: (key: string) => void;
  appMode: 'builder' | 'tracker' | 'analyzer' | 'paste';
  setAppMode: (mode: 'builder' | 'tracker' | 'analyzer' | 'paste') => void;

  // Models
  selectedModel: OpenRouterModel | null;
  setSelectedModel: (m: OpenRouterModel | null) => void;
  models: OpenRouterModel[];
  setModels: (models: OpenRouterModel[]) => void;

  // Inputs
  isGeneralAnalysis: boolean;
  setIsGeneralAnalysis: (v: boolean) => void;
  jobDesc: string;
  setJobDesc: (v: string) => void;
  candidateInfo: string;
  setCandidateInfo: (v: string) => void;
  template: TemplateId;
   extraInstructions: string;
   setExtraInstructions: (v: string) => void;

   // Resume Style
   resumeStyle: ResumeStyle;
   setResumeStyle: (style: Partial<ResumeStyle>) => void;

   // Outputs
  result: GenerationResult | null;
  setResult: (r: GenerationResult | null) => void;
  editedLatex: string;
  setEditedLatex: (v: string) => void;
  updateResumeJson: (json: ResumeJson) => void;

  // Quality
  qualityReport: QualityReport | null;
  setQualityReport: (r: QualityReport | null) => void;
  heuristicIssues: HeuristicIssue[];
  setHeuristicIssues: (issues: HeuristicIssue[]) => void;

  // UI
  isLoading: boolean;
  setIsLoading: (v: boolean) => void;
  error: string | null;
  setError: (e: string | null) => void;
  activeTab: string;
  setActiveTab: (t: string) => void;

  // History & Tracking
  history: GenerationResult[];
  pushHistory: (r: GenerationResult) => void;
  restoreHistory: (r: GenerationResult) => void;
  
  jobs: JobApplication[];
  addJob: (job: Omit<JobApplication, 'id' | 'dateAdded'>) => void;
  updateJob: (id: string, job: Partial<JobApplication>) => void;
  deleteJob: (id: string) => void;

  analyzerHistory: StandaloneAnalysis[];
  pushAnalyzerHistory: (r: StandaloneAnalysis) => void;
  restoreAnalyzerHistory: (r: StandaloneAnalysis) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      apiKey: process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || '',
      setApiKey: (apiKey) => set({ apiKey }),
      appMode: 'builder',
      setAppMode: (appMode) => set({ appMode }),

      selectedModel: null,
      setSelectedModel: (selectedModel) => set({ selectedModel }),
      models: [],
      setModels: (models) => set({ models }),

      isGeneralAnalysis: false,
      setIsGeneralAnalysis: (isGeneralAnalysis) => set({ isGeneralAnalysis }),
      jobDesc: '',
      setJobDesc: (jobDesc) => set({ jobDesc }),
      candidateInfo: '',
      setCandidateInfo: (candidateInfo) => set({ candidateInfo }),
      template: 'default' as TemplateId,
       extraInstructions: '',
       setExtraInstructions: (extraInstructions) => set({ extraInstructions }),

        // Resume Style
        resumeStyle: {
          padding: 20,
          fontSize: 12,
          lineSpacing: 1.2,
          fontFamily: '',
          showPageNumbers: false,
          color: '#1e293b',
          sectionSpacing: 24,
        },
        setResumeStyle: (style) => set((state) => ({
          resumeStyle: {
            ...state.resumeStyle,
            ...style
          }
        })),


      result: null,
      setResult: (result) => set({ result }),
      editedLatex: '',
      setEditedLatex: (editedLatex) => set({ editedLatex }),
      updateResumeJson: (newJson) => {
        const state = get();
        if (!state.result) return;
        const updatedLatex = generateLatexFromJson(newJson);
        const updatedHtml = generateHtmlFromJson(newJson);
        set({
          result: {
            ...state.result,
            resume_json: newJson,
            resume_latex: updatedLatex,
            resume_html: updatedHtml,
          },
          editedLatex: updatedLatex,
        });
      },

      qualityReport: null,
      setQualityReport: (qualityReport) => set({ qualityReport }),
      heuristicIssues: [],
      setHeuristicIssues: (heuristicIssues) => set({ heuristicIssues }),

      isLoading: false,
      setIsLoading: (isLoading) => set({ isLoading }),
      error: null,
      setError: (error) => set({ error }),
      activeTab: 'preview',
      setActiveTab: (activeTab) => set({ activeTab }),

      history: [],
      pushHistory: (r) =>
        set((state) => ({
          history: [r, ...state.history].slice(0, 50),
        })),
      restoreHistory: (r) =>
        set({
          result: r,
          editedLatex: r.resume_latex,
          qualityReport: r.quality_report,
          activeTab: 'preview',
        }),

      jobs: [],
      addJob: (job) => set((state) => ({
        jobs: [{ ...job, id: crypto.randomUUID(), dateAdded: Date.now() }, ...state.jobs]
      })),
      updateJob: (id, updates) => set((state) => ({
        jobs: state.jobs.map(j => j.id === id ? { ...j, ...updates } : j)
      })),
      deleteJob: (id) => set((state) => ({
        jobs: state.jobs.filter(j => j.id !== id)
      })),

      analyzerHistory: [],
      pushAnalyzerHistory: (r) => set((state) => ({
        analyzerHistory: [{ ...r, id: crypto.randomUUID(), timestamp: Date.now() }, ...state.analyzerHistory].slice(0, 10),
      })),
      restoreAnalyzerHistory: (r) => set({
        candidateInfo: r.originalText || '',
        jobDesc: r.targetJob || '',
      }),
    }),
     {
       name: 'cvbuilder-store',
       storage: createJSONStorage(() => customStorage),
       partialize: (state) => ({
         apiKey: state.apiKey,
         selectedModel: state.selectedModel,
         history: state.history,
         jobDesc: state.jobDesc,
         candidateInfo: state.candidateInfo,
         isGeneralAnalysis: state.isGeneralAnalysis,
         jobs: state.jobs,
         analyzerHistory: state.analyzerHistory,
         resumeStyle: state.resumeStyle,
       }),
     }
  )
);
