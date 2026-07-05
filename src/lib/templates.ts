import { ResumeJson } from '@/store/useStore';
import { sanitizeDate, sanitizeArray } from './utils';

// ─── LaTeX Template ──────────────────────────────────────────────────────────
export const DEFAULT_LATEX_BASE = `\\documentclass[11pt,a4paper]{article}

%----------------------------------------------------------------------------------------
%	PACKAGES
%----------------------------------------------------------------------------------------
\\usepackage[left=0.8in,top=0.8in,right=0.8in,bottom=0.8in]{geometry}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[default]{sourcesanspro}
\\usepackage{xcolor}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage{parskip}

%----------------------------------------------------------------------------------------
%	COLORS & STYLES
%----------------------------------------------------------------------------------------
\\definecolor{titleblue}{HTML}{00199e}
\\definecolor{subtitleblue}{HTML}{2ec1e0}
\\definecolor{darktext}{HTML}{222222}

\\color{darktext}
\\linespread{0.9}
\\setlength{\\parskip}{0.1em}

\\titleformat{\\section}{\\Large\\bfseries\\color{titleblue}}{}{0em}{}
\\titlespacing*{\\section}{0pt}{0.7em}{0.15em}

\\newcommand{\\blueitem}[1]{\\textcolor{subtitleblue}{\\textbf{#1}}}

\\setlist[itemize]{label=\\textbullet, leftmargin=*, noitemsep, topsep=0pt, parsep=0pt}

%----------------------------------------------------------------------------------------
%	DOCUMENT CONTENT
%----------------------------------------------------------------------------------------
\\begin{document}

% CONTENT_PLACEHOLDER

\\end{document}`;

// ─── HTML Styles ─────────────────────────────────────────────────────────────
const STYLE = {
  container: 'p-10 font-sans text-[#222222] bg-white shadow-lg min-h-[11in] text-left',
  name: 'text-4xl font-extrabold text-[#00199e] leading-tight mb-1',
  contact: 'text-sm text-[#444444] mb-1 space-y-0.5 leading-snug',
  sectionHeader: 'text-xl font-bold text-[#00199e] border-b-0 pb-0 mt-4 mb-1.5',
  blueItem: 'text-sm font-bold text-[#2ec1e0]',
  itemSubtitle: 'text-sm italic text-[#444444]',
  itemDates: 'text-xs text-[#444444] text-right',
  bullets: 'mt-1 mb-2 pl-5 list-disc text-[#222222] space-y-0.5',
  bulletItem: 'text-sm',
  text: 'text-sm text-[#222222] leading-relaxed mb-1',
} as const;

