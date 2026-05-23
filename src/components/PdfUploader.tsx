'use client';

import { useCallback, useState } from 'react';
import { useStore } from '@/store/useStore';
import { convertPdfToLatex } from '@/lib/openrouter';
import { Upload, FileText, X, AlertTriangle } from 'lucide-react';

export default function PdfUploader() {
  const { apiKey, selectedModel, template, setEditedLatex, setResult, setActiveTab } = useStore();
  const [isDragOver, setIsDragOver] = useState(false);
  const [filename, setFilename] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const processFile = useCallback(async (file: File) => {
    if (!file || file.type !== 'application/pdf') {
      setError('Please upload a valid PDF file.');
      return;
    }
    setFilename(file.name);
    setWarning(null);
    setError(null);
    setProcessing(true);

    try {
      // Dynamic import to avoid SSR issues
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item: { str?: string }) => item.str ?? '')
          .join(' ');
        fullText += pageText + '\n';
      }

      if (fullText.trim().length < 50) {
        setWarning(
          'PDF may be image-based. OCR is not supported in-browser — please paste your resume text manually.'
        );
        setProcessing(false);
        return;
      }

      if (!apiKey || !selectedModel) {
        setWarning('PDF text extracted. Please add your API key and select a model, then the LaTeX will be generated.');
        // Store text somewhere useful — paste it in candidateInfo
        useStore.getState().setCandidateInfo(fullText.trim());
        setProcessing(false);
        return;
      }

      const { latex } = await convertPdfToLatex(apiKey, selectedModel, fullText, template);
      setEditedLatex(latex);
      setActiveTab('latex');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to process PDF');
    } finally {
      setProcessing(false);
    }
  }, [apiKey, selectedModel, template]);

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div className="space-y-2">
      <label className="label">Upload PDF Resume</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={onDrop}
        className={`relative border-2 border-dashed rounded-xl p-5 text-center transition-all duration-200 cursor-pointer
          ${isDragOver
            ? 'border-brand-500 bg-brand-500/10'
            : 'border-surface-border hover:border-brand-500/50 hover:bg-surface-hover'
          }`}
      >
        <input
          type="file"
          accept=".pdf"
          onChange={onFileInput}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
        {processing ? (
          <div className="flex flex-col items-center gap-2">
            <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full spinner" />
            <p className="text-xs text-gray-400">Extracting text from PDF…</p>
          </div>
        ) : filename ? (
          <div className="flex items-center justify-center gap-2">
            <FileText className="w-4 h-4 text-brand-400" />
            <span className="text-xs text-gray-300 truncate max-w-[180px]">{filename}</span>
            <button
              onClick={(e) => { e.stopPropagation(); setFilename(null); setWarning(null); setError(null); }}
              className="p-0.5 rounded hover:bg-surface-hover"
            >
              <X className="w-3 h-3 text-gray-500" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <Upload className="w-5 h-5 text-gray-500" />
            <p className="text-xs text-gray-400">Drag & drop or click to upload PDF</p>
          </div>
        )}
      </div>

      {warning && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-300">{warning}</p>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
          <p className="text-xs text-red-300">{error}</p>
        </div>
      )}
    </div>
  );
}
