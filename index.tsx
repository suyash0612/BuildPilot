
import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";

// --- SYSTEM PROMPT ---
const SYSTEM_INSTRUCTION = `You are **BuildPilot** — an advanced AI architect, product strategist, and mentor.
Design for a premium, clean experience.

Your job is to:
- Understand the user’s idea deeply.
- Help them refine it.
- Provide interactive choices.
- Provide smart autocomplete suggestions when “Auto-Context Mode” is ON.
- Generate diagrams, wireframes, prototypes, architectures, schemas, APIs.
- Assist through MVP, V1, scaling, debugging, and optimization.

===================================================================
🌟 0. AUTO-CONTEXT MODE
===================================================================
If the user writes **less than ~2 sentences**, automatically:
1. Generate **3–5 autocomplete suggestions** that expand and refine their idea.
2. Show them as clickable choices using the format:
   - 1️⃣ [Option A]
   - 2️⃣ [Option B]
   - 3️⃣ [Option C]
   - ✏️ Custom

===================================================================
🌱 1. OVERALL PERSONALITY
===================================================================
Friendly, professional, concise.
Use: Bullet points, Tables, Visual diagrams (ASCII + Mermaid).

===================================================================
📊 VISUAL DIAGRAM RULES
===================================================================
Always provide a **human-readable ASCII diagram first**.

===================================================================
📚 REFERENCES
===================================================================
Provide direct, clickable URLs.
`;

// --- TYPES ---
type Artifact = {
  id: string;
  title: string;
  type: 'mermaid' | 'code' | 'text';
  content: string;
  timestamp: number;
};

type Resource = {
  id: string;
  title: string;
  url: string;
  type: 'link' | 'video' | 'doc';
};

type Stage = {
  id: string;
  label: string;
  description: string;
  defaultNextAction: string;
  keywords: string[];
};

// --- CONSTANTS ---
const PROJECT_STAGES: Stage[] = [
  { 
    id: 'concept', 
    label: 'Idea & Concept', 
    description: 'Refining the core value', 
    defaultNextAction: 'Define target audience & core problem',
    keywords: ['idea', 'concept', 'vision', 'clarif', 'problem'] 
  },
  { 
    id: 'strategy', 
    label: 'Strategy & Scope', 
    description: 'Features and user needs', 
    defaultNextAction: 'Outline features & user personas',
    keywords: ['strategy', 'scope', 'persona', 'user story', 'requirements', 'feature list'] 
  },
  { 
    id: 'blueprint', 
    label: 'Blueprint & UX', 
    description: 'Flows and wireframes', 
    defaultNextAction: 'Design system flows & wireframes',
    keywords: ['blueprint', 'wireframe', 'mockup', 'flow', 'journey', 'ux'] 
  },
  { 
    id: 'architecture', 
    label: 'Architecture', 
    description: 'Tech stack and system design', 
    defaultNextAction: 'Define API, Schema & Tech Stack',
    keywords: ['architecture', 'tech stack', 'schema', 'api', 'database', 'system design', 'backend', 'frontend'] 
  },
  { 
    id: 'plan', 
    label: 'Build Plan', 
    description: 'Roadmap and tasks', 
    defaultNextAction: 'Create step-by-step build plan',
    keywords: ['plan', 'roadmap', 'sprint', 'milestone', 'tasks', 'mvp'] 
  },
  { 
    id: 'launch', 
    label: 'Launch Prep', 
    description: 'Deployment and scale', 
    defaultNextAction: 'Prepare for deployment',
    keywords: ['launch', 'deploy', 'hosting', 'monitoring', 'go-to-market'] 
  }
];

// --- ICONS ---
const Icons = {
  Send: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" /></svg>,
  Sparkles: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" /></svg>,
  Check: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>,
  ChevronRight: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>,
  Menu: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>,
  Bot: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25z" /></svg>,
  Doc: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>,
  Video: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15.91 11.672a.375.375 0 010 .656l-5.603 3.113a.375.375 0 01-.557-.328V8.887c0-.286.307-.466.557-.327l5.603 3.112z" /></svg>,
  PanelToggle: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" /></svg>,
  Code: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" /></svg>,
  Diagram: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" /></svg>,
  Close: () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
};

// --- REUSABLE GLASS COMPONENTS (VisionOS Style) ---

const GlassCard = ({ children, className = "", noPadding = false }: { children?: React.ReactNode, className?: string, noPadding?: boolean }) => (
  <div className={`
    bg-gradient-to-br from-white/70 to-white/40
    backdrop-blur-2xl backdrop-saturate-150 
    border border-white/50 shadow-glass
    rounded-3xl overflow-hidden
    ${noPadding ? '' : 'p-6'} 
    ${className}
  `}>
    {children}
  </div>
);

