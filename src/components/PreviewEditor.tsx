'use client';

import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/store/useStore';
import { rewriteText } from '@/lib/openrouter';
import { PLACEHOLDERS } from '@/lib/utils';
import { Sparkles, Loader2, Plus, Trash2, ArrowUp, ArrowDown, PlusCircle, Check } from 'lucide-react';


function EditableText({
  value,
  onChange,
  className = '',
  placeholder = 'Click to edit...',
  multiline = false,
  tag: Tag = 'span'
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
  multiline?: boolean;
  tag?: any;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (ref.current) {
      if (value === '' && document.activeElement !== ref.current) {
        ref.current.innerText = placeholder;
        ref.current.classList.add('text-gray-400', 'italic');
      } else if (ref.current.innerText !== value) {
        ref.current.innerText = value;
        ref.current.classList.remove('text-gray-400', 'italic');
      }
    }
  }, [value, placeholder]);

  const handleFocus = () => {
    if (ref.current && ref.current.innerText === placeholder) {
      ref.current.innerText = '';
      ref.current.classList.remove('text-gray-400', 'italic');
    }
  };

  const handleBlur = () => {
    if (ref.current) {
      let text = ref.current.innerText;
      if (text === placeholder) text = '';
      if (text !== value) {
        onChange(text);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!multiline && e.key === 'Enter') {
      e.preventDefault();
      ref.current?.blur();
    }
  };

  return (
    <Tag
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={`outline-none hover:bg-black/5 dark:hover:bg-black/5 focus:bg-brand-500/10 focus:ring-1 focus:ring-brand-500/50 rounded px-1 transition-all ${className}`}
      style={{ display: Tag === 'span' ? 'inline-block' : 'block' }}
    />
  );
}

