# AI Resume Engineer & Tracker 🚀

Welcome to the **AI Resume Engineer & Tracker**, a full-stack, serverless-architecture application designed to engineer ATS-optimized resumes and systematically track your job applications. 

This platform leverages the latest frontier AI models via OpenRouter to act as your personal career strategist, CV formatter, and quality analyst—all directly in your browser.

## ✨ Features

### 🛠️ Resume Builder Mode
- **Overleaf-Style Editor Layout**: Split-pane interface featuring inputs on the left and a tabbed live-updating output suite on the right.
- **Dynamic AI Model Selection**: Fetches live models and pricing from OpenRouter, allowing you to choose exactly which AI executes your task. Filter by Free/Paid.
- **Context-Aware Generation**: Supply a target Job Description and your raw Candidate Info, and watch the AI engineer a highly-targeted, ATS-friendly LaTeX and HTML resume.
- **General Analysis Mode**: Don't have a specific job in mind? Check the "General Analysis" box to optimize your CV using broad industry best practices.
- **PDF-to-LaTeX Import**: Drag and drop your existing PDF resume! Client-side OCR (`pdf.js`) extracts your text and structurally converts it into one of 5 gorgeous LaTeX templates.
- **Inline WYSIWYG Editing**: Click straight into the HTML preview to manually edit your resume. Highlight text and click "✨ Improve" to trigger an inline AI-rewrite!
- **Multi-Export System**: Download your completed resume as a pristine PDF, a raw `.tex` file for external LaTeX compiling, or as a JSON artifact.

### 💼 Job Tracker Mode
- **Kanban-Style Application Dashboard**: Seamlessly track every job you apply to.
- **Comprehensive Fields**: Store Company, Title, Location, Salary Range, Cover Letter text, Resume text, Contact Info, and Status (Draft, Applied, Interviewing, Offer, Rejected).
- **Persistent Local Storage**: Built on `Zustand` with persistence, ensuring you never lose your tracking data when refreshing or closing the browser.

### 🛡️ Quality Assurance
- **ATS Dashboard**: Visualize your resume's impact with Recharts! Features radial gauges for your ATS Score and Quality Score, keyword match progress bars, and identified missing keywords.
- **Hybrid Heuristic + AI Checking**: Runs mathematical checks (word counts, bullet limits, repeated phrases) alongside an AI-driven visual layout check. Includes an "Auto Fix" capability that resolves spacing and density issues on demand.

## 💻 Tech Stack
- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS + Lucide Icons
- **State Management:** Zustand (with local persistence)
- **PDF Parsing:** pdfjs-dist
- **Visuals & Charts:** Recharts, jsPDF, html2canvas
- **Code Editor:** Monaco Editor (`@monaco-editor/react`)
- **AI Integration:** OpenRouter (`/v1/chat/completions`)

## 🚀 Getting Started

### Prerequisites
- Node.js >= 18
- An OpenRouter API Key (Get one free at [OpenRouter.ai](https://openrouter.ai/))

### Installation
1. **Clone the repository:**
   ```bash
   git clone https://github.com/Amahseyn/CVBuilder.git
   cd CVBuilder
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env.local` file in the root directory. If you provide your API key here, you won't need to enter it manually in the UI.
   ```env
   NEXT_PUBLIC_OPENROUTER_API_KEY=sk-or-v1-your-key-here
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (or whichever port Next.js assigns) to view it in your browser.

## 🔒 Privacy Notice
Your OpenRouter API key and all candidate information (including PDFs and text) are strictly processed on the client side (in your browser) and sent directly to OpenRouter. No data is stored on an intermediate server. Your job tracking data is saved locally to your browser's `localStorage`.

---

**Built with ❤️ for modern job seekers.**