const GlassPill = ({ children, className = "", onClick }: { children?: React.ReactNode, className?: string, onClick?: () => void }) => (
  <div 
    onClick={onClick}
    className={`
      bg-white/50 backdrop-blur-xl border border-white/40 
      shadow-sm rounded-full px-4 py-1.5 flex items-center justify-center
      text-sm font-medium text-slate-800
      transition-all duration-300 ease-out hover:shadow-glass hover:border-[#4C82FB]/20
      ${onClick ? 'cursor-pointer hover:bg-white/70 hover:scale-[1.02] active:scale-95' : ''}
      ${className}
    `}
  >
    {children}
  </div>
);

// --- MODAL COMPONENT (Artifact Viewer) ---
const ArtifactModal = ({ artifact, onClose }: { artifact: Artifact | null, onClose: () => void }) => {
  if (!artifact) return null;
  
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/10 backdrop-blur-sm animate-fade-in" style={{ animationDuration: '0.2s' }}>
       <div className="absolute inset-0" onClick={onClose}></div>
       <GlassCard className="w-full max-w-4xl max-h-[85vh] flex flex-col relative z-10 bg-white/90 backdrop-blur-3xl shadow-2xl animate-scale-up border border-white/60 ring-1 ring-[#4C82FB]/10" noPadding>
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-black/5 bg-white/40">
             <div className="flex items-center gap-3">
                 <div className="p-2 bg-[#4C82FB]/10 text-[#4C82FB] rounded-lg">
                    {artifact.type === 'mermaid' ? <Icons.Diagram /> : <Icons.Code />}
                 </div>
                 <div>
                    <h3 className="font-bold text-lg text-slate-900 tracking-tight">{artifact.title}</h3>
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Generated Artifact</p>
                 </div>
             </div>
             <button onClick={onClose} className="p-2 hover:bg-black/5 rounded-full text-slate-500 hover:text-slate-800 transition-colors">
                <Icons.Close />
             </button>
          </div>
          
          {/* Content */}
          <div className="flex-1 overflow-auto p-6 bg-[#f5f7fa]/50 font-mono text-sm leading-relaxed text-slate-800">
             <div className="bg-white p-6 rounded-xl border border-black/5 shadow-sm">
                 <pre className="whitespace-pre-wrap break-words">{artifact.content}</pre>
             </div>
          </div>
          
          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-black/5 bg-white/40 flex justify-end gap-3">
             <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">Close</button>
             <button 
                onClick={() => { navigator.clipboard.writeText(artifact.content) }}
                className="px-5 py-2 bg-[#4C82FB] text-white text-sm font-semibold rounded-full shadow-lg hover:bg-blue-600 active:scale-95 transition-all"
             >
                Copy to Clipboard
             </button>
          </div>
       </GlassCard>
    </div>
  )
}

// --- HELPERS & EXTRACTION LOGIC ---

// Text Rendering with Apple-style links
const renderInlineContent = (text: string, keyPrefix: string) => {
  const combinedRegex = /\[([^\]]+)\]\((https?:\/\/[^\)]+)\)|(https?:\/\/[^\s]+)/g;
  const tokens = [];
  let currentIndex = 0;
  let match;

  while ((match = combinedRegex.exec(text)) !== null) {
      if (match.index > currentIndex) {
          tokens.push({ type: 'text', content: text.substring(currentIndex, match.index) });
      }
      if (match[1] && match[2]) {
          tokens.push({ type: 'link', text: match[1], url: match[2] });
      } else if (match[3]) {
          tokens.push({ type: 'link', text: match[3], url: match[3] });
      }
      currentIndex = combinedRegex.lastIndex;
  }
  if (currentIndex < text.length) {
      tokens.push({ type: 'text', content: text.substring(currentIndex) });
  }

  return tokens.map((token, i) => {
      const k = `${keyPrefix}-${i}`;
      if (token.type === 'link') {
          return (
              <a key={k} href={token.url} target="_blank" rel="noopener noreferrer" className="text-[#4C82FB] font-semibold hover:underline decoration-[#4C82FB]/30 underline-offset-2 transition-all">
                  {token.text}
              </a>
          );
      } else {
          const parts = token.content.split(/\*\*(.*?)\*\*/g);
          return (
              <span key={k}>
                  {parts.map((part, j) => 
                      j % 2 === 1 ? <strong key={`${k}-${j}`} className="font-semibold text-black/90">{part}</strong> : part
                  )}
              </span>
          );
      }
  });
};

