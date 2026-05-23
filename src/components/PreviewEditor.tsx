'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore } from '@/store/useStore';
import { rewriteText } from '@/lib/openrouter';
import { Sparkles, Loader2 } from 'lucide-react';

export default function PreviewEditor() {
  const { result, setResult, apiKey, selectedModel } = useStore();
  const editorRef = useRef<HTMLDivElement>(null);

  const [selectionRange, setSelectionRange] = useState<Range | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [isImproving, setIsImproving] = useState(false);

  // Sync back changes when user edits manually
  const handleInput = useCallback(() => {
    if (!result || !editorRef.current) return;
    const newHtml = editorRef.current.innerHTML;
    // Debounce or just update on blur could be safer, but updating directly works for simple cases.
    setResult({ ...result, resume_html: newHtml });
  }, [result, setResult]);

  // Handle text selection to show the "Improve" button
  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        setMenuPos(null);
        setSelectionRange(null);
        return;
      }

      const range = selection.getRangeAt(0);
      
      // Make sure the selection is inside our editor
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        const rect = range.getBoundingClientRect();
        // Position menu above the selection
        setMenuPos({
          top: rect.top - 40,
          left: rect.left + rect.width / 2,
        });
        setSelectionRange(range);
      } else {
        setMenuPos(null);
        setSelectionRange(null);
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, []);

  const handleImproveClick = async () => {
    if (!selectionRange || !apiKey || !selectedModel || !result) return;
    const textToImprove = selectionRange.toString().trim();
    if (!textToImprove) return;

    setIsImproving(true);
    setMenuPos(null); // hide menu while processing

    try {
      const context = editorRef.current?.innerText || '';
      const improved = await rewriteText(apiKey, selectedModel, textToImprove, context);
      
      // Replace the selected text in the DOM
      selectionRange.deleteContents();
      selectionRange.insertNode(document.createTextNode(improved));
      
      // Clear selection
      window.getSelection()?.removeAllRanges();
      
      // Sync the new DOM state to store
      if (editorRef.current) {
        setResult({ ...result, resume_html: editorRef.current.innerHTML });
      }
    } catch (e) {
      console.error("Failed to improve text", e);
      alert(e instanceof Error ? e.message : 'Failed to improve text');
    } finally {
      setIsImproving(false);
      setSelectionRange(null);
    }
  };

  if (!result?.resume_html) return null;

  return (
    <div className="relative">
      {/* Floating Action Menu */}
      {menuPos && !isImproving && apiKey && selectedModel && (
        <div
          className="fixed z-50 transform -translate-x-1/2 animate-slide-up shadow-xl shadow-brand-500/20"
          style={{ top: menuPos.top, left: menuPos.left }}
        >
          <button
            onMouseDown={(e) => { e.preventDefault(); handleImproveClick(); }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-brand text-white text-xs font-semibold rounded-lg hover:shadow-lg transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Improve
          </button>
        </div>
      )}

      {isImproving && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg shadow-lg">
          <Loader2 className="w-4 h-4 spinner" />
          <span className="text-xs font-medium">AI is rewriting text...</span>
        </div>
      )}

      <div
        ref={editorRef}
        className="bg-white text-black rounded-xl p-8 shadow-xl min-h-[800px] animate-fade-in outline-none max-w-[850px] mx-auto"
        contentEditable
        suppressContentEditableWarning
        onBlur={handleInput}
        dangerouslySetInnerHTML={{ __html: result.resume_html }}
      />
    </div>
  );
}
