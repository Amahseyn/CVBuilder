export const PLACEHOLDERS = new Set([
  'n/a', 'na', 'null', 'tbd', 'unknown', 'none', 'not specified',
]);

export const sanitizeDate = (d: string | null | undefined): string => {
  if (!d) return '';
  const t = d.trim();
  if (PLACEHOLDERS.has(t.toLowerCase())) return '';
  if (t.toLowerCase() === 'present only') return '';
  return t;
};

export const sanitizeArray = <T extends string>(arr: T[] | null | undefined): T[] => {
  if (!arr) return [];
  return arr.filter(v => {
    if (!v || !v.trim()) return false;
    return !PLACEHOLDERS.has(v.trim().toLowerCase());
  });
};

export const formatContextLength = (n?: number): string => {
  if (!n) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
};

export const formatPrice = (val: string | number | null | undefined): string => {
  if (val === null || val === undefined) return '—';
  const n = parseFloat(String(val));
  if (isNaN(n)) return '—';
  if (n === 0) return 'Free';
  return `$${(n * 1_000_000).toFixed(2)}/1M`;
};

export const classifyModel = (pricing?: { prompt: string | number | null; completion: string | number | null }): 'free' | 'paid' | 'unknown' => {
  if (!pricing) return 'unknown';
  const p = parseFloat(String(pricing.prompt ?? ''));
  const c = parseFloat(String(pricing.completion ?? ''));
  if (isNaN(p) || isNaN(c)) return 'unknown';
  return p === 0 && c === 0 ? 'free' : 'paid';
};

export const MODEL_CLASS_COLORS: Record<string, string> = {
  free: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
  paid: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
  unknown: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
};

export const STATUS_COLORS: Record<string, string> = {
  Draft: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  Applied: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  Interviewing: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  Offer: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  Rejected: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export const RECOMMENDED_MODELS = [
  'anthropic/claude-3.5-sonnet',
  'anthropic/claude-3-haiku',
  'openai/gpt-4o',
  'openai/gpt-4o-mini',
  'google/gemini-pro-1.5',
  'mistralai/mistral-7b-instruct',
  'meta-llama/llama-3.1-70b-instruct',
  'mistralai/mixtral-8x7b-instruct',
];
