'use client';

import { useStore, TemplateId } from '@/store/useStore';
import { TEMPLATES } from '@/lib/templates';

export default function TemplatePicker() {
  const { template, setTemplate } = useStore();

  return (
    <div>
      <label className="label">Template</label>
      <div className="grid grid-cols-1 gap-1.5">
        {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
          const t = TEMPLATES[id];
          const isActive = template === id;
          return (
            <button
              key={id}
              onClick={() => setTemplate(id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all duration-200 ${
                isActive
                  ? 'border-brand-500/60 bg-brand-600/20'
                  : 'border-surface-border hover:border-surface-muted hover:bg-surface-hover'
              }`}
            >
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${t.color} shrink-0 flex items-center justify-center`}>
                <span className="text-[10px] font-bold text-white uppercase">{id[0]}</span>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-200">{t.label}</p>
                <p className="text-[10px] text-gray-500">{t.description}</p>
              </div>
              {isActive && (
                <div className="ml-auto w-2 h-2 rounded-full bg-brand-400" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
