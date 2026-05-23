import { GenerationResult, OpenRouterModel, QualityReport, TemplateId } from '@/store/useStore';
import { TEMPLATE_LATEX } from './templates';

const BASE_URL = 'https://openrouter.ai/api/v1';

// ─── Fetch models ───────────────────────────────────────────────────────────
export async function fetchModels(): Promise<OpenRouterModel[]> {
  const res = await fetch(`${BASE_URL}/models`, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Failed to fetch models: ${res.status}`);
  const data = await res.json();
  return (data.data as OpenRouterModel[]) ?? [];
}

// ─── Shared chat completion ──────────────────────────────────────────────────
async function chatCompletion(
  apiKey: string,
  modelId: string,
  messages: { role: string; content: string }[],
  temperature = 0.2
): Promise<string> {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://cvbuilder.app',
      'X-Title': 'AI Resume Engineer',
    },
    body: JSON.stringify({
      model: modelId,
      messages,
      temperature,
      max_tokens: 8192,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// ─── Strip markdown fences ───────────────────────────────────────────────────
function stripFences(raw: string): string {
  return raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim();
}

// ─── Generate resume ─────────────────────────────────────────────────────────
export async function generateResume(
  apiKey: string,
  model: OpenRouterModel,
  isGeneralAnalysis: boolean,
  jobDesc: string,
  candidateInfo: string,
  template: TemplateId,
  extraInstructions: string
): Promise<GenerationResult> {
  const latexBase = TEMPLATE_LATEX[template];

  const systemPrompt = `You are an expert ATS resume engineer. 
RULES:
- Never invent jobs, dates, or credentials not present in the candidate input.
- Improve wording, formatting, and keyword alignment only.
- Return ONLY valid JSON — no markdown fences, no extra text.

Required JSON schema:
{
  "ats_score": <0-100>,
  "keyword_match": <0-100>,
  "missing_keywords": ["string"],
  "matched_keywords": ["string"],
  "resume_json": {
    "name": "string",
    "contact": { "email": "string", "phone": "string", "linkedin": "string", "location": "string" },
    "summary": "string",
    "experience": [{ "company": "string", "role": "string", "dates": "string", "bullets": ["string"] }],
    "education": [{ "institution": "string", "degree": "string", "dates": "string" }],
    "skills": ["string"]
  },
  "resume_html": "<html string with full inline-styled resume>",
  "resume_latex": "full .tex file using ${template} template style: ${latexBase.substring(0, 200)}...",
  "cover_letter": "string",
  "quality_report": {
    "layout_score": <0-100>,
    "spacing_issues": ["string"],
    "ats_issues": ["string"],
    "recommendations": ["string"]
  }
}`;

  const userPrompt = isGeneralAnalysis
    ? `Perform a GENERAL CV ANALYSIS and Optimization. Optimize the CV for broad industry best practices without a specific job target.

CANDIDATE INFO:
${candidateInfo}

SELECTED TEMPLATE: ${template}
${extraInstructions ? `\nADDITIONAL INSTRUCTIONS:\n${extraInstructions}` : ''}

Generate the complete resume JSON now.`
    : `JOB DESCRIPTION:
${jobDesc}

CANDIDATE INFO:
${candidateInfo}

SELECTED TEMPLATE: ${template}
${extraInstructions ? `\nADDITIONAL INSTRUCTIONS:\n${extraInstructions}` : ''}

Generate the complete resume JSON now.`;

  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ]);

  const cleaned = stripFences(raw);

  let parsed: Omit<GenerationResult, 'id' | 'timestamp'>;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(
      `AI response was not valid JSON.\n\nRAW RESPONSE:\n${raw.substring(0, 2000)}`
    );
  }

  return {
    ...parsed,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
}

// ─── Convert PDF text → LaTeX ────────────────────────────────────────────────
export async function convertPdfToLatex(
  apiKey: string,
  model: OpenRouterModel,
  pdfText: string,
  template: TemplateId
): Promise<{ latex: string; resumeJson: GenerationResult['resume_json'] | null }> {
  const prompt = `Convert this resume text into clean LaTeX using the ${template} template.
Detect and preserve: name, contact, summary, experience (company/role/dates/bullets), education, skills, certifications.
Return a JSON object with keys "latex" (full .tex file) and "resume_json" (same schema as before).
Return ONLY valid JSON — no markdown fences.

RESUME TEXT:
${pdfText}`;

  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  const cleaned = stripFences(raw);
  try {
    const data = JSON.parse(cleaned);
    return { latex: data.latex ?? cleaned, resumeJson: data.resume_json ?? null };
  } catch {
    // fallback: treat whole response as raw latex
    return { latex: raw, resumeJson: null };
  }
}

// ─── Quality AI check ────────────────────────────────────────────────────────
export async function runQualityCheck(
  apiKey: string,
  model: OpenRouterModel,
  latexOrHtml: string
): Promise<QualityReport> {
  const prompt = `Review this resume for: spacing issues, font inconsistency, ATS readability, keyword density, overlong sections.
Return ONLY valid JSON (no fences):
{ "layout_score": <0-100>, "spacing_issues": ["string"], "ats_issues": ["string"], "recommendations": ["string"] }

RESUME CONTENT:
${latexOrHtml.substring(0, 6000)}`;

  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  const cleaned = stripFences(raw);
  try {
    return JSON.parse(cleaned) as QualityReport;
  } catch {
    return {
      layout_score: 50,
      spacing_issues: ['Could not parse AI response'],
      ats_issues: [],
      recommendations: [],
    };
  }
}

// ─── Auto-fix resume ─────────────────────────────────────────────────────────
export async function autoFixResume(
  apiKey: string,
  model: OpenRouterModel,
  latex: string,
  issues: string[]
): Promise<string> {
  const prompt = `Fix the following issues in this LaTeX resume and return ONLY the corrected full .tex file content (no JSON, no markdown fences):

ISSUES TO FIX:
${issues.join('\n')}

ORIGINAL LATEX:
${latex}`;

  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  // Strip any accidental fences
  return raw.replace(/^```(?:latex|tex)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
}

// ─── Inline rewrite ────────────────────────────────────────────────────────────
export async function rewriteText(
  apiKey: string,
  model: OpenRouterModel,
  text: string,
  context: string
): Promise<string> {
  const prompt = `Improve and professionalize the following text from a resume. Keep it concise, action-oriented, and ATS-friendly. Return ONLY the improved text, without any quotes, preambles, or markdown formatting.

CONTEXT (for reference only):
${context.substring(0, 1000)}

TEXT TO IMPROVE:
${text}`;

  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  return stripFences(raw);
}
