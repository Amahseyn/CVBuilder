import { GenerationResult, OpenRouterModel, QualityReport, StandaloneAnalysis } from '@/store/useStore';
import { DEFAULT_LATEX_BASE } from './templates';
import { jsonrepair } from 'jsonrepair';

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
  console.log(`[Frontend - OpenRouter] Sending chat completion request to model: ${modelId}`);
  const reqStart = Date.now();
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
      max_tokens: 16000,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[Frontend - OpenRouter] Chat completion failed with status ${res.status}: ${errText}`);
    if (res.status === 429) {
      try {
        const parsed = JSON.parse(errText);
        const msg = parsed?.error?.metadata?.raw || parsed?.error?.message;
        if (msg) {
          throw new Error(`Rate Limited: ${msg}\n\nPlease select a different AI model from the Model Hub and try again.`);
        }
      } catch (e) {
        if (e instanceof Error && e.message.startsWith('Rate Limited')) throw e;
      }
      throw new Error('Rate Limited (429): The selected model is currently overloaded. Please select a different AI model from the Model Hub and try again.');
    }
    throw new Error(`OpenRouter error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const duration = Date.now() - reqStart;
  console.log(`[Frontend - OpenRouter] Chat completion successful (took ${duration}ms)`);
  return data.choices?.[0]?.message?.content ?? '';
}

