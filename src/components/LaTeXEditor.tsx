'use client';

import dynamic from 'next/dynamic';
import { useStore } from '@/store/useStore';
import { TEMPLATE_LATEX } from '@/lib/templates';
import { Code } from 'lucide-react';

const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

export default function LaTeXEditor() {
  const { editedLatex, setEditedLatex, template, result } = useStore();

  const placeholder = result?.resume_latex ?? TEMPLATE_LATEX[template];
  const value = editedLatex || placeholder;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b border-surface-border">
        <div className="flex items-center gap-2">
          <Code className="w-4 h-4 text-brand-400" />
          <span className="text-xs font-semibold text-gray-400">LaTeX Editor</span>
        </div>
        <span className="text-[10px] text-gray-600">
          {value.split('\n').length} lines
        </span>
      </div>
      <div className="flex-1 min-h-0">
        <MonacoEditor
          height="100%"
          defaultLanguage="latex"
          theme="vs-dark"
          value={value}
          onChange={(v) => setEditedLatex(v ?? '')}
          options={{
            fontSize: 12,
            fontFamily: 'JetBrains Mono, Fira Code, monospace',
            minimap: { enabled: false },
            wordWrap: 'on',
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            renderLineHighlight: 'all',
            smoothScrolling: true,
            padding: { top: 12, bottom: 12 },
          }}
        />
      </div>
    </div>
  );
}
