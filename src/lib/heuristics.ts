import { HeuristicIssue } from '@/store/useStore';

export function runHeuristicChecks(text: string): HeuristicIssue[] {
  const issues: HeuristicIssue[] = [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Word count
  if (wordCount < 300) {
    issues.push({ type: 'warning', message: `Resume is very short (${wordCount} words). Aim for at least 300.` });
  } else if (wordCount > 1200) {
    issues.push({ type: 'warning', message: `Resume is very long (${wordCount} words). Consider trimming to under 1200.` });
  }

  // Required sections
  const lc = text.toLowerCase();
  const required = ['summary', 'experience', 'education', 'skills'];
  for (const section of required) {
    if (!lc.includes(section)) {
      issues.push({ type: 'error', message: `Missing required section: "${section}"` });
    }
  }

  // Bullet counts: scan for lines starting with common bullet indicators
  const bulletLines = text.split('\n').filter((l) => /^\s*[•\-\*\\item]/.test(l));
  if (bulletLines.length === 0) {
    issues.push({ type: 'warning', message: 'No bullet points detected. Use bullet points for experience entries.' });
  }
  if (bulletLines.length > 40) {
    issues.push({ type: 'warning', message: `Too many bullet points (${bulletLines.length}). Keep each section to ≤8 bullets.` });
  }

  // Repeated phrases (3+ words, appears > 3×)
  const phrases: Record<string, number> = {};
  const tokens = text.toLowerCase().split(/\s+/);
  for (let i = 0; i < tokens.length - 2; i++) {
    const phrase = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`;
    if (/^[a-z]/.test(phrase)) {
      phrases[phrase] = (phrases[phrase] ?? 0) + 1;
    }
  }
  const repeated = Object.entries(phrases)
    .filter(([, count]) => count > 3)
    .map(([phrase]) => phrase);
  if (repeated.length > 0) {
    issues.push({
      type: 'warning',
      message: `Repeated phrases detected (>3×): ${repeated.slice(0, 3).map((p) => `"${p}"`).join(', ')}`,
    });
  }

  return issues;
}

export function computeOverallQualityScore(
  atsScore: number,
  layoutScore: number,
  keywordMatch: number,
  heuristicIssueCount: number
): number {
  const heuristicPenalty = Math.min(heuristicIssueCount * 5, 30);
  const raw = atsScore * 0.35 + layoutScore * 0.35 + keywordMatch * 0.30 - heuristicPenalty;
  return Math.max(0, Math.min(100, Math.round(raw)));
}