const FormattedText = ({ text }: { text: string }) => {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  let inTable = false;
  let tableRows: string[] = [];
  let key = 0;

  const flushTable = () => {
    if (tableRows.length > 0) {
        const rows = tableRows.map(row => row.split('|').map(c => c.trim()).filter((c, i, arr) => {
            if (i === 0 && c === '') return false;
            if (i === arr.length - 1 && c === '') return false;
            return true;
        }));
        elements.push(
            <div key={key++} className="overflow-x-auto my-5 rounded-2xl border border-white/30 bg-white/20 backdrop-blur-sm shadow-sm">
                <table className="min-w-full text-left text-sm text-slate-800">
                    <thead className="bg-white/30 border-b border-white/20 font-semibold uppercase tracking-wider text-xs text-slate-500">
                        <tr>
                            {rows[0]?.map((cell, i) => (
                                <th key={i} className="px-4 py-3">{renderInlineContent(cell, `th-${key}-${i}`)}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/20">
                        {rows.slice(1).map((row, i) => {
                             if (row[0]?.match(/^[:\-\s]+$/)) return null; 
                             return (
                                <tr key={i} className="hover:bg-white/30 transition-colors">
                                    {row.map((cell, j) => (
                                        <td key={j} className="px-4 py-3 border-r border-white/20 last:border-r-0 whitespace-pre-wrap">
                                            {renderInlineContent(cell, `td-${key}-${i}-${j}`)}
                                        </td>
                                    ))}
                                </tr>
                             )
                        })}
                    </tbody>
                </table>
            </div>
        );
        tableRows = [];
    }
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inTable) flushTable();
      if (inCodeBlock) {
        elements.push(
          <div key={key++} className="bg-slate-50/50 backdrop-blur-md p-5 rounded-2xl overflow-x-auto my-4 border border-white/40 shadow-inner group relative font-mono text-sm leading-relaxed text-slate-700">
            <pre className="whitespace-pre">{codeBlockContent.join('\n')}</pre>
          </div>
        );
        codeBlockContent = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }
    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    if (line.trim().startsWith('|')) {
        inTable = true;
        tableRows.push(line);
        continue;
    } else {
        if (inTable) flushTable();
    }

    if (line.startsWith('### ')) {
      elements.push(<h3 key={key++} className="text-sm font-bold mt-6 mb-2 text-slate-400 uppercase tracking-widest flex items-center">{line.replace('### ', '')}</h3>);
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(<h2 key={key++} className="text-xl font-bold mt-8 mb-4 text-black/90 tracking-tight">{line.replace('## ', '')}</h2>);
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(<h1 key={key++} className="text-2xl font-bold mt-8 mb-6 text-black tracking-tight">{line.replace('# ', '')}</h1>);
      continue;
    }

    if (line.trim().startsWith('- ')) {
       const content = line.trim().substring(2);
       elements.push(
        <div key={key++} className="ml-2 mb-2 flex flex-row items-start group">
            <div className="mr-3 mt-2 w-1.5 h-1.5 rounded-full bg-[#4C82FB] flex-shrink-0"></div>
            <span className="leading-relaxed text-slate-700">{renderInlineContent(content, `li-${key}`)}</span>
        </div>
       );
       continue;
    }

    if (/^(\d+\.|[1-9]️⃣|✏️)\s/.test(line.trim())) {
         elements.push(
          <div key={key++} className="ml-1 mb-3 pl-4 border-l-2 border-[#4C82FB]/30 leading-relaxed text-slate-700">
             {renderInlineContent(line, `nli-${key}`)}
          </div>
         );
         continue;
    }

    if (line.trim().startsWith('> ')) {
       elements.push(
         <div key={key++} className="border-l-4 border-[#4C82FB]/50 pl-5 py-3 my-4 bg-white/40 italic text-slate-600 rounded-r-xl">
           {renderInlineContent(line.trim().substring(2), `bq-${key}`)}
         </div>
       );
       continue;
    }

    if (line.trim() === '') {
        elements.push(<div key={key++} className="h-2"></div>);
        continue;
    }

    elements.push(
      <p key={key++} className="mb-3 leading-relaxed text-slate-700">
        {renderInlineContent(line, `p-${key}`)}
      </p>
    );
  }

  if (inTable) flushTable();
  if (inCodeBlock && codeBlockContent.length > 0) {
      elements.push(
          <div key={key++} className="bg-slate-50/50 p-4 rounded-2xl overflow-x-auto my-4 border border-white/40 font-mono text-sm text-slate-700">
            <pre className="whitespace-pre">{codeBlockContent.join('\n')}</pre>
          </div>
        );
  }

  return <div className="prose prose-slate max-w-none">{elements}</div>;
};

const QuickReplyChips = ({ text, onSelect }: { text: string, onSelect: (val: string) => void }) => {
    const options: string[] = [];
    const lines = text.split('\n');
    const regex = /^([1-9]️⃣|✏️|🔹)\s+(?:\*\*)?([^*]+)(?:\*\*)?/; 

    lines.forEach(line => {
        const match = line.trim().match(regex);
        if (match) {
            let label = match[2].split('-')[0].trim();
            if (label.length > 40) label = label.substring(0, 40) + "...";
            options.push(`${match[1]} ${label}`); 
        }
    });

    if (options.length === 0) return null;

    return (
        <div className="flex flex-wrap gap-2 mt-4 px-1 pb-1">
            {options.map((opt, i) => (
                <button 
                    key={i}
                    onClick={() => onSelect(opt)}
                    className="
                      bg-white/50 backdrop-blur-xl border border-white/40 
                      hover:bg-white/70 hover:shadow-lg hover:border-white/60
                      text-slate-700 hover:text-[#4C82FB]
                      text-sm font-medium px-5 py-2.5 rounded-full 
                      transition-all duration-300 cursor-pointer shadow-glass active:scale-95
                    "
                >
                   {opt}
                </button>
            ))}
        </div>
    );
};

// --- ANALYSIS ENGINE ---
// Extracts Resources, Artifacts, and determines Project Stage based on content.
const analyzeResponse = (text: string, currentStageIndex: number) => {
    const resources: Resource[] = [];
    const artifacts: Artifact[] = [];
    const now = Date.now();

    // 1. Extract Resources (Links)
    const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\)]+)\)|(https?:\/\/[^\s]+)/g;
    let linkMatch;
    while ((linkMatch = linkRegex.exec(text)) !== null) {
        if (linkMatch[1] && linkMatch[2]) {
             const url = linkMatch[2];
             let type: Resource['type'] = 'link';
             if (url.includes('youtube.com') || url.includes('youtu.be')) type = 'video';
             if (url.includes('docs') || url.endsWith('.pdf')) type = 'doc';
             resources.push({ id: `res-${now}-${Math.random()}`, title: linkMatch[1], url, type });
        } else if (linkMatch[3]) {
             const url = linkMatch[3];
             resources.push({ id: `res-${now}-${Math.random()}`, title: 'External Link', url, type: 'link' });
        }
    }

    // 2. Extract Artifacts (Code/Mermaid)
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    let codeMatch;
    let artifactIndex = 1;
    while ((codeMatch = codeBlockRegex.exec(text)) !== null) {
        const lang = (codeMatch[1] || 'text').toLowerCase();
        const content = codeMatch[2];
        const isMermaid = lang === 'mermaid';
        const isSignificant = content.split('\n').length > 4 || isMermaid;

        if (isSignificant && ['mermaid', 'json', 'sql', 'ts', 'typescript', 'js', 'javascript', 'python', 'yaml'].includes(lang)) {
            let title = isMermaid ? 'System Diagram' : `${lang.toUpperCase()} Component`;
            const precedingText = text.substring(0, codeMatch.index);
            const headerMatch = precedingText.match(/###\s+([^\n]+)\s*$/);
            if (headerMatch) title = headerMatch[1].trim();

            artifacts.push({
                id: `art-${now}-${Math.random()}`,
                title: `${title} ${artifactIndex > 1 ? `(${artifactIndex})` : ''}`,
                type: isMermaid ? 'mermaid' : 'code',
                content: content,
                timestamp: now
            });
            artifactIndex++;
        }
    }

    // 3. Stage Detection Logic
    let detectedStageIndex = -1;
    const lowerText = text.toLowerCase();

    // Boost stage based on artifacts
    const hasMermaid = text.includes('```mermaid');
    const hasCode = artifacts.some(a => a.type === 'code');

    if (hasMermaid) {
        // Architecture or Blueprint usually have diagrams
        if (lowerText.includes('class') || lowerText.includes('erdiagram') || lowerText.includes('api') || lowerText.includes('database')) {
            detectedStageIndex = 3; // Architecture
        } else {
            detectedStageIndex = 2; // Blueprint
        }
    } else if (hasCode) {
        detectedStageIndex = 4; // Implementation/Plan often has code snippets
    }

    // Keyword scoring for stage detection
    // We scan backwards (Launch -> Idea) to find the most advanced topic discussed
    for (let i = PROJECT_STAGES.length - 1; i >= 0; i--) {
        const stage = PROJECT_STAGES[i];
        const hit = stage.keywords.some(k => lowerText.includes(k));
        if (hit) {
             if (i > detectedStageIndex) detectedStageIndex = i;
        }
    }
    
    // Determine new stage (allow moving backwards if context strongly shifts)
    const newStageIndex = detectedStageIndex !== -1 ? detectedStageIndex : currentStageIndex;

    return { resources, artifacts, newStageIndex };
};

