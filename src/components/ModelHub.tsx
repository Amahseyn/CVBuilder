'use client';

import { useEffect, useState } from 'react';
import { useStore, OpenRouterModel } from '@/store/useStore';
import { fetchModels } from '@/lib/openrouter';
import { RECOMMENDED_MODELS } from '@/lib/templates';
import Fuse from 'fuse.js';
import { Search, Star, ChevronDown, Cpu } from 'lucide-react';

function classifyModel(m: OpenRouterModel): 'free' | 'paid' | 'unknown' {
  if (!m.pricing) return 'unknown';
  const p = parseFloat(String(m.pricing.prompt ?? ''));
  const c = parseFloat(String(m.pricing.completion ?? ''));
  if (isNaN(p) || isNaN(c)) return 'unknown';
  if (p === 0 && c === 0) return 'free';
  return 'paid';
}

function formatPrice(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '—';
  const n = parseFloat(String(val));
  if (isNaN(n)) return '—';
  if (n === 0) return 'Free';
  return `$${(n * 1_000_000).toFixed(2)}/1M`;
}

function formatCtx(n?: number): string {
  if (!n) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

type SortKey = 'price_asc' | 'price_desc' | 'context_desc' | 'name_asc';
type FilterKey = 'all' | 'free' | 'paid';

export default function ModelHub() {
  const { models, setModels, selectedModel, setSelectedModel, apiKey } = useStore();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sort, setSort] = useState<SortKey>('name_asc');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (models.length > 0) return;
    setLoading(true);
    fetchModels()
      .then(setModels)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const fuse = new Fuse(models, {
    keys: ['name', 'id'],
    threshold: 0.35,
  });

  let displayed = search
    ? fuse.search(search).map((r) => r.item)
    : [...models];

  if (filter !== 'all') {
    displayed = displayed.filter((m) => classifyModel(m) === filter);
  }

  displayed.sort((a, b) => {
    const pa = parseFloat(String(a.pricing?.prompt ?? '0')) || 0;
    const pb = parseFloat(String(b.pricing?.prompt ?? '0')) || 0;
    if (sort === 'price_asc') return pa - pb;
    if (sort === 'price_desc') return pb - pa;
    if (sort === 'context_desc') return (b.context_length ?? 0) - (a.context_length ?? 0);
    return a.name.localeCompare(b.name);
  });

  const classColors: Record<string, string> = {
    free: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    paid: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    unknown: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
  };

  return (
    <div className="space-y-3">
      {/* Selected model display */}
      <div>
        <label className="label">AI Model</label>
        <button
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl
                     bg-surface-hover border border-surface-border text-sm
                     hover:border-brand-500/50 transition-colors duration-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Cpu className="w-4 h-4 text-brand-400 shrink-0" />
            <span className="truncate text-gray-200">
              {selectedModel ? selectedModel.name : 'Select a model…'}
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Model drawer */}
      {open && (
        <div className="card p-3 space-y-2.5 animate-slide-up">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
            <input
              className="input pl-8 text-xs"
              placeholder="Search models…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Filter + Sort row */}
          <div className="flex items-center gap-2 flex-wrap">
            {(['all', 'free', 'paid'] as FilterKey[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`chip text-xs capitalize ${
                  filter === f
                    ? 'bg-brand-600/40 text-brand-300 border border-brand-500/40'
                    : 'bg-surface-hover text-gray-500 border border-surface-border hover:text-gray-300'
                }`}
              >
                {f}
              </button>
            ))}
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="ml-auto input w-auto text-xs py-1"
            >
              <option value="name_asc">Name A–Z</option>
              <option value="price_asc">Price ↑</option>
              <option value="price_desc">Price ↓</option>
              <option value="context_desc">Context ↓</option>
            </select>
          </div>

          {/* Model list */}
          {loading && (
            <p className="text-xs text-gray-500 text-center py-4">Fetching models…</p>
          )}
          {error && (
            <p className="text-xs text-red-400 text-center py-2">{error}</p>
          )}
          <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
            {displayed.map((m) => {
              const cls = classifyModel(m);
              const isRec = RECOMMENDED_MODELS.includes(m.id);
              const isSelected = selectedModel?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => { setSelectedModel(m); setOpen(false); }}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-all duration-150 ${
                    isSelected
                      ? 'bg-brand-600/30 border border-brand-500/50'
                      : 'hover:bg-surface-hover border border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-medium text-gray-200 truncate">{m.name}</span>
                        {isRec && (
                          <span className="chip bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] gap-0.5">
                            <Star className="w-2.5 h-2.5" /> Rec
                          </span>
                        )}
                        <span className={`chip text-[10px] ${classColors[cls]}`}>{cls}</span>
                      </div>
                      <div className="flex gap-2 mt-0.5 text-[10px] text-gray-500">
                        <span>ctx {formatCtx(m.context_length)}</span>
                        <span>in {formatPrice(m.pricing?.prompt)}</span>
                        <span>out {formatPrice(m.pricing?.completion)}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
            {!loading && displayed.length === 0 && (
              <p className="text-xs text-gray-500 text-center py-3">No models match</p>
            )}
          </div>
          <p className="text-[10px] text-gray-600 text-center">
            {displayed.length} of {models.length} models
          </p>
        </div>
      )}
    </div>
  );
}
