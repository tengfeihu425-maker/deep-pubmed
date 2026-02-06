import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Bot, User, BookOpen, ExternalLink, Settings, X, Trash2,
  MessageSquare, Plus, Edit2, Menu, ChevronDown, ChevronRight, Brain, Maximize2
} from 'lucide-react';
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs) { return twMerge(clsx(inputs)); }

// --- 组件: 思考过程折叠框 ---
const ThinkingBlock = ({ content }) => {
  const [isOpen, setIsOpen] = useState(false);
  if (!content) return null;
  return (
    <div className="mb-3 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden">
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 w-full px-3 py-2 text-xs text-gray-500 hover:bg-gray-100 transition-colors select-none">
        <Brain size={14} className={cn("text-purple-500", isOpen && "animate-pulse")} />
        <span className="font-medium">DeepSeek 深度思考过程</span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>
      {isOpen && <div className="px-3 py-2 text-xs text-gray-600 bg-gray-50/50 border-t border-gray-200 leading-relaxed whitespace-pre-wrap font-mono select-text">{content}</div>}
    </div>
  );
};

// --- 组件: 文献卡片 ---
const ReferenceCard = ({ reference, isActive, referenceRef, onMaximize }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const displayContent = reference.zh_content || reference.content || "No abstract available.";
  const shouldTruncate = displayContent.length > 100;

  const getJournalColor = (name) => {
    if (!name) return "bg-gray-100 text-gray-600 border-gray-200";
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    const palettes = [
      "bg-blue-50 text-blue-700 border-blue-200", "bg-purple-50 text-purple-700 border-purple-200",
      "bg-emerald-50 text-emerald-700 border-emerald-200", "bg-amber-50 text-amber-700 border-amber-200",
      "bg-indigo-50 text-indigo-700 border-indigo-200", "bg-rose-50 text-rose-700 border-rose-200"
    ];
    return palettes[Math.abs(hash) % palettes.length];
  };

  const getIfColor = (score) => {
    if (score >= 20) return "bg-red-600 text-white border-red-600";
    if (score >= 10) return "bg-orange-500 text-white border-orange-500";
    if (score >= 5)  return "bg-blue-500 text-white border-blue-500";
    return "bg-gray-500 text-white border-gray-500";
  };

  return (
    <div ref={referenceRef} className={cn("p-3 rounded-xl border mb-3 transition-all duration-300 scroll-mt-4 flex flex-col gap-2 relative group", isActive ? "border-blue-500 bg-blue-50/50 shadow-md ring-1 ring-blue-500" : "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm")}>
      <div className="flex gap-2 items-start">
        <span className="shrink-0 inline-flex items-center justify-center w-5 h-5 text-[10px] font-bold text-blue-600 bg-blue-100 rounded-full mt-0.5 select-none">{reference.id}</span>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-gray-800 leading-tight hover:text-blue-600 transition-colors cursor-pointer" onClick={onMaximize}>
            {reference.title_zh || "翻译中..."}
          </h4>
          <p className="text-[10px] text-gray-400 mt-1 leading-tight line-clamp-2">{reference.title}</p>
          
          <div className="mt-2 flex items-center gap-2 flex-wrap select-none">
            <span className={cn("inline-block text-[10px] px-2 py-0.5 rounded border font-semibold truncate max-w-[140px]", getJournalColor(reference.journal))} title={reference.journal}>{reference.journal || "Unknown"}</span>
            {reference.impact_factor > 0 && <span className={cn("inline-block text-[10px] px-1.5 py-0.5 rounded border font-bold shadow-sm", getIfColor(reference.impact_factor))}>IF {reference.impact_factor}</span>}
          </div>
        </div>
      </div>

      <div className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-2.5 rounded-lg border border-gray-100 relative">
        <p className="break-words whitespace-pre-wrap select-text">{shouldTruncate && !isExpanded ? displayContent.slice(0, 100) + "..." : displayContent}</p>
        {shouldTruncate && (
          <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsExpanded(!isExpanded); }} className="text-blue-600 hover:text-blue-800 font-medium mt-1.5 flex items-center gap-1 p-1 -ml-1 rounded hover:bg-blue-50 transition-colors z-10 relative select-none">
            {isExpanded ? "收起" : "展开"} {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
        )}
      </div>

      <div className="flex justify-end gap-3 mt-1 select-none">
        <button onClick={onMaximize} className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-1"><Maximize2 size={10} /> 全屏阅读</button>
        <a href={reference.url} target="_blank" rel="noreferrer" className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-1"><ExternalLink size={10} /> PubMed</a>
      </div>
    </div>
  );
};