// ─── Strip markdown fences ───────────────────────────────────────────────────
function stripFences(raw: string, isJson: boolean = true): string {
  let cleaned = raw.trim();

  // Try to match a complete fenced block first
  const completeFence = cleaned.match(/```(?:json|latex|tex|html|text)?\s*([\s\S]*?)\s*```/i);
  if (completeFence) {
    cleaned = completeFence[1];
  } else {
    // Handle unclosed/truncated fences: strip the opening fence if present
    cleaned = cleaned.replace(/^```(?:json|latex|tex|html|text)?\s*/i, '');
  }

  if (isJson) {
    const firstBrace = cleaned.indexOf('{');
    if (firstBrace !== -1) {
      cleaned = cleaned.substring(firstBrace);
    }
  }

  return cleaned.trim();
}

// ─── Generate resume ─────────────────────────────────────────────────────────
export async function generateResume(
  apiKey: string,
  model: OpenRouterModel,
  isGeneralAnalysis: boolean,
  jobDesc: string,
  candidateInfo: string,
  _template: string,
  extraInstructions: string
): Promise<GenerationResult> {
  const latexBase = DEFAULT_LATEX_BASE;

  const systemPrompt = `You are an elite ATS resume engineer and professional career coach with 15+ years of experience crafting high-impact resumes for top-tier tech companies.

Your task is to transform the candidate's raw information into a polished, professional resume that:
1. Passes ATS filters with precise keyword alignment to the job description (or industry best practices).
2. Reads as compelling, concise, and human — every bullet point starts with a strong past-tense action verb.
3. Quantifies impact wherever possible (percentages, dollar figures, scale, latency, accuracy).
4. Maintains 100% factual accuracy — NEVER invent jobs, companies, degrees, dates, or metrics not present in the input.
5. Improves phrasing, grammar, and professional tone without changing the substance.

CRITICAL RULES:
- Dates: If a date is present in the input, use it exactly. If a start date exists but no end date, write "Present". If NO dates are present at all for an entry, use an empty string "" — NEVER write "null", "N/A", "n/a", "Unknown", or "TBD".
- Summary: Write a 2–3 sentence executive summary that is specific, metric-rich, and tailored to the role/industry. Avoid clichés like "passionate" or "hard-working".
- Bullet points: Each bullet must begin with a strong past-tense action verb (Architected, Engineered, Designed, Reduced, Increased, Delivered, etc.) and ideally include a quantified result.
- Skills: List as individual, recognisable technology/skill names separated by commas (no categories).
- Certifications / Languages: Include only those explicitly mentioned in the candidate input.
- Do NOT include placeholder sections — only output sections that have real content.
- Return ONLY valid JSON — absolutely no markdown fences, code blocks, or extra text outside the JSON.

Required JSON schema (return exactly this structure):
{
  "ats_score": <integer 0-100>,
  "keyword_match": <integer 0-100>,
  "missing_keywords": ["string"],
  "matched_keywords": ["string"],
  "resume_json": {
    "name": "Full Name",
    "contact": {
      "email": "string or empty string",
      "phone": "string or empty string",
      "linkedin": "string or empty string",
      "location": "string or empty string"
    },
    "summary": "2-3 sentence professional executive summary",
    "experience": [
      {
        "company": "Company Name",
        "role": "Job Title",
        "dates": "Mon YYYY – Mon YYYY  (or  YYYY – Present  or  empty string if unknown)",
        "bullets": ["Action-verb led bullet with quantified result"]
      }
    ],
    "education": [
      {
        "institution": "University Name",
        "degree": "Degree, Field",
        "dates": "YYYY – YYYY  (or empty string if unknown)"
      }
    ],
    "skills": ["Skill1", "Skill2"],
    "projects": [
      {
        "title": "Project Name",
        "role": "Your role (or empty string)",
        "dates": "YYYY – YYYY  (or empty string if unknown)",
        "bullets": ["What you built, technologies used, and impact"]
      }
    ],
    "certifications": ["Certification name and issuer if known"],
    "languages": ["Language (Proficiency level)"],
    "customSections": [
      {
        "id": "unique-id",
        "title": "Section Title",
        "type": "text | bullets | items",
        "items": [
          {
            "id": "unique-id",
            "title": "string or empty string",
            "subtitle": "string or empty string",
            "dates": "string or empty string",
            "bullets": ["string"],
            "text": "string or empty string"
          }
        ]
      }
    ]
  },
  "resume_html": "<full inline-styled HTML resume>",
  "resume_latex": "full .tex LaTeX file",
  "cover_letter": "optional tailored cover letter — leave as empty string if not applicable",
  "quality_report": {
    "layout_score": <integer 0-100>,
    "spacing_issues": ["string"],
    "ats_issues": ["string"],
    "recommendations": ["string"]
  }
}`;

  const userPrompt = isGeneralAnalysis
    ? `TASK: Perform a comprehensive CV optimisation for broad industry best practices.

ANALYSIS FOCUS:
- Identify and highlight the candidate's most marketable skills and achievements.
- Ensure every experience entry has strong action verbs and quantified impact.
- Write a compelling, tailored professional summary based on the candidate's actual background.
- Surface any missing sections or content gaps.
- Produce a complete, professional resume that the candidate can confidently send to employers.

CANDIDATE INFORMATION:
${candidateInfo}

${extraInstructions ? `\nADDITIONAL INSTRUCTIONS:\n${extraInstructions}` : ''}

Now generate the complete, polished resume JSON. Remember: empty string for any unknown date — never null or N/A.`
    : `TASK: Tailor this candidate's resume for the specific job description below, maximising ATS keyword alignment while keeping all content factually accurate.

ANALYSIS FOCUS:
- Extract and match every relevant keyword, technology, and skill from the job description.
- Rephrase experience bullets to mirror the language and priorities of the job posting.
- Write a targeted professional summary that immediately speaks to the hiring manager's needs.
- Flag any critical requirements the candidate is missing.
- Produce a complete, polished resume ready to submit.

JOB DESCRIPTION:
${jobDesc}

CANDIDATE INFORMATION:
${candidateInfo}

${extraInstructions ? `\nADDITIONAL INSTRUCTIONS:\n${extraInstructions}` : ''}

Now generate the complete, polished resume JSON. Remember: empty string for any unknown date — never null or N/A.`;


  console.log(`[Frontend - OpenRouter] Generating resume using model ${model.id}`);  
  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ]);

  console.log(`[Frontend - OpenRouter] Stripping fences from generated resume`);
  const cleaned = stripFences(raw, true);

  let parsed: Omit<GenerationResult, 'id' | 'timestamp'>;
  try {
    parsed = JSON.parse(cleaned);
    console.log(`[Frontend - OpenRouter] Successfully parsed generated resume JSON`);
  } catch {
    console.warn(`[Frontend - OpenRouter] Failed to parse JSON, attempting repair`);
    try {
      const repaired = jsonrepair(cleaned);
      parsed = JSON.parse(repaired);
      console.log(`[Frontend - OpenRouter] Successfully parsed generated resume JSON after repair`);
    } catch (repairError) {
      console.error(`[Frontend - OpenRouter] Failed to parse generated resume JSON. Raw: ${raw.substring(0, 200)}...`);
      throw new Error(
        `AI response was not valid JSON.\n\nRAW RESPONSE:\n${raw.substring(0, 2000)}`
      );
    }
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
  _template?: string
): Promise<{ latex: string; resumeJson: GenerationResult['resume_json'] | null }> {
  const prompt = `Convert this resume text into clean LaTeX.
Detect and preserve: name, contact, summary, experience (company/role/dates/bullets), education, skills, certifications.
Return a JSON object with keys "latex" (full .tex file) and "resume_json" (same schema as before).
Return ONLY valid JSON — no markdown fences.

RESUME TEXT:
${pdfText}`;

  console.log(`[Frontend - OpenRouter] Converting PDF to LaTeX using model ${model.id}`);
  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  const cleaned = stripFences(raw, true);
  try {
    const data = JSON.parse(cleaned);
    console.log(`[Frontend - OpenRouter] PDF to LaTeX conversion parsed successfully`);
    return { latex: data.latex ?? cleaned, resumeJson: data.resume_json ?? null };
  } catch {
    console.warn(`[Frontend - OpenRouter] PDF to LaTeX conversion failed normal parse, attempting repair`);
    try {
      const repaired = jsonrepair(cleaned);
      const data = JSON.parse(repaired);
      console.log(`[Frontend - OpenRouter] PDF to LaTeX conversion parsed successfully after repair`);
      return { latex: data.latex ?? cleaned, resumeJson: data.resume_json ?? null };
    } catch {
      console.warn(`[Frontend - OpenRouter] PDF to LaTeX conversion fell back to raw string`);
      // fallback: treat whole response as raw latex
      return { latex: raw, resumeJson: null };
    }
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

  console.log(`[Frontend - OpenRouter] Running quality check using model ${model.id}`);
  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  const cleaned = stripFences(raw, true);
  try {
    const parsed = JSON.parse(cleaned) as QualityReport;
    console.log(`[Frontend - OpenRouter] Quality check completed, layout score: ${parsed.layout_score}`);
    return parsed;
  } catch {
    try {
      const repaired = jsonrepair(cleaned);
      const parsed = JSON.parse(repaired) as QualityReport;
      console.log(`[Frontend - OpenRouter] Quality check completed after repair, layout score: ${parsed.layout_score}`);
      return parsed;
    } catch {
      console.warn(`[Frontend - OpenRouter] Quality check response parsing failed`);
      return {
        layout_score: 50,
        spacing_issues: ['Could not parse AI response'],
        ats_issues: [],
        recommendations: [],
      };
    }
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

  console.log(`[Frontend - OpenRouter] Rewriting text snippet using model ${model.id}`);
  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  const result = stripFences(raw, false);
  console.log(`[Frontend - OpenRouter] Text rewritten successfully`);
  return result;
}

export async function analyzeStandaloneCV(
   apiKey: string,
   model: OpenRouterModel,
   cvText: string,
   jobDesc?: string
 ): Promise<StandaloneAnalysis> {
   const jobContext = jobDesc
     ? `Evaluate it strictly against this JOB DESCRIPTION for ATS compatibility. Extract key requirements, skills, and qualifications to check alignment.`
     : 'Evaluate it based on general industry best practices for a modern professional resume/CV.';

   const prompt = `You are an elite ATS consultant and career coach. Perform a deep, critical analysis on the provided CV.

${jobContext}

CRITICAL ANALYSIS CRITERIA:
1. ATS Score (0-100): How well will this pass ATS filters?
2. Overall Feedback: Executive summary of the CV's effectiveness
3. Strengths: What the CV does well (specific, actionable)
4. Weaknesses: Areas needing improvement
5. Missing Keywords: Technologies, skills, or terms that should be included
6. Formatting Issues: ATS-unfriendly formatting, layout problems
7. Action Plan: Concrete steps to improve
8. Skills Gap: For targeted mode, list missing skills/qualifications; for general, list underdeveloped skill areas
9. Section Completeness: Check for name, contact, summary, experience, education, skills
10. Readability Score (0-100): How easy is the CV to scan? Higher = better structure, bullet density, clear sections
11. Quantified Impact Ratio (0-100): Percentage of bullet points with metrics (numbers, percentages, dollar amounts)

Return ONLY valid JSON matching this exact schema:
{
   "ats_score": <integer 0-100>,
   "overall_feedback": "string",
   "strengths": ["string"],
   "weaknesses": ["string"],
   "missing_keywords": ["string"],
   "formatting_issues": ["string"],
   "action_plan": ["string"],
   "skills_gap": ["string"],
   "section_completeness": [{"section": "string", "present": true/false, "feedback": "string"}],
   "readability_score": <integer 0-100>,
   "quantified_impact_ratio": <integer 0-100>
}

CV TEXT TO ANALYZE:
${cvText.substring(0, 8000)}`;

  console.log(`[Frontend - OpenRouter] Analyzing standalone CV using model ${model.id}`);
  const raw = await chatCompletion(apiKey, model.id, [
    { role: 'user', content: prompt },
  ]);

  const cleaned = stripFences(raw, true);
  
  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    console.warn(`[Frontend - OpenRouter] Failed to parse standalone CV JSON, attempting repair`);
    try {
      const repaired = jsonrepair(cleaned);
      parsed = JSON.parse(repaired);
    } catch {
      console.error(`[Frontend - OpenRouter] Failed to parse standalone CV analysis JSON. Raw: ${raw.substring(0, 200)}...`);
      throw new Error(`AI response was not valid JSON.\\n\\nRAW RESPONSE:\\n${raw.substring(0, 1000)}`);
    }
  }

console.log(`[Frontend - OpenRouter] Standalone CV analyzed successfully`);
   // Normalize: ensure all array fields are actually arrays
   const ensureArray = (v: unknown): string[] =>
     Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : [];
   const ensureSectionArray = (v: unknown): { section: string; present: boolean; feedback?: string }[] =>
     Array.isArray(v) ? v : [];
   return {
     ...parsed,
     strengths: ensureArray(parsed.strengths),
     weaknesses: ensureArray(parsed.weaknesses),
     missing_keywords: ensureArray(parsed.missing_keywords),
     formatting_issues: ensureArray(parsed.formatting_issues),
     action_plan: ensureArray(parsed.action_plan),
     skills_gap: ensureArray(parsed.skills_gap),
     section_completeness: ensureSectionArray(parsed.section_completeness),
   } as StandaloneAnalysis;
}
