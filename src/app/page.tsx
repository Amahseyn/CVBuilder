'use client';

import { useState } from 'react';
import { useStore } from '@/store/useStore';
import { generateResume } from '@/lib/openrouter';
import { runHeuristicChecks } from '@/lib/heuristics';
import ModelHub from '@/components/ModelHub';
import PdfUploader from '@/components/PdfUploader';
import TemplatePicker from '@/components/TemplatePicker';
import ATSDashboard from '@/components/ATSDashboard';
import QualityChecker from '@/components/QualityChecker';
import LaTeXEditor from '@/components/LaTeXEditor';
import DownloadBar from '@/components/DownloadBar';
import VersionHistory from '@/components/VersionHistory';
import PreviewEditor from '@/components/PreviewEditor';
import JobTracker from '@/components/JobTracker';
import {
  Eye, Code, BarChart2, ShieldCheck, History,
  Key, Loader2, AlertTriangle, Sparkles, Mail, ChevronDown, ChevronUp, Zap, Briefcase, FileSignature
} from 'lucide-react';

const TABS = [
  { id: 'preview',  label: 'Preview',   icon: Eye },
  { id: 'latex',    label: 'LaTeX',     icon: Code },
  { id: 'ats',      label: 'ATS',       icon: BarChart2 },
  { id: 'quality',  label: 'Quality',   icon: ShieldCheck },
  { id: 'history',  label: 'History',   icon: History },
] as const;

type TabId = typeof TABS[number]['id'];