// --- 组件: 文献全屏弹窗 ---
const ReferenceModal = ({ reference, onClose }) => {
  if (!reference) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={onClose}>
      <div className="bg-white w-full max-w-3xl max-h-[85vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center p-6 border-b select-none">
          <div className="flex items-center gap-2">
            <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">Ref {reference.id}</span>
            <span className="text-sm text-gray-500">{reference.journal}</span>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X size={20} className="text-gray-500" /></button>
        </div>
        <div className="p-8 overflow-y-auto custom-scrollbar select-text">
          <h2 className="text-2xl font-bold text-gray-900 mb-2 leading-snug">{reference.title_zh}</h2>
          <h3 className="text-lg text-gray-500 font-medium mb-6 italic">{reference.title}</h3>
          
          <div className="space-y-6">
            <div className="bg-blue-50/50 p-5 rounded-xl border border-blue-100">
              <h4 className="text-sm font-bold text-blue-800 mb-2 flex items-center gap-2 select-none"><BookOpen size={16}/> 中文摘要</h4>
              <p className="text-base text-gray-800 leading-relaxed whitespace-pre-wrap">{reference.zh_content}</p>
            </div>
            <div className="bg-gray-50 p-5 rounded-xl border border-gray-100">
              <h4 className="text-sm font-bold text-gray-600 mb-2 select-none">English Abstract</h4>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap font-serif">{reference.content}</p>
            </div>
          </div>
        </div>
        <div className="p-4 border-t bg-gray-50 flex justify-end select-none">
          <a href={reference.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
            <ExternalLink size={16} /> 前往 PubMed 原文
          </a>
        </div>
      </div>
    </div>
  );
};

// --- 组件: 引用渲染器 ---
const CitationRenderer = ({ text, onCitationClick }) => {
  if (!text) return null;
  const parts = text.split(/(\[[\^]?\d+[\^]?\])/g);
  return (
    <div className="text-gray-800 leading-7 text-base whitespace-pre-wrap select-text">
      {parts.map((part, index) => {
        const match = part.match(/(\d+)/);
        if (match && part.includes('[')) {
          const refId = parseInt(match[1]);
          return <sup key={index} onClick={() => onCitationClick(refId)} className="inline-flex items-center justify-center w-5 h-5 ml-0.5 text-[10px] font-bold text-blue-600 bg-blue-100 rounded-full cursor-pointer hover:bg-blue-600 hover:text-white transition-colors transform -translate-y-1 select-none">{refId}</sup>;
        }
        return <span key={index}>{part}</span>;
      })}
    </div>
  );
};