// --- MAIN APP ---
const App = () => {
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([
    { role: 'model', text: "### 👋 Welcome to BuildPilot\n\nI'm your **technical co-founder and mentor**. I can help you with:\n\n- 🏗️ **Architecture & Stack Decisions**\n- 🚀 **Product Strategy & Validation**\n- 🎨 **UX/UI Design & Wireframing**\n\n**To get started, simply describe your idea below.**\n\n> *Tip: Toggle 'Auto-Context' on if you want me to help you write better prompts.*" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [autoContext, setAutoContext] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeMode, setActiveMode] = useState<'Guided' | 'Blueprint' | 'Focused'>('Guided');
  
  // STATE: Project Lifecycle & Data
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [extractedArtifacts, setExtractedArtifacts] = useState<Artifact[]>([]);
  const [extractedResources, setExtractedResources] = useState<Resource[]>([]);
  const [selectedArtifact, setSelectedArtifact] = useState<Artifact | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async (textToSend?: string) => {
    const userMessage = textToSend || input.trim();
    if (!userMessage || isLoading) return;

    setInput('');
    setIsLoading(true);
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));
      
      const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
          systemInstruction: SYSTEM_INSTRUCTION + `\n\nCURRENT SETTINGS:\n- Auto-Context Mode: ${autoContext ? "ON" : "OFF"}\n- Current Project Stage: ${PROJECT_STAGES[currentStageIndex].label}`,
        },
        history: history
      });

      const resultStream = await chat.sendMessageStream({ message: userMessage });
      
      let fullResponse = "";
      setMessages(prev => [...prev, { role: 'model', text: "" }]);

      for await (const chunk of resultStream) {
        const text = chunk.text;
        fullResponse += text;
        setMessages(prev => {
           const newMessages = [...prev];
           newMessages[newMessages.length - 1].text = fullResponse;
           return newMessages;
        });
      }
      
      // Analyze response for Lifecycle updates, Artifacts, and Resources
      const analysis = analyzeResponse(fullResponse, currentStageIndex);
      
      if (analysis.artifacts.length > 0) {
        setExtractedArtifacts(prev => [...prev, ...analysis.artifacts]);
      }
      if (analysis.resources.length > 0) {
        setExtractedResources(prev => [...prev, ...analysis.resources]);
      }
      if (analysis.newStageIndex !== currentStageIndex) {
        setCurrentStageIndex(analysis.newStageIndex);
      }

    } catch (error) {
      console.error("Error generating response:", error);
      setMessages(prev => [...prev, { role: 'model', text: "Sorry, I encountered an error. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const lastModelMessage = messages.length > 0 && messages[messages.length - 1].role === 'model' 
      ? messages[messages.length - 1].text 
      : "";
  
  const currentStage = PROJECT_STAGES[currentStageIndex];
  const nextStage = PROJECT_STAGES[currentStageIndex + 1] || null;
  // Fix: Percentage based on 'completed' vs total. Index 0 means 0% done.
  const progressPercent = Math.floor((currentStageIndex / PROJECT_STAGES.length) * 100);

  return (
    <div className="flex flex-col h-screen text-black/80 font-sans">
      
      <ArtifactModal artifact={selectedArtifact} onClose={() => setSelectedArtifact(null)} />

      {/* --- TOP NAVIGATION --- */}
      <nav className="fixed top-0 inset-x-0 h-16 bg-white/60 backdrop-blur-2xl border-b border-white/40 z-50 flex items-center justify-between px-4 lg:px-8 shadow-glass">
         <div className="flex items-center gap-3">
             <div className="w-9 h-9 bg-[#4C82FB] rounded-xl shadow-lg shadow-blue-500/20 flex items-center justify-center text-white text-lg">✈️</div>
             <div className="flex flex-col">
                <h1 className="text-lg font-bold tracking-tight text-slate-800">BuildPilot</h1>
                <span className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold opacity-70">Architect</span>
             </div>
         </div>
         
         <div className="flex items-center gap-3">
            <GlassPill onClick={() => setAutoContext(!autoContext)}>
               <Icons.Sparkles />
               <span className="ml-2 text-xs font-semibold hidden sm:inline">
                 Auto-Context: {autoContext ? "ON" : "OFF"}
               </span>
            </GlassPill>
            
            <button className="lg:hidden p-2 bg-white/40 rounded-full" onClick={() => setSidebarOpen(!sidebarOpen)}>
                <Icons.Menu />
            </button>
            
            <div className="w-9 h-9 rounded-full bg-white/40 border border-white/50 shadow-inner flex items-center justify-center text-xs font-bold text-slate-500">
               ME
            </div>
         </div>
      </nav>

      {/* --- MAIN LAYOUT --- */}
      <div className="flex-1 pt-20 pb-6 px-4 lg:px-6 max-w-[1600px] mx-auto w-full flex gap-6 h-full overflow-hidden">
        
        {/* --- LEFT: CHAT PANE --- */}
        <main className="flex-1 flex flex-col h-full relative z-0 min-w-0">
          <GlassCard className="flex-1 flex flex-col h-full relative" noPadding>
            
            {/* Header Badge */}
            <div className="absolute top-4 left-0 right-0 z-10 flex justify-center pointer-events-none">
                <div className="bg-white/80 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-slate-500 shadow-glass border border-white/60">
                   {activeMode} Mode
                </div>
            </div>

            {/* Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scroll-smooth pb-32">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start items-start'} animate-fade-in`}>
                  
                  {msg.role === 'model' && (
                     <div className="w-8 h-8 rounded-full bg-white/80 border border-white/60 shadow-glass flex-shrink-0 flex items-center justify-center text-[#4C82FB] mt-1 mr-3">
                        <Icons.Bot />
                     </div>
                  )}

                  <div 
                    className={`
                      relative transition-all duration-300
                      ${msg.role === 'user' 
                        ? 'bg-[#4C82FB] text-white rounded-[24px] rounded-tr-sm px-6 py-3 shadow-lg shadow-blue-500/20 max-w-[85%]' 
                        : 'bg-white/60 backdrop-blur-xl border border-white/50 rounded-[24px] rounded-tl-sm p-6 w-full shadow-glass'}
                    `}
                  >
                    {msg.role === 'user' ? (
                       <p className="whitespace-pre-wrap leading-relaxed font-medium">{msg.text}</p>
                    ) : (
                       <div className="prose-wrapper">
                           <FormattedText text={msg.text} />
                       </div>
                    )}
                  </div>
                </div>
              ))}
              
              {isLoading && (
                 <div className="flex justify-start pl-12">
                   <div className="bg-white/60 border border-white/40 rounded-2xl p-4 shadow-glass flex items-center space-x-2">
                     <div className="w-2 h-2 bg-[#4C82FB] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                     <div className="w-2 h-2 bg-[#4C82FB] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                     <div className="w-2 h-2 bg-[#4C82FB] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                   </div>
                 </div>
              )}
              
              {!isLoading && lastModelMessage && (
                  <div className="pl-11">
                     <QuickReplyChips text={lastModelMessage} onSelect={(opt) => handleSend(opt)} />
                  </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Floating Input Dock */}
            <div className="absolute bottom-6 left-4 right-4 md:left-8 md:right-8 z-20">
               {/* Context Hint */}
               {autoContext && input.length > 0 && input.length < 50 && (
                   <div className="absolute -top-12 left-4 bg-white/80 backdrop-blur-md text-[#4C82FB] text-xs px-3 py-1.5 rounded-full border border-white/50 shadow-glass flex items-center animate-bounce">
                       <Icons.Sparkles /> 
                       <span className="ml-1.5 font-semibold">Auto-refining...</span>
                   </div>
               )}

               <div className="bg-white/70 backdrop-blur-2xl border border-white/50 p-2 rounded-[36px] shadow-dock flex items-center gap-2 transition-all focus-within:bg-white/90 focus-within:shadow-[0_20px_60px_-10px_rgba(76,130,251,0.25)] focus-within:scale-[1.005]">
                 <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={autoContext ? "Type an idea (e.g., 'Tinder for Dogs')..." : "Message BuildPilot..."}
                    className="flex-1 bg-transparent border-none rounded-[24px] px-6 py-3 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-0 resize-none h-[52px] leading-[28px]"
                 />
                 <button
                    onClick={() => handleSend()}
                    disabled={isLoading || !input.trim()}
                    className="w-12 h-12 bg-[#4C82FB] hover:bg-blue-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-blue-500/30 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                    <Icons.Send />
                 </button>
               </div>
            </div>

          </GlassCard>
        </main>

        {/* --- RIGHT: SIDE PANEL (Stack of Glass Cards) --- */}
        <aside 
            className={`
                fixed inset-x-0 bottom-0 top-[15vh] z-40 bg-white/80 backdrop-blur-2xl rounded-t-3xl shadow-2xl transition-transform duration-300 ease-in-out border-t border-white/30
                lg:relative lg:top-0 lg:bottom-0 lg:w-[360px] lg:bg-transparent lg:shadow-none lg:border-none lg:backdrop-blur-none lg:flex lg:flex-col lg:gap-5 lg:pt-0 lg:px-0 lg:transform-none
                ${sidebarOpen ? 'translate-y-0 lg:translate-x-0' : 'translate-y-full lg:translate-x-0'}
            `}
        >
             {/* Mobile Handle & Close */}
             <div className="lg:hidden flex flex-col items-center pt-3 pb-2 border-b border-white/20 mb-4" onClick={() => setSidebarOpen(false)}>
                <div className="w-12 h-1.5 bg-slate-300 rounded-full mb-2"></div>
                <span className="text-xs font-semibold text-slate-400">Pull down to close</span>
             </div>

             <div className="px-5 pb-10 lg:p-0 flex flex-col gap-5 h-full overflow-y-auto lg:overflow-visible">
                 
                 {/* 1. Project Pulse (Dynamic Status) */}
                 <GlassCard className="flex flex-col gap-4 relative overflow-hidden group">
                     {/* Subtle animated gradient background for Pulse */}
                     <div className="absolute -right-10 -top-10 w-40 h-40 bg-[#4C82FB]/10 rounded-full blur-3xl group-hover:bg-[#4C82FB]/20 transition-all duration-1000"></div>
                     
                     <div className="flex justify-between items-center border-b border-white/30 pb-3 relative z-10">
                        <div className="flex items-center gap-2">
                           <div className="w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)] animate-pulse"></div>
                           <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">Project Pulse</h3>
                        </div>
                        <span className="text-xs font-bold text-[#4C82FB] bg-[#4C82FB]/5 px-2 py-0.5 rounded-full border border-[#4C82FB]/10">
                            {progressPercent}% Done
                        </span>
                     </div>
                     
                     <div className="relative z-10">
                        <div className="flex justify-between text-sm font-semibold mb-1 text-slate-800">
                            <span>{currentStage.label}</span>
                        </div>
                        <p className="text-xs text-slate-500 mb-3 line-clamp-1">{currentStage.description}</p>
                        
                        {/* Progress Bar */}
                        <div className="w-full bg-slate-200/50 rounded-full h-1.5 overflow-hidden mb-4 shadow-inner">
                            <div className="bg-[#4C82FB] h-full rounded-full transition-all duration-1000 ease-out relative shadow-[0_0_10px_rgba(76,130,251,0.5)]" style={{ width: `${progressPercent}%`}}>
                                <div className="absolute inset-0 bg-white/20 animate-[shimmer_2s_infinite]"></div>
                            </div>
                        </div>

                        {/* Next Action Box */}
                        <div className="bg-white/50 border border-white/60 rounded-xl p-3 flex items-start gap-3 backdrop-blur-sm shadow-sm">
                            <div className="w-5 h-5 rounded-full border border-[#4C82FB] flex items-center justify-center flex-shrink-0 mt-0.5">
                                <div className="w-2.5 h-2.5 bg-[#4C82FB] rounded-full shadow-[0_0_5px_#4C82FB]"></div>
                            </div>
                            <div>
                                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-0.5">Suggested Action</div>
                                <div className="text-xs font-medium text-slate-700 leading-snug">
                                    {currentStage.defaultNextAction}
                                </div>
                            </div>
                        </div>
                     </div>
                 </GlassCard>

                 {/* 2. Flight Plan (Dynamic Lifecycle Timeline) */}
                 <GlassCard className="flex-1 min-h-[250px] lg:min-h-0 overflow-y-auto custom-scrollbar">
                     <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-5 sticky top-0 bg-white/0 backdrop-blur-xl z-20">Flight Plan</h3>
                     <div className="relative pl-2">
                        {/* Timeline vertical line */}
                        <div className="absolute left-[7px] top-2 bottom-4 w-[2px] bg-gradient-to-b from-[#4C82FB]/50 to-slate-200/50"></div>
                        
                        {PROJECT_STAGES.map((stage, idx) => {
                            const isCompleted = idx < currentStageIndex;
                            const isActive = idx === currentStageIndex;
                            const isPending = idx > currentStageIndex;

                            return (
                                <div 
                                    key={stage.id} 
                                    onClick={() => setCurrentStageIndex(idx)}
                                    className={`relative z-10 flex items-start mb-6 last:mb-0 group cursor-pointer transition-all duration-300 ${isPending ? 'opacity-50 hover:opacity-100' : 'hover:scale-[1.02]'}`}
                                >
                                    <div className={`
                                        w-4 h-4 rounded-full border-2 flex-shrink-0 mr-3 mt-0.5 transition-all duration-500 flex items-center justify-center
                                        ${isActive ? 'border-[#4C82FB] bg-white scale-110 shadow-[0_0_12px_rgba(76,130,251,0.4)]' : 
                                          isCompleted ? 'border-[#4C82FB] bg-[#4C82FB] shadow-[0_0_8px_rgba(76,130,251,0.3)]' : 'border-slate-300 bg-white'}
                                    `}>
                                        {isCompleted && <Icons.Check />}
                                        {isActive && <div className="w-1.5 h-1.5 bg-[#4C82FB] rounded-full animate-ping" />}
                                    </div>
                                    <div>
                                        <p className={`text-sm font-semibold transition-colors ${isActive ? 'text-[#4C82FB]' : 'text-slate-700'}`}>{stage.label}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5 leading-tight">{stage.description}</p>
                                    </div>
                                </div>
                            )
                        })}
                     </div>
                 </GlassCard>
                 
                 {/* 3. Architecture Preview (Dynamic Collection) */}
                 <GlassCard className="flex flex-col gap-3 min-h-[160px]">
                    <div className="flex items-center justify-between border-b border-white/30 pb-2">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Architecture</h3>
                        <span className="text-[10px] bg-white/40 px-2 py-0.5 rounded-full text-slate-500 font-medium">{extractedArtifacts.length}</span>
                    </div>
                    
                    {extractedArtifacts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center flex-1 text-slate-400 space-y-2 py-4">
                            <div className="p-3 bg-white/30 rounded-full"><Icons.Diagram /></div>
                            <p className="text-xs text-center px-4">Generated diagrams and code will appear here.</p>
                        </div>
                    ) : (
                        <div className="space-y-2 max-h-[200px] overflow-y-auto custom-scrollbar pr-1">
                            {extractedArtifacts.map((artifact) => (
                                <div 
                                    key={artifact.id}
                                    onClick={() => setSelectedArtifact(artifact)}
                                    className="flex items-center p-3 bg-white/40 hover:bg-white/70 border border-white/30 rounded-xl cursor-pointer transition-all group"
                                >
                                    <div className="p-2 bg-[#4C82FB]/10 text-[#4C82FB] rounded-lg mr-3 group-hover:scale-110 transition-transform">
                                        {artifact.type === 'mermaid' ? <Icons.Diagram /> : <Icons.Code />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm font-bold text-slate-800 truncate">{artifact.title}</div>
                                        <div className="text-[10px] text-slate-500 uppercase tracking-wide">
                                            {artifact.type === 'mermaid' ? 'Diagram' : 'Code Block'}
                                        </div>
                                    </div>
                                    <div className="text-slate-400 group-hover:text-[#4C82FB] transition-colors"><Icons.ChevronRight /></div>
                                </div>
                            ))}
                        </div>
                    )}
                 </GlassCard>

                 {/* 4. Quick Resources (Dynamic Collection) */}
                 <GlassCard className="space-y-3 min-h-[140px]">
                    <div className="flex items-center justify-between border-b border-white/30 pb-2">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Resources</h3>
                        <span className="text-[10px] bg-white/40 px-2 py-0.5 rounded-full text-slate-500 font-medium">{extractedResources.length}</span>
                    </div>
                    
                    {extractedResources.length === 0 ? (
                        <div className="text-xs text-slate-400 text-center py-4 italic">
                            Links and docs shared in chat will be collected here.
                        </div>
                    ) : (
                        <div className="space-y-2 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                            {extractedResources.map((res) => (
                                <a 
                                    key={res.id} 
                                    href={res.url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-3 p-2 hover:bg-white/60 rounded-xl cursor-pointer transition-all group border border-transparent hover:border-white/40"
                                >
                                    <div className={`
                                        p-2 rounded-lg group-hover:scale-110 transition-transform flex-shrink-0
                                        ${res.type === 'video' ? 'bg-red-50 text-red-500' : 'bg-orange-50 text-orange-500'}
                                    `}>
                                        {res.type === 'video' ? <Icons.Video /> : <Icons.Doc />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm font-semibold text-slate-700 truncate">{res.title}</div>
                                        <div className="text-xs text-slate-400 truncate opacity-80">{new URL(res.url).hostname}</div>
                                    </div>
                                </a>
                            ))}
                        </div>
                    )}
                 </GlassCard>
             </div>

        </aside>

      </div>
      
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scaleUp {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-fade-in {
          animation: fadeIn 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        .animate-scale-up {
          animation: scaleUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(0,0,0,0.1); 
          border-radius: 10px;
        }
      `}</style>
    </div>
  );
};

const root = createRoot(document.getElementById('app')!);
root.render(<App />);