// ─── Helper Functions ───────────────────────────────────────────────────────
const escapeLatex = (str: string) =>
  (str || '')
    .replace(/([\&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');

const escapeHtml = (str: string) =>
  (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

// ─── LaTeX Generator ─────────────────────────────────────────────────────────
export function generateLatexFromJson(json: ResumeJson): string {
  let content = '';

  content += `{\\Huge \\textbf{\\textcolor{titleblue}{${escapeLatex(json.name)}}}} \\vspace{0.2em}\\n\\n`;

  const contactValues = Object.values(json.contact || {}).filter(Boolean);
  if (contactValues.length) {
    content += contactValues.map(escapeLatex).join(' \\\\\\n') + '\\n';
  }
  content += '\\n\\\\vspace{0.4em}\\n\\n';

  if (json.summary) {
    content += `\\section*{Personal Profile}\\n${escapeLatex(json.summary)}\\n\\n`;
  }

  if (json.education?.length) {
    content += `\\section*{Education}\\n\\n`;
    json.education.forEach((edu, idx) => {
      const dates = edu.dates || '';
      content += `\\blueitem{${dates ? `${escapeLatex(dates)}: ` : ''}${escapeLatex(edu.degree)}} \\\\\\n`;
      content += `\\textit{${escapeLatex(edu.institution)}}\\n\\n`;
      if (idx < json.education.length - 1) content += '\\vspace{0.3em}\\n\\n';
    });
    content += '\\n';
  }

  if (json.experience?.length) {
    content += `\\section*{Experience}\\n\\n`;
    json.experience.forEach((exp, idx) => {
      const dates = exp.dates || '';
      content += `\\blueitem{${dates ? `${escapeLatex(dates)}: ` : ''}${escapeLatex(exp.role)}} \\\\\\n`;
      content += `\\textit{${escapeLatex(exp.company)}}\\n`;
      if (exp.bullets?.length) {
        content += `\\begin{itemize}\\n`;
        exp.bullets.forEach(b => (content += `    \\item ${escapeLatex(b)}\\n`));
        content += `\\end{itemize}\\n`;
      }
      if (idx < json.experience.length - 1) content += '\\n\\\\vspace{0.3em}\\n\\n';
    });
    content += '\\n';
  }

  const publications = json.customSections?.filter(s =>
    s.title.toLowerCase().includes('publication')
  );
  if (publications?.length) {
    content += `\\section*{Academic Publications}\\n\\n`;
    publications.forEach(sec => {
      sec.items.forEach(item => {
        if (item.title) content += `\\blueitem{${escapeLatex(item.title)}} `;
        if (item.subtitle) content += `${escapeLatex(item.subtitle)} `;
        if (item.text) content += escapeLatex(item.text);
        content += '\\n\\n\\\\vspace{0.2em}\\n\\n';
      });
    });
  }

  if (json.projects?.length) {
    content += `\\section*{Projects/Research}\\n\\n`;
    json.projects.forEach((proj, idx) => {
      const dates = proj.dates || '';
      content += `\\blueitem{${escapeLatex(proj.title)}${dates ? ` | ${escapeLatex(dates)}` : ''}} \\n`;
      if (proj.role) content += `\\textit{${escapeLatex(proj.role)}}\\n`;
      if (proj.bullets?.length) {
        content += `\\begin{itemize}\\n`;
        proj.bullets.forEach(b => (content += `    \\item ${escapeLatex(b)}\\n`));
        content += `\\end{itemize}\\n`;
      }
      if (idx < (json.projects?.length ?? 0) - 1) content += '\\n\\\\vspace{0.3em}\\n\\n';
    });
    content += '\\n';
  }

  if (json.skills?.length) {
    content += `\\section*{Skills}\\n`;
    content += escapeLatex(json.skills.join(', ')) + '\\n\\n';
    if (json.languages?.length) {
      content += `Languages: ${escapeLatex(json.languages.join(', '))}\\n\\n`;
    }
  } else if (json.languages?.length) {
    content += `\\section*{Languages}\\n${escapeLatex(json.languages.join(', '))}\\n\\n`;
  }

  const otherSections = json.customSections?.filter(
    s => !s.title.toLowerCase().includes('publication')
  );
  if (otherSections?.length) {
    otherSections.forEach(section => {
      content += `\\section*{${escapeLatex(section.title)}}\\n\\n`;
      if (section.type === 'text') {
        section.items.forEach(item => {
          if (item.text) content += `${escapeLatex(item.text)}\\n\\n`;
        });
      } else if (section.type === 'bullets') {
        content += `\\begin{itemize}\\n`;
        section.items.forEach(item => {
          if (item.text) content += `  \\item ${escapeLatex(item.text)}\\n`;
        });
        content += `\\end{itemize}\\n\\n`;
      } else {
        section.items.forEach(item => {
          if (item.title) content += `\\blueitem{${escapeLatex(item.title)}} `;
          if (item.dates) content += `\\hfill ${escapeLatex(item.dates)}`;
          content += '\\\\\\n';
          if (item.subtitle) content += `\\textit{${escapeLatex(item.subtitle)}}\\n`;
          if (item.bullets?.length) {
            content += `\\begin{itemize}\\n`;
            item.bullets.forEach(b => (content += `  \\item ${escapeLatex(b)}\\n`));
            content += `\\end{itemize}\\n\\n`;
          } else if (item.text) {
            content += `${escapeLatex(item.text)}\\n\\n`;
          }
        });
      }
    });
  }

  return DEFAULT_LATEX_BASE.replace('% CONTENT_PLACEHOLDER', content.trim());
}

// ─── HTML Generator ──────────────────────────────────────────────────────────
export function generateHtmlFromJson(json: ResumeJson): string {
  const cleanSkills = sanitizeArray(json.skills);
  const cleanLangs = sanitizeArray(json.languages);

  let html = `<div class="${STYLE.container} resume-container template-default">\\n`;

  html += `<h1 class="${STYLE.name}">${escapeHtml(json.name)}</h1>\\n`;
  const contactLines = Object.values(json.contact || {}).filter(Boolean);
  if (contactLines.length) {
    html += `<div class="${STYLE.contact}">`;
    html += contactLines.map(v => `<div>${escapeHtml(v)}</div>`).join('');
    html += `</div>\\n`;
  }
  html += `<div style="margin-top:0.4em;"></div>\\n`;

  if (json.summary) {
    html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">Personal Profile</h2><div class="${STYLE.text}">${escapeHtml(json.summary)}</div></div>\\n`;
  }

  if (json.education?.length) {
    html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">Education</h2><div class="space-y-3">`;
    json.education.forEach(edu => {
      const dates = sanitizeDate(edu.dates);
      html += `<div><div class="${STYLE.blueItem}">${dates ? `${escapeHtml(dates)}: ` : ''}${escapeHtml(edu.degree)}</div><div class="${STYLE.itemSubtitle}">${escapeHtml(edu.institution)}</div></div>`;
    });
    html += `</div></div>\\n`;
  }

  if (json.experience?.length) {
    html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">Experience</h2><div class="space-y-3">`;
    json.experience.forEach(exp => {
      const dates = sanitizeDate(exp.dates);
      html += `<div><div class="${STYLE.blueItem}">${dates ? `${escapeHtml(dates)}: ` : ''}${escapeHtml(exp.role)}</div><div class="${STYLE.itemSubtitle} mb-1">${escapeHtml(exp.company)}</div>`;
      if (exp.bullets?.length) {
        html += `<ul class="${STYLE.bullets}">${exp.bullets.map(b => `<li class="${STYLE.bulletItem}">${escapeHtml(b)}</li>`).join('')}</ul>`;
      }
      html += `</div>`;
    });
    html += `</div></div>\\n`;
  }

  const publications = json.customSections?.filter(s =>
    s.title.toLowerCase().includes('publication')
  );
  if (publications?.length) {
    html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">Academic Publications</h2><div class="space-y-2">`;
    publications.forEach(sec => {
      sec.items.forEach(item => {
        html += `<div>`;
        if (item.title) html += `<span class="${STYLE.blueItem}">${escapeHtml(item.title)}</span> `;
        if (item.subtitle) html += `<span class="${STYLE.text}">${escapeHtml(item.subtitle)}</span>`;
        if (item.text) html += `<div class="${STYLE.text}">${escapeHtml(item.text)}</div>`;
        html += `</div>`;
      });
    });
    html += `</div></div>\\n`;
  }

  if (json.projects?.length) {
    html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">Projects/Research</h2><div class="space-y-3">`;
    json.projects.forEach(proj => {
      const dates = sanitizeDate(proj.dates);
      html += `<div><div class="${STYLE.blueItem}">${escapeHtml(proj.title)}${dates ? ` | ${escapeHtml(dates)}` : ''}</div>`;
      if (proj.role) html += `<div class="${STYLE.itemSubtitle} mb-1">${escapeHtml(proj.role)}</div>`;
      if (proj.bullets?.length) {
        html += `<ul class="${STYLE.bullets}">${proj.bullets.map(b => `<li class="${STYLE.bulletItem}">${escapeHtml(b)}</li>`).join('')}</ul>`;
      }
      html += `</div>`;
    });
    html += `</div></div>\\n`;
  }

  if (cleanSkills.length || cleanLangs.length) {
    html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">Skills</h2>`;
    if (cleanSkills.length) {
      html += `<div class="${STYLE.text}">${escapeHtml(cleanSkills.join(', '))}</div>`;
    }
    if (cleanLangs.length) {
      html += `<div class="${STYLE.text}">Languages: ${escapeHtml(cleanLangs.join(', '))}</div>`;
    }
    html += `</div>\\n`;
  }

  const otherSections = json.customSections?.filter(
    s => !s.title.toLowerCase().includes('publication')
  );
  if (otherSections?.length) {
    otherSections.forEach(section => {
      html += `<div class="mb-2"><h2 class="${STYLE.sectionHeader}">${escapeHtml(section.title)}</h2>`;
      if (section.type === 'text') {
        section.items.forEach(item => {
          if (item.text) html += `<div class="${STYLE.text}">${escapeHtml(item.text)}</div>`;
        });
      } else if (section.type === 'bullets') {
        html += `<ul class="${STYLE.bullets}">`;
        section.items.forEach(item => {
          if (item.text) html += `<li class="${STYLE.bulletItem}">${escapeHtml(item.text)}</li>`;
        });
        html += `</ul>`;
      } else {
        html += `<div class="space-y-2">`;
        section.items.forEach(item => {
          const dates = sanitizeDate(item.dates);
          html += `<div><div class="flex justify-between items-baseline"><div class="${STYLE.blueItem}">${escapeHtml(item.title || '')}</div>${dates ? `<div class="${STYLE.itemDates}">${escapeHtml(dates)}</div>` : ''}</div>`;
          if (item.subtitle) html += `<div class="${STYLE.itemSubtitle} mb-1">${escapeHtml(item.subtitle)}</div>`;
          if (item.bullets?.length) {
            html += `<ul class="${STYLE.bullets}">${item.bullets.map(b => `<li class="${STYLE.bulletItem}">${escapeHtml(b)}</li>`).join('')}</ul>`;
          } else if (item.text) {
            html += `<div class="${STYLE.text}">${escapeHtml(item.text)}</div>`;
          }
          html += `</div>`;
        });
        html += `</div>`;
      }
      html += `</div>\\n`;
    });
  }

  html += `</div>`;
  return html;
}