// --- 主应用组件 ---
export default function PubMedChatTool() {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeRefId, setActiveRefId] = useState(null);
  const [currentReferences, setCurrentReferences] = useState([]);
  const [modalRef, setModalRef] = useState(null); 
  const sidebarRefs = useRef({});
  const [showSettings, setShowSettings] = useState(false);
  
  // 布局状态
  const [leftWidth, setLeftWidth] = useState(260);
  const [rightWidth, setRightWidth] = useState(320);
  const [isResizingLeft, setIsResizingLeft] = useState(false);
  const [isResizingRight, setIsResizingRight] = useState(false);

  // 拖拽逻辑
  const startResizingLeft = useCallback(() => setIsResizingLeft(true), []);
  const startResizingRight = useCallback(() => setIsResizingRight(true), []);
  
  useEffect(() => {
    const handleMouseMove = (e) => {
      // 拖拽时临时禁止选中文本，防止蓝一片
      document.body.style.userSelect = 'none';
      if (isResizingLeft) setLeftWidth(Math.max(200, Math.min(e.clientX, 400)));
      if (isResizingRight) setRightWidth(Math.max(250, Math.min(window.innerWidth - e.clientX, 500)));
    };
    const handleMouseUp = () => { 
      setIsResizingLeft(false); 
      setIsResizingRight(false); 
      // 拖拽结束，恢复文本可选
      document.body.style.userSelect = '';
    };
    if (isResizingLeft || isResizingRight) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
    };
  }, [isResizingLeft, isResizingRight]);

  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editTitleInput, setEditTitleInput] = useState("");
  const [userApiKey, setUserApiKey] = useState(() => localStorage.getItem("deepseek_api_key") || "");
  const [sessions, setSessions] = useState(() => {
    const saved = localStorage.getItem("pubmed_sessions_final");
    return saved ? JSON.parse(saved) : [];
  });
  const [currentSessionId, setCurrentSessionId] = useState(null);

  useEffect(() => { if (sessions.length === 0) createNewSession(); else if (!currentSessionId) setCurrentSessionId(sessions[0].id); }, []);
  useEffect(() => localStorage.setItem("pubmed_sessions_final", JSON.stringify(sessions)), [sessions]);
  useEffect(() => {
    const currentSession = sessions.find(s => s.id === currentSessionId);
    if (currentSession) setCurrentReferences(currentSession.currentReferences || []);
  }, [currentSessionId, sessions]);

  const createNewSession = () => {
    const newSession = { id: Date.now().toString(), title: "新对话", messages: [], currentReferences: [], timestamp: Date.now() };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
  };
  const deleteSession = (e, id) => {
    e.stopPropagation();
    if (window.confirm("确定删除该对话？")) {
      const newSessions = sessions.filter(s => s.id !== id);
      setSessions(newSessions);
      if (newSessions.length === 0) createNewSession(); else if (id === currentSessionId) setCurrentSessionId(newSessions[0].id);
    }
  };
  const startRename = (e, session) => { e.stopPropagation(); setEditingSessionId(session.id); setEditTitleInput(session.title); };
  const confirmRename = () => { if (editTitleInput.trim()) setSessions(prev => prev.map(s => s.id === editingSessionId ? { ...s, title: editTitleInput } : s)); setEditingSessionId(null); };
  const getCurrentSession = () => sessions.find(s => s.id === currentSessionId) || {};
  const messages = getCurrentSession().messages || [];

  const handleSend = async () => {
    if (!query.trim()) return;
    const userMsg = { role: 'user', content: query };
    const tempSessionId = currentSessionId;
    setSessions(prev => prev.map(s => {
      if (s.id === tempSessionId) {
        const newTitle = (s.messages.length === 0 && s.title === "新对话") ? query.slice(0, 15) + "..." : s.title;
        return { ...s, title: newTitle, messages: [...s.messages, userMsg] };
      }
      return s;
    }));
    setQuery(""); setIsLoading(true);

    try {
      const response = await fetch('https://my-pubmed-api.onrender.com/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query, api_key: userApiKey })
      });
      const data = await response.json();
      setSessions(prev => prev.map(s => {
        if (s.id === tempSessionId) {
          const aiMsg = { role: 'assistant', content: "", reasoning: data.reasoning, references: data.references };
          return { ...s, messages: [...s.messages, aiMsg], currentReferences: data.references || [] };
        }
        return s;
      }));
      const fullText = data.answer;
      let i = 0;
      const interval = setInterval(() => {
        if (i >= fullText.length) { clearInterval(interval); setIsLoading(false); return; }
        const currentText = fullText.slice(0, i + 2); i += 2;
        setSessions(prev => prev.map(s => {
          if (s.id === tempSessionId) {
            const msgs = [...s.messages];
            const lastMsg = msgs[msgs.length - 1];
            if (lastMsg && lastMsg.role === 'assistant') lastMsg.content = currentText;
            return { ...s, messages: msgs };
          }
          return s;
        }));
      }, 20);
    } catch (error) { console.error(error); setIsLoading(false); }
  };
  const handleSaveKey = (e) => { const val = e.target.value; setUserApiKey(val); localStorage.setItem("deepseek_api_key", val); };
  const handleCitationClick = (id) => { setActiveRefId(id); const el = sidebarRefs.current[id]; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  return (
    // 关键修改：去掉了全局的 select-none
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
      {/* 1. 左侧历史侧边栏 */}
      <div style={{ width: leftWidth }} className="bg-gray-900 text-gray-200 flex flex-col shrink-0 relative transition-none select-none">
        <div className="p-4"><button onClick={createNewSession} className="w-full flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-white p-3 rounded-lg border border-gray-700 transition-colors shadow-sm"><Plus size={18} /> <span className="text-sm font-medium">新建对话</span></button></div>
        <div className="flex-1 overflow-y-auto px-2 space-y-1 custom-scrollbar">{sessions.map(session => ( <div key={session.id} onClick={() => setCurrentSessionId(session.id)} className={cn("group flex items-center justify-between p-3 rounded-lg cursor-pointer text-sm transition-colors", currentSessionId === session.id ? "bg-blue-900/40 text-blue-100 border border-blue-800/50" : "hover:bg-gray-800/50 text-gray-400 hover:text-gray-200")}> <div className="flex items-center gap-3 overflow-hidden"> <MessageSquare size={16} className="shrink-0" /> {editingSessionId === session.id ? (<input autoFocus className="bg-gray-950 text-white px-1 py-0.5 rounded border border-blue-500 w-24 outline-none text-xs" value={editTitleInput} onChange={e => setEditTitleInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && confirmRename()} onBlur={confirmRename} onClick={e => e.stopPropagation()} />) : (<span className="truncate">{session.title}</span>)} </div> {editingSessionId !== session.id && (<div className={cn("flex items-center gap-1", currentSessionId === session.id ? "opacity-100" : "opacity-0 group-hover:opacity-100")}> <button onClick={(e) => startRename(e, session)} className="p-1 hover:text-white text-gray-500 transition-colors"><Edit2 size={12} /></button> <button onClick={(e) => deleteSession(e, session.id)} className="p-1 hover:text-red-400 text-gray-500 transition-colors"><Trash2 size={12} /></button> </div>)} </div>))}</div>
        <div className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-500/50 z-50 transition-colors" onMouseDown={startResizingLeft} />
      </div>

      {/* 2. 中间主区域 */}
      <div className="flex-1 flex flex-col h-full bg-white relative z-10 min-w-0">
        <header className="flex items-center justify-between px-4 py-3 border-b bg-white select-none">
          <div className="flex items-center gap-3"><div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shrink-0"><Bot size={20} /></div><h1 className="font-bold text-gray-800 text-lg truncate">{getCurrentSession().title || "DeepPubMed"}</h1></div>
          <button onClick={() => setShowSettings(!showSettings)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"><Settings size={20} /></button>
          {showSettings && (<div className="absolute top-14 right-4 w-80 bg-white border border-gray-200 shadow-xl rounded-xl p-4 z-50 animate-in fade-in slide-in-from-top-2"> <div className="flex justify-between items-center mb-3"> <h3 className="font-bold text-sm text-gray-700">配置 API Key</h3> <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-600"><X size={16}/></button> </div> <input type="password" value={userApiKey} onChange={handleSaveKey} placeholder="sk-..." className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50" /> </div>)}
        </header>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {messages.length === 0 && (<div className="flex flex-col items-center justify-center h-full text-gray-400 opacity-50 select-none"><BookOpen size={64} className="mb-4" /><p>输入医学关键词...</p></div>)}
          {messages.map((msg, idx) => (<div key={idx} className={cn("flex gap-4", msg.role === 'user' ? "flex-row-reverse" : "")}><div className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 select-none", msg.role === 'user' ? "bg-gray-800 text-white" : "bg-blue-100 text-blue-600")}>{msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}</div><div className={cn("max-w-[95%] rounded-2xl px-4 py-3 shadow-sm text-sm sm:text-base", msg.role === 'user' ? "bg-gray-800 text-white" : "bg-white border border-gray-100")}>{msg.role === 'assistant' && <ThinkingBlock content={msg.reasoning} />}{msg.role === 'assistant' ? <CitationRenderer text={msg.content} onCitationClick={handleCitationClick} /> : <span className="select-text">{msg.content}</span>}</div></div>))}
          {isLoading && <div className="text-center text-sm text-gray-400 animate-pulse select-none">DeepSeek 正在思考 (Bing翻译加速中)...</div>}
        </div>
        <div className="p-4 border-t bg-white select-none"><div className="relative flex items-center max-w-4xl mx-auto border border-gray-300 rounded-xl shadow-sm bg-gray-50"><input type="text" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleSend()} placeholder="输入医学问题..." className="flex-1 px-4 py-3 bg-transparent focus:outline-none select-text" disabled={isLoading} /><button onClick={handleSend} disabled={isLoading || !query.trim()} className="p-2 mr-2 text-white bg-blue-600 rounded-lg"><Send size={20} /></button></div></div>
      </div>

      {/* 3. 右侧参考文献侧边栏 */}
      <div style={{ width: rightWidth }} className="border-l bg-gray-50 flex flex-col shrink-0 relative transition-none">
        <div className="absolute top-0 left-0 w-1 h-full cursor-col-resize hover:bg-blue-500/50 z-50 transition-colors" onMouseDown={startResizingRight} />
        <div className="p-4 border-b bg-white font-bold text-gray-700 flex items-center gap-2 select-none"><BookOpen size={18} /><span>参考文献</span><span className="bg-gray-200 text-gray-600 text-xs px-2 py-0.5 rounded-full ml-auto">{currentReferences.length}</span></div>
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {currentReferences.map((ref) => (
            <ReferenceCard 
              key={ref.id} 
              reference={ref} 
              isActive={activeRefId === ref.id} 
              referenceRef={(el) => (sidebarRefs.current[ref.id] = el)} 
              onMaximize={() => setModalRef(ref)} 
            />
          ))}
        </div>
      </div>

      <ReferenceModal reference={modalRef} onClose={() => setModalRef(null)} />
    </div>
  );
}