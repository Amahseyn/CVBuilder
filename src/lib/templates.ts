import { TemplateId } from '@/store/useStore';

export const TEMPLATES: Record<TemplateId, { label: string; description: string; color: string }> = {
  modern: {
    label: 'Modern',
    description: 'Clean two-column with accent bar',
    color: 'from-brand-500 to-violet-600',
  },
  classic: {
    label: 'Classic',
    description: 'Traditional single-column serif',
    color: 'from-amber-500 to-orange-600',
  },
  minimal: {
    label: 'Minimal',
    description: 'Ultra-clean whitespace-first',
    color: 'from-teal-500 to-emerald-600',
  },
  academic: {
    label: 'Academic',
    description: 'CV format with publications',
    color: 'from-rose-500 to-pink-600',
  },
  creative: {
    label: 'Creative',
    description: 'Bold headers & colour blocks',
    color: 'from-fuchsia-500 to-purple-600',
  },
};

export const TEMPLATE_LATEX: Record<TemplateId, string> = {
  modern: `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=0.75in]{geometry}
\\usepackage{xcolor}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage{hyperref}
\\usepackage{fontawesome5}
\\definecolor{accent}{RGB}{92,106,242}
\\titleformat{\\section}{\\large\\bfseries\\color{accent}}{}{0em}{}[\\color{accent}\\titlerule]
\\setlist[itemize]{noitemsep, topsep=2pt, leftmargin=*}
\\pagestyle{empty}
\\begin{document}
% NAME & CONTACT
% \\textbf{\\Huge Name}\\\\
% SECTION CONTENT HERE
\\end{document}`,

  classic: `\\documentclass[12pt,letterpaper]{article}
\\usepackage[margin=1in]{geometry}
\\usepackage{times}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\titleformat{\\section}{\\large\\scshape}{}{0em}{}[\\hrule]
\\setlist[itemize]{noitemsep, topsep=2pt}
\\pagestyle{empty}
\\begin{document}
% NAME & CONTACT
% SECTION CONTENT HERE
\\end{document}`,

  minimal: `\\documentclass[10pt,a4paper]{article}
\\usepackage[margin=0.6in]{geometry}
\\usepackage{enumitem}
\\usepackage{parskip}
\\renewcommand{\\familydefault}{\\sfdefault}
\\pagestyle{empty}
\\begin{document}
% NAME & CONTACT
% SECTION CONTENT HERE
\\end{document}`,

  academic: `\\documentclass[11pt,letterpaper]{article}
\\usepackage[margin=1in]{geometry}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage{biblatex}
\\titleformat{\\section}{\\large\\bfseries}{}{0em}{}[\\hrule\\vspace{2pt}]
\\pagestyle{empty}
\\begin{document}
% NAME & CONTACT
% SECTION CONTENT HERE
\\end{document}`,

  creative: `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=0.7in]{geometry}
\\usepackage{xcolor}
\\usepackage{graphicx}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\definecolor{primary}{RGB}{200,50,180}
\\definecolor{secondary}{RGB}{60,20,120}
\\pagecolor{white}
\\titleformat{\\section}{\\large\\bfseries\\color{primary}}{}{0em}{}
\\pagestyle{empty}
\\begin{document}
% NAME & CONTACT
% SECTION CONTENT HERE
\\end{document}`,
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