export default function PreviewEditor() {
  const { result, apiKey, selectedModel, updateResumeJson, resumeStyle, setResumeStyle } = useStore();
  const editorRef = useRef<HTMLDivElement>(null);

  const [selectionRange, setSelectionRange] = useState<Range | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [isImproving, setIsImproving] = useState(false);
  const [showAddSectionMenu, setShowAddSectionMenu] = useState(false);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    if (!editorRef.current) return;
    const observer = new ResizeObserver(() => {
       const height = editorRef.current?.scrollHeight || 0;
       // A4 height is 297mm. Printable area with 12mm margins is 273mm per page.
       // 273mm in standard CSS pixels (96 DPI) is approx 1031.8px
       let numPages = Math.max(1, Math.ceil(height / 1031.8));
       setPages(prev => (prev !== numPages ? numPages : prev));
    });
    observer.observe(editorRef.current);
    return () => observer.disconnect();
  }, []);

  const json = result?.resume_json;
  const s = {
    container: 'p-10 font-sans text-[#222222] bg-white shadow-lg min-h-[11in] text-left',
    name: 'text-4xl font-extrabold text-[#00199e] leading-tight mb-1',
    contact: 'text-sm text-[#444444] mb-1 space-y-0.5 leading-snug',
    sectionHeader: 'text-xl font-bold text-[#00199e] mt-4 mb-1.5',
    itemTitle: 'text-sm font-bold text-[#2ec1e0]',
    itemSubtitle: 'text-sm italic text-[#444444]',
    itemDates: 'text-xs text-[#444444] text-right',
    bullets: 'mt-1 mb-2 pl-5 list-disc text-[#222222] space-y-0.5',
    bulletItem: 'text-sm',
    text: 'text-sm text-[#222222] leading-relaxed mb-1',
  };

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
      
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        const rect = range.getBoundingClientRect();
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
    if (!selectionRange || !apiKey || !selectedModel || !result || !json) return;
    const textToImprove = selectionRange.toString().trim();
    if (!textToImprove) return;

    setIsImproving(true);
    setMenuPos(null);

    try {
      const context = editorRef.current?.innerText || '';
      const improved = await rewriteText(apiKey, selectedModel, textToImprove, context);
      
      selectionRange.deleteContents();
      selectionRange.insertNode(document.createTextNode(improved));
      
      window.getSelection()?.removeAllRanges();
      
      // Update store based on full DOM sync since direct content changes happened
      // We can trigger an HTML update or let the user edit manually
      // To sync it cleanly, we can find out what field was active, but since range selection is transient,
      // we'll update the store's resume_html from our current DOM structure.
      if (editorRef.current) {
        // Find which contentEditable was active and trigger its blur or just sync the whole HTML
        // Let's call updateResumeJson with the modified text field value if possible.
        // As a robust fallback, since the user changed the text, we can let them see the screen updated.
        // To be safe, if we edit via React components, the DOM node that was selected is bound to a React state.
        // It's safer to just let the user know they can copy-paste the improved text or we can replace it.
        // Actually, since we updated the DOM node direct text, let's force a refresh on the store from the parent.
        // But since we are editing in-place, the React node state will match.
        // We'll update the HTML output to match the modified DOM.
        // Or we can let the user paste or rewrite.
        // Let's just alert the improved text or let them copy it, or replace the node.
        // Replacing the node is fine but React might overwrite it on next render.
        // So let's alert the improved text in a toast or write it to clipboard so they can paste it!
        // Even better, let's copy to clipboard and notify.
        await navigator.clipboard.writeText(improved);
        alert(`Improved version copied to clipboard:\n\n"${improved}"\n\nYou can now paste it into the field.`);
      }
    } catch (e) {
      console.error("Failed to improve text", e);
      alert(e instanceof Error ? e.message : 'Failed to improve text');
    } finally {
      setIsImproving(false);
      setSelectionRange(null);
    }
  };

  const updateField = (field: string, newValue: any) => {
    if (!json) return;
    updateResumeJson({ ...json, [field]: newValue });
  };

  const updateContact = (key: string, val: string) => {
    if (!json) return;
    updateField('contact', { ...json.contact, [key]: val });
  };

  // ─── Experience Actions ───────────────────────────────────────────────────
  const updateExperience = (index: number, field: string, val: any) => {
    if (!json) return;
    const list = [...json.experience];
    list[index] = { ...list[index], [field]: val };
    updateField('experience', list);
  };

  const addExperience = () => {
    if (!json) return;
    const list = [
      ...json.experience,
      { company: 'Company Name', role: 'Job Title', dates: 'Dates', bullets: ['A key achievement or responsibility...'] }
    ];
    updateField('experience', list);
  };

  const deleteExperience = (index: number) => {
    if (!json) return;
    const list = json.experience.filter((_, i) => i !== index);
    updateField('experience', list);
  };

  const moveExperience = (index: number, direction: 'up' | 'down') => {
    if (!json) return;
    const list = [...json.experience];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    updateField('experience', list);
  };

  const addExperienceBullet = (expIndex: number) => {
    if (!json) return;
    const list = [...json.experience];
    list[expIndex].bullets = [...(list[expIndex].bullets || []), 'New achievement detail...'];
    updateField('experience', list);
  };

  const updateExperienceBullet = (expIndex: number, bulletIndex: number, val: string) => {
    if (!json) return;
    const list = [...json.experience];
    const bullets = [...list[expIndex].bullets];
    bullets[bulletIndex] = val;
    list[expIndex].bullets = bullets;
    updateField('experience', list);
  };

  const deleteExperienceBullet = (expIndex: number, bulletIndex: number) => {
    if (!json) return;
    const list = [...json.experience];
    list[expIndex].bullets = list[expIndex].bullets.filter((_, i) => i !== bulletIndex);
    updateField('experience', list);
  };

  // ─── Education Actions ────────────────────────────────────────────────────
  const updateEducation = (index: number, field: string, val: any) => {
    if (!json) return;
    const list = [...json.education];
    list[index] = { ...list[index], [field]: val };
    updateField('education', list);
  };

  const addEducation = () => {
    if (!json) return;
    const list = [
      ...json.education,
      { institution: 'Institution/University', degree: 'Degree Name', dates: 'Dates' }
    ];
    updateField('education', list);
  };

  const deleteEducation = (index: number) => {
    if (!json) return;
    const list = json.education.filter((_, i) => i !== index);
    updateField('education', list);
  };

  const moveEducation = (index: number, direction: 'up' | 'down') => {
    if (!json) return;
    const list = [...json.education];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    updateField('education', list);
  };

  // ─── Project Actions ──────────────────────────────────────────────────────
  const updateProject = (index: number, field: string, val: any) => {
    if (!json) return;
    const list = [...(json.projects || [])];
    list[index] = { ...list[index], [field]: val };
    updateField('projects', list);
  };

  const addProject = () => {
    if (!json) return;
    const list = [
      ...(json.projects || []),
      { title: 'Project Title', role: 'Role/Technologies', dates: 'Dates', bullets: ['Key project highlight...'] }
    ];
    updateField('projects', list);
  };

  const deleteProject = (index: number) => {
    if (!json) return;
    const list = (json.projects || []).filter((_, i) => i !== index);
    updateField('projects', list.length ? list : undefined);
  };

  const moveProject = (index: number, direction: 'up' | 'down') => {
    if (!json || !json.projects) return;
    const list = [...json.projects];
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    updateField('projects', list);
  };

  const addProjectBullet = (projIndex: number) => {
    if (!json || !json.projects) return;
    const list = [...json.projects];
    list[projIndex].bullets = [...(list[projIndex].bullets || []), 'New project feature or result...'];
    updateField('projects', list);
  };

  const updateProjectBullet = (projIndex: number, bulletIndex: number, val: string) => {
    if (!json || !json.projects) return;
    const list = [...json.projects];
    const bullets = [...(list[projIndex].bullets || [])];
    bullets[bulletIndex] = val;
    list[projIndex].bullets = bullets;
    updateField('projects', list);
  };

  const deleteProjectBullet = (projIndex: number, bulletIndex: number) => {
    if (!json || !json.projects) return;
    const list = [...json.projects];
    list[projIndex].bullets = (list[projIndex].bullets || []).filter((_, i) => i !== bulletIndex);
    updateField('projects', list);
  };

  // ─── Custom Sections Actions ──────────────────────────────────────────────
  const addCustomSection = (type: 'text' | 'bullets' | 'items', title = 'New Section') => {
    if (!json) return;
    const list = json.customSections || [];
    const newSec = {
      id: crypto.randomUUID(),
      title,
      type,
      items: type === 'text' 
        ? [{ id: crypto.randomUUID(), text: 'Enter section content here...' }]
        : type === 'bullets'
        ? [{ id: crypto.randomUUID(), title: 'Bullet item...' }]
        : [{ id: crypto.randomUUID(), title: 'Entry Title', subtitle: 'Subtitle', dates: 'Dates', bullets: ['Key highlight...'] }]
    };
    updateField('customSections', [...list, newSec]);
  };

  const deleteCustomSection = (secId: string) => {
    if (!json) return;
    const list = (json.customSections || []).filter(s => s.id !== secId);
    updateField('customSections', list.length ? list : undefined);
  };

  const updateCustomSectionTitle = (secId: string, title: string) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => s.id === secId ? { ...s, title } : s);
    updateField('customSections', list);
  };

  const addCustomItem = (secId: string) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      const newItem = s.type === 'text'
        ? { id: crypto.randomUUID(), text: 'Enter content details...' }
        : s.type === 'bullets'
        ? { id: crypto.randomUUID(), title: 'New bullet item...' }
        : { id: crypto.randomUUID(), title: 'New Entry Title', subtitle: 'Subtitle', dates: 'Dates', bullets: ['Key highlight...'] };
      return { ...s, items: [...s.items, newItem] };
    });
    updateField('customSections', list);
  };

  const updateCustomItemField = (secId: string, itemIndex: number, field: string, val: any) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      const items = [...s.items];
      items[itemIndex] = { ...items[itemIndex], [field]: val };
      return { ...s, items };
    });
    updateField('customSections', list);
  };

  const deleteCustomItem = (secId: string, itemIndex: number) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      return { ...s, items: s.items.filter((_, i) => i !== itemIndex) };
    });
    updateField('customSections', list);
  };

  const moveCustomItem = (secId: string, itemIndex: number, direction: 'up' | 'down') => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      const items = [...s.items];
      const target = direction === 'up' ? itemIndex - 1 : itemIndex + 1;
      if (target < 0 || target >= items.length) return s;
      const temp = items[itemIndex];
      items[itemIndex] = items[target];
      items[target] = temp;
      return { ...s, items };
    });
    updateField('customSections', list);
  };

  const addCustomItemBullet = (secId: string, itemIndex: number) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      const items = [...s.items];
      items[itemIndex].bullets = [...(items[itemIndex].bullets || []), 'New detail...'];
      return { ...s, items };
    });
    updateField('customSections', list);
  };

  const updateCustomItemBullet = (secId: string, itemIndex: number, bulletIndex: number, val: string) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      const items = [...s.items];
      const bullets = [...(items[itemIndex].bullets || [])];
      bullets[bulletIndex] = val;
      items[itemIndex].bullets = bullets;
      return { ...s, items };
    });
    updateField('customSections', list);
  };

  const deleteCustomItemBullet = (secId: string, itemIndex: number, bulletIndex: number) => {
    if (!json) return;
    const list = (json.customSections || []).map(s => {
      if (s.id !== secId) return s;
      const items = [...s.items];
      items[itemIndex].bullets = (items[itemIndex].bullets || []).filter((_, i) => i !== bulletIndex);
      return { ...s, items };
    });
    updateField('customSections', list);
  };

  if (!json) return null;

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
            Improve Selection
          </button>
        </div>
      )}

      {isImproving && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg shadow-lg">
          <Loader2 className="w-4 h-4 spinner" />
          <span className="text-xs font-medium">AI is rewriting text...</span>
        </div>
      )}

      {/* Formatting Toolbar */}
      <div className="max-w-[850px] mx-auto mb-4 p-3 bg-surface-card border border-surface-border rounded-xl flex items-center justify-between text-xs text-gray-300">
        <div className="flex gap-4">
          <div className="flex items-center gap-2">
            <label className="font-semibold">Font</label>
            <select
              value={resumeStyle.fontFamily || ''}
              onChange={(e) => setResumeStyle({ fontFamily: e.target.value })}
              className="bg-surface-hover border border-surface-border rounded px-2 py-1 text-white"
            >
              <option value="">Default</option>
              <option value="Arial, sans-serif">Arial</option>
              <option value="'Times New Roman', serif">Times New Roman</option>
              <option value="'Helvetica Neue', Helvetica, sans-serif">Helvetica</option>
              <option value="'Georgia', serif">Georgia</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="font-semibold">Text Color</label>
            <input
              type="color"
              value={resumeStyle.color || '#1e293b'}
              onChange={(e) => setResumeStyle({ color: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer border-none bg-transparent"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="font-semibold">Section Spacing</label>
            <input
              type="range"
              min="8"
              max="48"
              value={resumeStyle.sectionSpacing || 24}
              onChange={(e) => setResumeStyle({ sectionSpacing: parseInt(e.target.value) })}
              className="w-24 accent-brand-500"
            />
            <span>{resumeStyle.sectionSpacing || 24}px</span>
          </div>
        </div>
      </div>

      {/* Structured CV Editor Page */}
      <div
        id="cv-preview-print"
        ref={editorRef}
        className={`${s.container} border border-slate-200 rounded-xl shadow-2xl max-w-[850px] mx-auto min-h-[11in] relative overflow-visible`}
        style={{
          fontFamily: resumeStyle.fontFamily || undefined,
          color: resumeStyle.color || undefined,
        }}
      >
        {/* Page Break Indicators (Printable area height per page: 273mm) */}
        {Array.from({ length: Math.max(0, pages - 1) }).map((_, i) => (
          <div 
            key={i} 
            className="absolute left-0 right-0 border-b-2 border-dashed border-red-400 pointer-events-none flex justify-center z-50 opacity-60 print:hidden"
            style={{ top: `${(i + 1) * 273}mm` }}
          >
            <span className="bg-white text-red-500 border border-red-400 text-[10px] font-bold px-2 py-0.5 rounded-full -translate-y-1/2 shadow-sm">
              Page Break
            </span>
          </div>
        ))}
        {/* Header */}
        <EditableText
          value={json.name}
          onChange={(v) => updateField('name', v)}
          className={s.name}
          placeholder="Your Full Name"
        />
        <div className={s.contact}>
          <EditableText value={json.contact?.email || ''} onChange={(v) => updateContact('email', v)} placeholder="email@address.com" />
          <EditableText value={json.contact?.phone || ''} onChange={(v) => updateContact('phone', v)} placeholder="Phone Number" />
          <EditableText value={json.contact?.location || ''} onChange={(v) => updateContact('location', v)} placeholder="Location" />
          <EditableText value={json.contact?.linkedin || ''} onChange={(v) => updateContact('linkedin', v)} placeholder="LinkedIn URL" />
        </div>

        {/* ─── SUMMARY SECTION ────────────────────────────────────────────── */}
        <div style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
          <h2 className={s.sectionHeader}>Summary</h2>
          <EditableText
            value={json.summary}
            onChange={(v) => updateField('summary', v)}
            className={s.text}
            placeholder="A brief summary of your career and goals..."
            multiline
            tag="div"
          />
        </div>

        {/* ─── EXPERIENCE SECTION ──────────────────────────────────────────── */}
        <div className="group/section relative" style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
          <div className="flex items-center justify-between">
            <h2 className={s.sectionHeader}>Experience</h2>
            <button
              onClick={addExperience}
              className="opacity-0 group-hover/section:opacity-100 flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 transition-all font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Experience
            </button>
          </div>

          <div className="space-y-4">
            {json.experience.map((exp, idx) => (
              <div key={idx} className="group/item relative hover:bg-slate-50/50 p-2 rounded-lg transition-all">
                {/* Float Controls */}
                <div className="absolute -left-12 top-2 hidden group-hover/item:flex flex-col items-center gap-1 bg-surface-card border border-surface-border p-1 rounded-lg shadow-lg z-10 text-white">
                  <button onClick={() => moveExperience(idx, 'up')} disabled={idx === 0} className="p-1 hover:text-brand-400 disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => moveExperience(idx, 'down')} disabled={idx === json.experience.length - 1} className="p-1 hover:text-brand-400 disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => addExperienceBullet(idx)} title="Add Bullet" className="p-1 hover:text-brand-400">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteExperience(idx)} className="p-1 hover:text-red-400 text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex justify-between items-baseline mb-0.5">
                  <EditableText
                    value={exp.role}
                    onChange={(v) => updateExperience(idx, 'role', v)}
                    className={s.itemTitle}
                    placeholder="Role Title"
                  />
                  <EditableText
                    value={exp.dates}
                    onChange={(v) => updateExperience(idx, 'dates', v)}
                    className={s.itemDates}
                    placeholder="Dates"
                  />
                </div>
                <div className={`${s.itemSubtitle} mb-2`}>
                  <EditableText
                    value={exp.company}
                    onChange={(v) => updateExperience(idx, 'company', v)}
                    placeholder="Company Name"
                  />
                </div>

                {exp.bullets && exp.bullets.length > 0 && (
                  <ul className={s.bullets}>
                    {exp.bullets.map((bullet, bIdx) => (
                      <li key={bIdx} className="group/bullet relative pr-6">
                        <EditableText
                          value={bullet}
                          onChange={(v) => updateExperienceBullet(idx, bIdx, v)}
                          className={s.bulletItem}
                          placeholder="Achievement..."
                          multiline
                        />
                        <button
                          onClick={() => deleteExperienceBullet(idx, bIdx)}
                          className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover/bullet:opacity-100 text-red-500 hover:text-red-600 transition-all"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ─── EDUCATION SECTION ──────────────────────────────────────────── */}
        <div className="group/section relative" style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
          <div className="flex items-center justify-between">
            <h2 className={s.sectionHeader}>Education</h2>
            <button
              onClick={addEducation}
              className="opacity-0 group-hover/section:opacity-100 flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 transition-all font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Education
            </button>
          </div>

          <div className="space-y-3">
            {json.education.map((edu, idx) => (
              <div key={idx} className="group/item relative hover:bg-slate-50/50 p-2 rounded-lg transition-all">
                {/* Float Controls */}
                <div className="absolute -left-12 top-2 hidden group-hover/item:flex flex-col items-center gap-1 bg-surface-card border border-surface-border p-1 rounded-lg shadow-lg z-10 text-white">
                  <button onClick={() => moveEducation(idx, 'up')} disabled={idx === 0} className="p-1 hover:text-brand-400 disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => moveEducation(idx, 'down')} disabled={idx === json.education.length - 1} className="p-1 hover:text-brand-400 disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteEducation(idx)} className="p-1 hover:text-red-400 text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex justify-between items-baseline mb-0.5">
                  <EditableText
                    value={edu.degree}
                    onChange={(v) => updateEducation(idx, 'degree', v)}
                    className={s.itemTitle}
                    placeholder="Degree Name"
                  />
                  <EditableText
                    value={edu.dates}
                    onChange={(v) => updateEducation(idx, 'dates', v)}
                    className={s.itemDates}
                    placeholder="Dates"
                  />
                </div>
                <div className={s.itemSubtitle}>
                  <EditableText
                    value={edu.institution}
                    onChange={(v) => updateEducation(idx, 'institution', v)}
                    placeholder="Institution"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ─── PROJECTS SECTION ───────────────────────────────────────────── */}
        {json.projects && (
          <div className="group/section relative animate-fade-in" style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
            <div className="flex items-center justify-between">
              <h2 className={s.sectionHeader}>Projects</h2>
              <button
                onClick={addProject}
                className="opacity-0 group-hover/section:opacity-100 flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 transition-all font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>

            <div className="space-y-4">
              {json.projects.map((proj, idx) => (
                <div key={idx} className="group/item relative hover:bg-slate-50/50 p-2 rounded-lg transition-all">
                  {/* Float Controls */}
                  <div className="absolute -left-12 top-2 hidden group-hover/item:flex flex-col items-center gap-1 bg-surface-card border border-surface-border p-1 rounded-lg shadow-lg z-10 text-white">
                    <button onClick={() => moveProject(idx, 'up')} disabled={idx === 0} className="p-1 hover:text-brand-400 disabled:opacity-30">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => moveProject(idx, 'down')} disabled={idx === (json.projects?.length || 1) - 1} className="p-1 hover:text-brand-400 disabled:opacity-30">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => addProjectBullet(idx)} title="Add Bullet" className="p-1 hover:text-brand-400">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => deleteProject(idx)} className="p-1 hover:text-red-400 text-red-500">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex justify-between items-baseline mb-0.5">
                    <EditableText
                      value={proj.title}
                      onChange={(v) => updateProject(idx, 'title', v)}
                      className={s.itemTitle}
                      placeholder="Project Title"
                    />
                    <EditableText
                      value={proj.dates || ''}
                      onChange={(v) => updateProject(idx, 'dates', v)}
                      className={s.itemDates}
                      placeholder="Dates"
                    />
                  </div>
                  <div className={`${s.itemSubtitle} mb-2`}>
                    <EditableText
                      value={proj.role || ''}
                      onChange={(v) => updateProject(idx, 'role', v)}
                      placeholder="Technologies used or Role"
                    />
                  </div>

                  {proj.bullets && proj.bullets.length > 0 && (
                    <ul className={s.bullets}>
                      {proj.bullets.map((bullet, bIdx) => (
                        <li key={bIdx} className="group/bullet relative pr-6">
                          <EditableText
                            value={bullet}
                            onChange={(v) => updateProjectBullet(idx, bIdx, v)}
                            className={s.bulletItem}
                            placeholder="Project feature or result..."
                            multiline
                          />
                          <button
                            onClick={() => deleteProjectBullet(idx, bIdx)}
                            className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover/bullet:opacity-100 text-red-500 hover:text-red-600 transition-all"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── SKILLS SECTION ─────────────────────────────────────────────── */}
        <div style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
          <h2 className={s.sectionHeader}>Skills</h2>
          <EditableText
            value={json.skills.join(', ')}
            onChange={(v) => updateField('skills', v.split(',').map(item => item.trim()).filter(Boolean))}
            className={s.text}
            placeholder="React, TypeScript, Node.js, Python..."
            multiline
            tag="div"
          />
        </div>

        {/* ─── CERTIFICATIONS SECTION ──────────────────────────────────────── */}
        {(() => {
          const cleanCerts = (json.certifications || []).filter(v => v && v.trim() && !PLACEHOLDERS.has(v.trim().toLowerCase()));
          if (!cleanCerts.length) return null;
          return (
            <div className="group/section relative animate-fade-in text-left" style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
              <div className="flex items-center justify-between">
                <h2 className={s.sectionHeader}>Certifications</h2>
                <button
                  onClick={() => updateField('certifications', [...(json.certifications || []), 'New Certification Details'])}
                  className="opacity-0 group-hover/section:opacity-100 flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 transition-all font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Certification
                </button>
              </div>
              <ul className={s.bullets}>
                {cleanCerts.map((cert, idx) => (
                  <li key={idx} className="group/bullet relative pr-6">
                    <EditableText
                      value={cert}
                      onChange={(v) => {
                        const list = [...(json.certifications || [])];
                        list[idx] = v;
                        updateField('certifications', list);
                      }}
                      className={s.bulletItem}
                      placeholder="AWS Certified Developer, Scrum Master..."
                    />
                    <button
                      onClick={() => {
                        const list = (json.certifications || []).filter((_, i) => i !== idx);
                        updateField('certifications', list.length ? list : undefined);
                      }}
                      className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover/bullet:opacity-100 text-red-500 hover:text-red-600 transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })()}

        {/* ─── LANGUAGES SECTION ──────────────────────────────────────────── */}
        {(() => {
          const cleanLangs = (json.languages || []).filter(v => v && v.trim() && !PLACEHOLDERS.has(v.trim().toLowerCase()));
          if (!cleanLangs.length) return null;
          return (
            <div className="animate-fade-in" style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
              <h2 className={s.sectionHeader}>Languages</h2>
              <EditableText
                value={cleanLangs.join(', ')}
                onChange={(v) => updateField('languages', v.split(',').map(item => item.trim()).filter(Boolean))}
                className={s.text}
                placeholder="English (Native), French (Fluent)..."
                multiline
                tag="div"
              />
            </div>
          );
        })()}

        {/* ─── CUSTOM SECTIONS ────────────────────────────────────────────── */}
        {json.customSections && json.customSections.map((sec) => (
          <div key={sec.id} className="group/section relative animate-fade-in text-left" style={{ marginBottom: `${resumeStyle.sectionSpacing || 24}px` }}>
            <div className="flex items-center justify-between">
              {/* Editable Section Title */}
              <div className="flex-1 mr-4">
                <EditableText
                  value={sec.title}
                  onChange={(v) => updateCustomSectionTitle(sec.id, v)}
                  className={s.sectionHeader}
                  placeholder="Section Title"
                />
              </div>
              <div className="opacity-0 group-hover/section:opacity-100 flex items-center gap-2">
                <button
                  onClick={() => addCustomItem(sec.id)}
                  className="flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 transition-all font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Item
                </button>
                <button
                  onClick={() => deleteCustomSection(sec.id)}
                  className="flex items-center gap-1 text-xs text-red-500 hover:text-red-600 transition-all font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Section
                </button>
              </div>
            </div>

            {/* Render Custom Section Content based on Type */}
            {sec.type === 'text' && (
              <div className="space-y-2">
                {sec.items.map((item, itemIdx) => (
                  <div key={item.id} className="group/item relative">
                    <EditableText
                      value={item.text || ''}
                      onChange={(v) => updateCustomItemField(sec.id, itemIdx, 'text', v)}
                      className={s.text}
                      placeholder="Write your custom section paragraphs here..."
                      multiline
                      tag="div"
                    />
                  </div>
                ))}
              </div>
            )}

            {sec.type === 'bullets' && (
              <ul className={s.bullets}>
                {sec.items.map((item, itemIdx) => (
                  <li key={item.id} className="group/bullet relative pr-6">
                    {/* Controls */}
                    <div className="absolute -left-12 top-0 hidden group-hover/bullet:flex items-center gap-1 bg-surface-card border border-surface-border p-1 rounded shadow text-white z-10">
                      <button onClick={() => moveCustomItem(sec.id, itemIdx, 'up')} disabled={itemIdx === 0} className="p-0.5 disabled:opacity-30">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button onClick={() => moveCustomItem(sec.id, itemIdx, 'down')} disabled={itemIdx === sec.items.length - 1} className="p-0.5 disabled:opacity-30">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>

                    <EditableText
                      value={item.title || ''}
                      onChange={(v) => updateCustomItemField(sec.id, itemIdx, 'title', v)}
                      className={s.bulletItem}
                      placeholder="Bullet point..."
                    />

                    <button
                      onClick={() => deleteCustomItem(sec.id, itemIdx)}
                      className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover/bullet:opacity-100 text-red-500 hover:text-red-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {sec.type === 'items' && (
              <div className="space-y-4">
                {sec.items.map((item, itemIdx) => (
                  <div key={item.id} className="group/item relative hover:bg-slate-50/50 p-2 rounded-lg transition-all">
                    {/* Controls */}
                    <div className="absolute -left-12 top-2 hidden group-hover/item:flex flex-col items-center gap-1 bg-surface-card border border-surface-border p-1 rounded-lg shadow-lg z-10 text-white">
                      <button onClick={() => moveCustomItem(sec.id, itemIdx, 'up')} disabled={itemIdx === 0} className="p-1 hover:text-brand-400 disabled:opacity-30">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => moveCustomItem(sec.id, itemIdx, 'down')} disabled={itemIdx === sec.items.length - 1} className="p-1 hover:text-brand-400 disabled:opacity-30">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => addCustomItemBullet(sec.id, itemIdx)} className="p-1 hover:text-brand-400" title="Add Bullet">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deleteCustomItem(sec.id, itemIdx)} className="p-1 hover:text-red-400 text-red-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex justify-between items-baseline mb-0.5">
                      <EditableText
                        value={item.title || ''}
                        onChange={(v) => updateCustomItemField(sec.id, itemIdx, 'title', v)}
                        className={s.itemTitle}
                        placeholder="Entry Title"
                      />
                      <EditableText
                        value={item.dates || ''}
                        onChange={(v) => updateCustomItemField(sec.id, itemIdx, 'dates', v)}
                        className={s.itemDates}
                        placeholder="Dates"
                      />
                    </div>
                    <div className={`${s.itemSubtitle} mb-2`}>
                      <EditableText
                        value={item.subtitle || ''}
                        onChange={(v) => updateCustomItemField(sec.id, itemIdx, 'subtitle', v)}
                        placeholder="Subtitle/Organization"
                      />
                    </div>

                    {item.text && (
                      <EditableText
                        value={item.text}
                        onChange={(v) => updateCustomItemField(sec.id, itemIdx, 'text', v)}
                        className={s.text}
                        placeholder="Write details..."
                        multiline
                        tag="div"
                      />
                    )}

                    {item.bullets && item.bullets.length > 0 && (
                      <ul className={s.bullets}>
                        {item.bullets.map((bullet, bIdx) => (
                          <li key={bIdx} className="group/bullet relative pr-6">
                            <EditableText
                              value={bullet}
                              onChange={(v) => updateCustomItemBullet(sec.id, itemIdx, bIdx, v)}
                              className={s.bulletItem}
                              placeholder="Detail highlight..."
                              multiline
                            />
                            <button
                              onClick={() => deleteCustomItemBullet(sec.id, itemIdx, bIdx)}
                              className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover/bullet:opacity-100 text-red-500 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ─── ADD NEW SECTION PANEL ────────────────────────────────────────── */}
      <div className="max-w-[850px] mx-auto mt-6 p-4 bg-surface-card border border-surface-border rounded-xl flex items-center justify-between text-white z-20 relative">
        <div className="flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-brand-400" />
          <div>
            <h3 className="text-xs font-bold text-gray-200">Expand Your CV</h3>
            <p className="text-[10px] text-gray-500">Add standard resume sections or create custom ones connected to LaTeX.</p>
          </div>
        </div>

        <div className="relative">
           <button
             onClick={() => setShowAddSectionMenu(!showAddSectionMenu)}
             className="btn-primary py-2 px-4 text-xs flex items-center gap-1 bg-gradient-brand hover:shadow-lg transition-all"
             title="Add new sections to your CV"
           >
             <Plus className="w-3.5 h-3.5" /> Add Section
           </button>

           {showAddSectionMenu && (
             <div className="absolute right-0 bottom-10 w-56 bg-surface-card border border-surface-border rounded-lg shadow-xl py-1 z-30 animate-fade-in text-gray-300">
               <div className="px-3 py-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-surface-border">
                 Standard Sections
               </div>
               {!json.projects && (
                 <button
                   onClick={() => { updateField('projects', []); setShowAddSectionMenu(false); }}
                   className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
                 >
                   📁 Projects
                 </button>
               )}
               {!json.certifications && (
                 <button
                   onClick={() => { updateField('certifications', []); setShowAddSectionMenu(false); }}
                   className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
                 >
                   🏆 Certifications
                 </button>
               )}
               {!json.languages && (
                 <button
                   onClick={() => { updateField('languages', []); setShowAddSectionMenu(false); }}
                   className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
                 >
                   🌐 Languages
                 </button>
               )}
               {!json.customSections || !json.customSections.some(sec => sec.title === 'References') && (
                 <button
                   onClick={() => { addCustomSection('items', 'References'); setShowAddSectionMenu(false); }}
                   className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
                 >
                   📄 References
                 </button>
               )}
               {!json.customSections || !json.customSections.some(sec => sec.title === 'Publications') && (
                 <button
                   onClick={() => { addCustomSection('items', 'Publications'); setShowAddSectionMenu(false); }}
                   className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
                 >
                   📚 Publications
                 </button>
               )}
               {!json.customSections || !json.customSections.some(sec => sec.title === 'Volunteer Work') && (
                 <button
                   onClick={() => { addCustomSection('items', 'Volunteer Work'); setShowAddSectionMenu(false); }}
                   className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
                 >
                   🤝 Volunteer Work
                 </button>
               )}
               
               <div className="px-3 py-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-l-0 border-r-0 border-surface-border mt-1">
                 Custom Section Type
               </div>
               <button
                 onClick={() => { addCustomSection('text', 'Awards & Honors'); setShowAddSectionMenu(false); }}
                 className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
               >
                 📝 Text Section (Summary/Awards)
               </button>
               <button
                 onClick={() => { addCustomSection('bullets', 'Custom List'); setShowAddSectionMenu(false); }}
                 className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
               >
                 ✓ Bullets Section (List of details)
               </button>
               <button
                 onClick={() => { addCustomSection('items', 'Work & Volunteering'); setShowAddSectionMenu(false); }}
                 className="w-full text-left px-3 py-2 text-xs hover:bg-surface-hover hover:text-brand-400 flex items-center gap-2"
               >
                 💼 Items Section (Title, Subtitle, Dates, Bullets)
               </button>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
