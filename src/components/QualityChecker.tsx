'use client';

import { useState } from 'react';
import { useStore } from '@/store/useStore';
import { runQualityCheck, autoFixResume } from '@/lib/openrouter';
import { runHeuristicChecks, computeOverallQualityScore } from '@/lib/heuristics';
import { ShieldCheck, AlertTriangle, CheckCircle, Wrench, RefreshCw, AlertCircle } from 'lucide-react';

function ScoreGauge({ score }: { score: number }) {
  const r = 44;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;
  const color =
    score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#ef4444';

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="120" height="120" className="rotate-[-90deg]">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#2e334d" strokeWidth="10" />
        <circle
          cx="60" cy="60" r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="gauge-circle"
        />
      </svg>
      <div className="absolute" style={{ marginTop: '-80px' }}>
        <span className="text-3xl font-bold" style={{ color }}>{score}</span>
      </div>
      <p className="text-xs text-gray-400 -mt-2">Quality Score</p>
    </div>
  );
}

type IssueGroup = {
  title: string;
  items: string[];
  icon: React.ReactNode;
  color: string;
};

export default function QualityChecker() {
  const {
    result, editedLatex, qualityReport, setQualityReport,
    heuristicIssues, setHeuristicIssues, setEditedLatex,
    apiKey, selectedModel, isLoading, setIsLoading,
  } = useStore();
  const [fixing, setFixing] = useState(false);
  const [runningCheck, setRunningCheck] = useState(false);

  const handleRunCheck = async () => {
    if (!apiKey || !selectedModel) return;
    const content = editedLatex || result?.resume_html || '';
    if (!content) return;

    // Heuristic
    const issues = runHeuristicChecks(content);
    setHeuristicIssues(issues);

    // AI check
    setRunningCheck(true);
    try {
      const report = await runQualityCheck(apiKey, selectedModel, content);
      setQualityReport(report);
    } finally {
      setRunningCheck(false);
    }
  };

  const handleAutoFix = async () => {
    if (!apiKey || !selectedModel || !editedLatex) return;
    const allIssues = [
      ...(qualityReport?.spacing_issues ?? []),
      ...(qualityReport?.ats_issues ?? []),
      ...(heuristicIssues.map((i) => i.message)),
    ];
    setFixing(true);
    try {
      const fixed = await autoFixResume(apiKey, selectedModel, editedLatex, allIssues);
      setEditedLatex(fixed);
    } finally {
      setFixing(false);
    }
  };

  if (!result && !editedLatex) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 p-8 text-center">
        <ShieldCheck className="w-12 h-12 text-surface-muted" />
        <p className="text-gray-500 text-sm">Generate a resume first to run quality analysis</p>
      </div>
    );
  }

  const report = qualityReport ?? result?.quality_report;
  const overallScore = report
    ? computeOverallQualityScore(
        result?.ats_score ?? 0,
        report.layout_score,
        result?.keyword_match ?? 0,
        heuristicIssues.length
      )
    : 0;

  const groups: IssueGroup[] = [
    {
      title: 'Layout Issues',
      items: report?.spacing_issues ?? [],
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      color: 'text-amber-400',
    },
    {
      title: 'ATS Issues',
      items: report?.ats_issues ?? [],
      icon: <AlertCircle className="w-3.5 h-3.5" />,
      color: 'text-red-400',
    },
    {
      title: 'Recommendations',
      items: report?.recommendations ?? [],
      icon: <CheckCircle className="w-3.5 h-3.5" />,
      color: 'text-brand-400',
    },
  ];

  return (
    <div className="p-4 space-y-5 animate-fade-in">
      {/* Gauge + run button */}
      <div className="flex items-center justify-between">
        <div className="relative flex items-center justify-center w-32 h-32">
          <ScoreGauge score={overallScore} />
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={handleRunCheck}
            disabled={runningCheck || !apiKey || !selectedModel}
            className="btn-secondary text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningCheck ? 'spinner' : ''}`} />
            {runningCheck ? 'Checking…' : 'Run AI Check'}
          </button>
          <button
            onClick={handleAutoFix}
            disabled={fixing || !editedLatex || !apiKey}
            className="btn-primary text-xs gap-1.5"
          >
            <Wrench className={`w-3.5 h-3.5 ${fixing ? 'spinner' : ''}`} />
            {fixing ? 'Fixing…' : 'Fix Automatically'}
          </button>
        </div>
      </div>

      {/* Heuristic issues */}
      {heuristicIssues.length > 0 && (
        <div>
          <p className="section-title">Structural Issues</p>
          <div className="space-y-1.5">
            {heuristicIssues.map((issue, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 text-xs p-2.5 rounded-lg ${
                  issue.type === 'error'
                    ? 'bg-red-500/10 border border-red-500/20 text-red-300'
                    : 'bg-amber-500/10 border border-amber-500/20 text-amber-300'
                }`}
              >
                <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                {issue.message}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI report groups */}
      {groups.map((group) =>
        group.items.length > 0 ? (
          <div key={group.title}>
            <div className={`section-title flex items-center gap-1.5 ${group.color}`}>
              {group.icon}
              {group.title}
            </div>
            <ul className="space-y-1.5">
              {group.items.map((item, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-gray-300 p-2 rounded-lg bg-surface-hover"
                >
                  <span className={`mt-0.5 shrink-0 ${group.color}`}>›</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ) : null
      )}

      {!report && (
        <p className="text-xs text-gray-600 text-center">
          Click "Run AI Check" to analyze your resume
        </p>
      )}
    </div>
  );
}