export default function Home() {
  const {
    apiKey, setApiKey,
    appMode, setAppMode,
    selectedModel,
    isGeneralAnalysis, setIsGeneralAnalysis,
    jobDesc, setJobDesc,
    candidateInfo, setCandidateInfo,
    template,
    extraInstructions, setExtraInstructions,
    result, setResult,
    editedLatex, setEditedLatex,
    qualityReport,
    setHeuristicIssues,
    isLoading, setIsLoading,
    error, setError,
    activeTab, setActiveTab,
    pushHistory,
  } = useStore();

  const [showKey, setShowKey] = useState(false);
  const [showExtra, setShowExtra] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const handleGenerate = async () => {
    if (!apiKey) { setError('Please enter your OpenRouter API key.'); return; }
    if (!selectedModel) { setError('Please select an AI model.'); return; }
    if (!isGeneralAnalysis && !jobDesc.trim()) { setError('Please enter a job description or select General Analysis.'); return; }
    if (!candidateInfo.trim()) { setError('Please enter your candidate information.'); return; }

    setError(null);
    setIsLoading(true);

    try {
      const generated = await generateResume(
        apiKey, selectedModel, isGeneralAnalysis, jobDesc, candidateInfo, template, extraInstructions
      );
      setResult(generated);
      setEditedLatex(generated.resume_latex);
      const issues = runHeuristicChecks(generated.resume_latex || generated.resume_html || '');
      setHeuristicIssues(issues);
      pushHistory(generated);
      setActiveTab('preview');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Generation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const tabContent: Record<TabId, React.ReactNode> = {
    preview: (
      <div className="flex-1 overflow-auto p-4 bg-surface">
        {result?.resume_html ? (
          <PreviewEditor />
        ) : (
          <div className="h-full flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-brand flex items-center justify-center shadow-lg shadow-brand-500/30">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-200">Ready to Engineer Your Resume</h2>
              <p className="text-sm text-gray-500 mt-1 max-w-xs">
                Fill in the job description and your info, then click Generate.
              </p>
            </div>
          </div>
        )}
      </div>
    ),
    latex: <LaTeXEditor />,
    ats: <div className="flex-1 overflow-auto"><ATSDashboard /></div>,
    quality: <div className="flex-1 overflow-auto"><QualityChecker /></div>,
    history: <div className="flex-1 overflow-auto"><VersionHistory /></div>,
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Top Nav */}
      <header className="shrink-0 flex items-center justify-between px-5 py-3 bg-surface-card border-b border-surface-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center shadow shadow-brand-500/40">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-none">AI Resume Engineer</h1>
            <p className="text-[10px] text-gray-500 leading-none mt-0.5">ATS-optimized · Powered by OpenRouter</p>
          </div>
        </div>
        <div className="flex items-center bg-surface-hover rounded-lg p-1 border border-surface-border">
          <button
            onClick={() => setAppMode('builder')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 transition-all ${
              appMode === 'builder' ? 'bg-surface-card text-brand-400 shadow' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <FileSignature className="w-3.5 h-3.5" /> Resume Builder
          </button>
          <button
            onClick={() => setAppMode('tracker')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 transition-all ${
              appMode === 'tracker' ? 'bg-surface-card text-brand-400 shadow' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" /> Job Tracker
          </button>
        </div>
        <div className="flex items-center gap-2 min-w-[120px] justify-end">
          {result && appMode === 'builder' && (
            <span className="chip bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs">
              ATS {result.ats_score}/100
            </span>
          )}
          {isLoading && (
            <span className="flex items-center gap-1.5 text-xs text-brand-400">
              <Loader2 className="w-3.5 h-3.5 spinner" /> Generating…
            </span>
          )}
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="shrink-0 flex items-start gap-2 px-5 py-3 bg-red-900/30 border-b border-red-500/30 text-red-300 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <pre className="whitespace-pre-wrap font-sans max-h-24 overflow-auto flex-1">{error}</pre>
          <button onClick={() => setError(null)} className="shrink-0 text-red-400 hover:text-red-200">✕</button>
        </div>
      )}

      {/* Main Content Area */}
      {appMode === 'tracker' ? (
        <div className="flex-1 min-h-0 overflow-hidden bg-surface">
          <JobTracker />
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* ──── LEFT PANEL ──── */}
        <aside className="w-80 shrink-0 flex flex-col border-r border-surface-border bg-surface-card overflow-y-auto">
          <div className="flex-1 p-4 space-y-5">

            {/* API Key */}
            <div>
              <label className="label flex items-center gap-1.5">
                <Key className="w-3 h-3" /> OpenRouter API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  placeholder="sk-or-v1-…"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="input pr-10 font-mono text-xs"
                />
                <button
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-[10px]"
                >
                  {showKey ? 'hide' : 'show'}
                </button>
              </div>
              <p className="text-[10px] text-gray-600 mt-1">
                Key stays in your browser. Never sent elsewhere.
              </p>
            </div>

            {/* Model Selector */}
            <ModelHub />

            {/* Job Description / General Analysis */}
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isGeneralAnalysis}
                  onChange={(e) => setIsGeneralAnalysis(e.target.checked)}
                  className="rounded border-surface-border text-brand-500 focus:ring-brand-500/50 bg-surface-hover"
                />
                General Analysis (No specific job)
              </label>

              {!isGeneralAnalysis && (
                <div>
                  <label className="label">Job Description</label>
                  <textarea
                    className="input resize-none text-xs leading-relaxed"
                    rows={6}
                    placeholder="Paste the full job posting here…"
                    value={jobDesc}
                    onChange={(e) => setJobDesc(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Candidate Info */}
            <div>
              <label className="label">Your Resume / Candidate Info</label>
              <textarea
                className="input resize-none text-xs leading-relaxed"
                rows={6}
                placeholder="Paste your existing resume or list your experience, skills, education…"
                value={candidateInfo}
                onChange={(e) => setCandidateInfo(e.target.value)}
              />
            </div>

            {/* PDF Upload */}
            <PdfUploader />

            {/* Template Picker */}
            <TemplatePicker />

            {/* Extra instructions (collapsible) */}
            <div>
              <button
                onClick={() => setShowExtra((v) => !v)}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
              >
                {showExtra ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                Additional Instructions
              </button>
              {showExtra && (
                <textarea
                  className="input resize-none text-xs mt-2"
                  rows={3}
                  placeholder="e.g. Emphasize leadership, keep to one page, add summary…"
                  value={extraInstructions}
                  onChange={(e) => setExtraInstructions(e.target.value)}
                />
              )}
            </div>
          </div>

          {/* Generate button */}
          <div className="shrink-0 p-4 border-t border-surface-border">
            <button
              onClick={handleGenerate}
              disabled={isLoading}
              className="btn-primary w-full justify-center py-3 text-base animate-pulse-glow"
            >
              {isLoading ? (
                <><Loader2 className="w-5 h-5 spinner" /> Generating…</>
              ) : (
                <><Sparkles className="w-5 h-5" /> Generate Resume</>
              )}
            </button>
          </div>
        </aside>

        {/* ──── RIGHT PANEL ──── */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Tab bar */}
          <div className="shrink-0 flex items-center gap-1 px-3 py-2 border-b border-surface-border bg-surface-card">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={activeTab === id ? 'tab-btn-active' : 'tab-btn'}
              >
                <span className="flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </span>
              </button>
            ))}

            {/* Cover letter button */}
            {result?.cover_letter && (
              <button
                className="tab-btn ml-auto"
                onClick={() => {
                  const w = window.open('', '_blank');
                  if (w) {
                    w.document.write(`<pre style="font-family:sans-serif;padding:2rem;max-width:720px;margin:auto">${result.cover_letter}</pre>`);
                  }
                }}
              >
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Cover Letter
                </span>
              </button>
            )}
          </div>

          {/* Tab content */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {tabContent[activeTab as TabId]}
          </div>

          {/* Download bar */}
          <DownloadBar />
        </main>
      </div>
      )}
    </div>
  );
}
