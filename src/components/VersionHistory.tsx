'use client';

import { useStore } from '@/store/useStore';
import { History, Clock, RotateCcw, Trash2 } from 'lucide-react';

export default function VersionHistory() {
  const { history, restoreHistory } = useStore();

  if (history.length === 0) {
    return (
      <div className="p-4 text-center">
        <History className="w-8 h-8 text-surface-muted mx-auto mb-2" />
        <p className="text-xs text-gray-600">No previous generations yet</p>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-2">
      <p className="section-title flex items-center gap-1.5">
        <History className="w-3 h-3" /> Version History
      </p>
      {history.map((r, i) => (
        <div
          key={r.id}
          className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-hover border border-surface-border
                     hover:border-brand-500/40 transition-all duration-200 group"
        >
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-300 truncate">
              {r.resume_json.name || `Generation ${history.length - i}`}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Clock className="w-2.5 h-2.5 text-gray-600" />
              <span className="text-[10px] text-gray-600">
                {new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="chip bg-brand-500/20 text-brand-400 border border-brand-500/30 text-[10px]">
                ATS {r.ats_score}
              </span>
            </div>
          </div>
          <button
            onClick={() => restoreHistory(r)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-brand-400 hover:bg-brand-500/10 transition-all opacity-0 group-hover:opacity-100"
            title="Restore this version"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
