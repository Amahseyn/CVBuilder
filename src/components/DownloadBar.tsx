'use client';

import { useStore } from '@/store/useStore';
import { Download, FileText, Code, FileJson } from 'lucide-react';

export default function DownloadBar() {
  const { result, editedLatex } = useStore();

  const downloadTex = () => {
    const content = editedLatex || result?.resume_latex || '';
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resume.tex';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resume.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async () => {
    if (!result?.resume_html) return;
    const { default: jsPDF } = await import('jspdf');
    const { default: html2canvas } = await import('html2canvas');

    // Render HTML to offscreen div
    const container = document.createElement('div');
    container.style.cssText = `
      position: fixed; top: -9999px; left: -9999px;
      width: 794px; background: white; padding: 40px;
      font-family: Arial, sans-serif; color: #000;
    `;
    container.innerHTML = result.resume_html;
    document.body.appendChild(container);

    try {
      const canvas = await html2canvas(container, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = (canvas.height / canvas.width) * pageWidth;
      pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight);
      pdf.save('resume.pdf');
    } finally {
      document.body.removeChild(container);
    }
  };

  const disabled = !result;

  return (
    <div className="flex items-center gap-2 px-4 py-2.5 bg-surface-card border-t border-surface-border">
      <Download className="w-4 h-4 text-gray-500 shrink-0" />
      <span className="text-xs font-semibold text-gray-500 mr-1">Export:</span>
      <button
        onClick={downloadPdf}
        disabled={disabled}
        className="btn-secondary py-1.5 text-xs"
        title="Download as PDF"
      >
        <FileText className="w-3.5 h-3.5" /> PDF
      </button>
      <button
        onClick={downloadTex}
        disabled={disabled && !editedLatex}
        className="btn-secondary py-1.5 text-xs"
        title="Download LaTeX source"
      >
        <Code className="w-3.5 h-3.5" /> .tex
      </button>
      <button
        onClick={downloadJson}
        disabled={disabled}
        className="btn-secondary py-1.5 text-xs"
        title="Download JSON data"
      >
        <FileJson className="w-3.5 h-3.5" /> JSON
      </button>
    </div>
  );
}
