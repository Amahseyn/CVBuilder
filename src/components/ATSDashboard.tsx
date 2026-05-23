'use client';

import { RadialBarChart, RadialBar, PolarAngleAxis, ResponsiveContainer } from 'recharts';
import { useStore } from '@/store/useStore';
import { Target, TrendingUp, AlertCircle, CheckCircle, Star } from 'lucide-react';
import { computeOverallQualityScore } from '@/lib/heuristics';

function CircularGauge({ value, label, color }: { value: number; label: string; color: string }) {
  const data = [{ value, fill: color }];
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-24 h-24">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            innerRadius="70%"
            outerRadius="100%"
            data={data}
            startAngle={90}
            endAngle={-270}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar dataKey="value" cornerRadius={10} background={{ fill: '#2e334d' }} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-white">{value}</span>
          <span className="text-[9px] text-gray-500">/ 100</span>
        </div>
      </div>
      <span className="text-[11px] font-medium text-gray-400">{label}</span>
    </div>
  );
}

function ProgressBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-400">{label}</span>
        <span className="font-semibold text-gray-200">{value}%</span>
      </div>
      <div className="h-2 bg-surface-border rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full progress-fill ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function StarRating({ score }: { score: number }) {
  const stars = Math.round((score / 100) * 5);
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${i < stars ? 'text-amber-400 fill-amber-400' : 'text-surface-border'}`}
        />
      ))}
    </div>
  );
}

export default function ATSDashboard() {
  const { result, qualityReport, heuristicIssues } = useStore();

  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-center p-8">
        <Target className="w-12 h-12 text-surface-muted" />
        <p className="text-gray-500 text-sm">Generate a resume to see your ATS dashboard</p>
      </div>
    );
  }

  const overallScore = computeOverallQualityScore(
    result.ats_score,
    qualityReport?.layout_score ?? result.quality_report.layout_score,
    result.keyword_match,
    heuristicIssues.length
  );

  const recruiterConfidence = Math.round((result.ats_score + result.keyword_match) / 2);

  return (
    <div className="p-4 space-y-6 animate-fade-in">
      {/* Main gauges */}
      <div className="flex justify-around flex-wrap gap-4">
        <CircularGauge value={result.ats_score} label="ATS Score" color="#5c6af2" />
        <CircularGauge value={overallScore} label="Quality Score" color="#7c3aed" />
        <CircularGauge
          value={qualityReport?.layout_score ?? result.quality_report.layout_score}
          label="Layout"
          color="#10b981"
        />
      </div>

      {/* Progress bars */}
      <div className="space-y-3">
        <ProgressBar label="Keyword Match" value={result.keyword_match} color="bg-brand-500" />
        <ProgressBar label="Formatting Quality" value={qualityReport?.layout_score ?? result.quality_report.layout_score} color="bg-emerald-500" />
      </div>

      {/* Recruiter confidence */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-surface-hover border border-surface-border">
        <span className="text-xs font-medium text-gray-400">Recruiter Confidence</span>
        <StarRating score={recruiterConfidence} />
      </div>

      {/* Keywords */}
      <div className="space-y-3">
        {result.matched_keywords.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-semibold text-emerald-400">Matched Keywords</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.matched_keywords.map((kw) => (
                <span
                  key={kw}
                  className="chip bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[11px]"
                >
                  {kw}
                </span>
              ))}
            </div>
          </div>
        )}

        {result.missing_keywords.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <AlertCircle className="w-3.5 h-3.5 text-red-400" />
              <span className="text-xs font-semibold text-red-400">Missing Keywords</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.missing_keywords.map((kw) => (
                <span
                  key={kw}
                  className="chip bg-red-500/15 text-red-400 border border-red-500/30 text-[11px] cursor-pointer keyword-pill"
                >
                  {kw}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Skills bar chart */}
      {result.resume_json.skills.length > 0 && (
        <div>
          <div className="section-title flex items-center gap-1.5">
            <TrendingUp className="w-3 h-3" />
            Skills Overview
          </div>
          <div className="space-y-1.5">
            {result.resume_json.skills.slice(0, 8).map((skill, i) => {
              const width = Math.max(30, 100 - i * 10);
              return (
                <div key={skill} className="flex items-center gap-2">
                  <span className="text-[11px] text-gray-400 w-28 shrink-0 truncate">{skill}</span>
                  <div className="flex-1 h-1.5 bg-surface-border rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 progress-fill"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
