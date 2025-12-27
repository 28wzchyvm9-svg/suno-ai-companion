
import React, { useState, useEffect, useRef } from 'react';
import { TabId, ThemeColor, ThemeConfig, PromptLog } from './types';
import { THEMES } from './constants';
import { storageService } from './services/storageService';
import LyricsTab from './components/LyricsTab';
import PromptTab from './components/PromptTab';
import CreationTab from './components/CreationTab';
import ChatTab from './components/ChatTab';

// Define Tab Configuration (Content & Icon) separately from Order
const TAB_CONFIG = {
  [TabId.CHAT]: { 
    id: TabId.CHAT, 
    label: 'Chat', 
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg> 
  },
  [TabId.LYRICS]: { 
    id: TabId.LYRICS, 
    label: 'Lyrics', 
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" /></svg> 
  },
  [TabId.PROMPT]: { 
    id: TabId.PROMPT, 
    label: 'Prompt', 
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg> 
  },
  [TabId.CREATION]: { 
    id: TabId.CREATION, 
    label: 'Visualize', 
    icon: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> 
  },
};

// Default Order: Lyrics -> Prompt -> Creation -> Chat
const DEFAULT_TAB_ORDER = [TabId.LYRICS, TabId.PROMPT, TabId.CREATION, TabId.CHAT];

const App: React.FC = () => {
  // Initialize tab order from storage or default
  const [tabOrder, setTabOrder] = useState<TabId[]>(() => {
    const saved = storageService.getTabOrder();
    return (saved && saved.length === 4) ? saved : DEFAULT_TAB_ORDER;
  });

  // Initialize active tab to the first one in the order
  const [activeTab, setActiveTab] = useState<TabId>(() => tabOrder[0]);
  
  const [themeName, setThemeName] = useState<ThemeColor>('orange');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  
  // API Key State
  const [apiKey, setApiKey] = useState<string>('');
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');
  const [isKeyVisible, setIsKeyVisible] = useState(false);

  // History State
  const [promptLogs, setPromptLogs] = useState<PromptLog[]>([]);

  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 1. Theme Check
    const savedTheme = storageService.getTheme();
    if (savedTheme && THEMES[savedTheme]) {
      setThemeName(savedTheme);
    }
    
    // 2. API Key Check
    const storedKey = storageService.getApiKey();
    const envKey = process.env.API_KEY; // Fallback for dev

    if (storedKey) {
      setApiKey(storedKey);
    } else if (envKey) {
      setApiKey(envKey);
    } else {
      setShowApiKeyModal(true);
    }
  }, []);

  // Close settings when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
    };
    if (isSettingsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSettingsOpen]);

  useEffect(() => {
    if (isHistoryOpen) {
      setPromptLogs(storageService.getPromptLogs());
    }
  }, [isHistoryOpen]);

  const changeTheme = (name: ThemeColor) => {
    setThemeName(name);
    storageService.saveTheme(name);
  };

  const handleSaveApiKey = () => {
    if (!tempApiKey.trim()) return;
    storageService.saveApiKey(tempApiKey.trim());
    setApiKey(tempApiKey.trim());
    setShowApiKeyModal(false);
    setTempApiKey('');
  };

  const handleClearApiKey = () => {
    if(window.confirm("APIキーを削除しますか？\n再入力が必要になります。")) {
      storageService.removeApiKey();
      setApiKey('');
      setTempApiKey('');
      setShowApiKeyModal(true);
      setIsSettingsOpen(false);
    }
  };

  const moveTab = (index: number, direction: -1 | 1) => {
    const newOrder = [...tabOrder];
    const targetIndex = index + direction;
    
    // Bounds check
    if (targetIndex < 0 || targetIndex >= newOrder.length) return;
    
    // Swap
    [newOrder[index], newOrder[targetIndex]] = [newOrder[targetIndex], newOrder[index]];
    
    setTabOrder(newOrder);
    storageService.saveTabOrder(newOrder);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("コピーしました");
  };

  const currentTheme: ThemeConfig = THEMES[themeName];

  return (
    <div className={`flex flex-col h-[100dvh] bg-slate-50 overflow-hidden`}>
      {/* Header */}
      <header className="bg-white border-b border-slate-200 z-20 shrink-0">
        <div className="flex items-center justify-between px-4 md:px-6 h-14">
          <div className="flex items-center gap-2">
             <div className={`w-7 h-7 rounded-lg ${currentTheme.primary} flex items-center justify-center text-white font-bold text-base`}>S</div>
             <h1 className="font-bold text-slate-800 tracking-tight text-lg">Suno AI Companion</h1>
          </div>
          
          <div className="flex items-center gap-1">
            {/* History/Notebook Button */}
            <button 
              onClick={() => setIsHistoryOpen(true)}
              className="p-2 rounded-full hover:bg-slate-100 transition-colors text-slate-500 hover:text-orange-500"
              title="履歴ノート"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </button>

            {/* Settings Button */}
            <div className="relative" ref={settingsRef}>
              <button 
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className={`p-2 rounded-full hover:bg-slate-100 transition-colors ${isSettingsOpen ? 'bg-slate-100' : ''}`}
              >
                <svg className="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>

              {/* Settings Dropdown */}
              {isSettingsOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 p-4 z-50 animate-in fade-in slide-in-from-top-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase mb-3">テーマカラー</h3>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {(Object.keys(THEMES) as ThemeColor[]).map((c) => (
                      <button
                        key={c}
                        onClick={() => changeTheme(c)}
                        className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${THEMES[c].primary} ${themeName === c ? 'border-slate-800 scale-110' : 'border-transparent'}`}
                        aria-label={`Select ${c} theme`}
                      />
                    ))}
                  </div>

                  {/* Tab Ordering Section */}
                  <h3 className="text-xs font-bold text-slate-400 uppercase mb-2 border-t border-slate-100 pt-3">タブ並び順</h3>
                  <div className="space-y-1.5 mb-2">
                    {tabOrder.map((tabId, index) => (
                      <div key={tabId} className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400 scale-75">{TAB_CONFIG[tabId].icon}</span>
                          <span className="text-xs font-bold text-slate-700">{TAB_CONFIG[tabId].label}</span>
                        </div>
                        <div className="flex gap-1">
                          <button 
                            disabled={index === 0} 
                            onClick={(e) => {e.stopPropagation(); moveTab(index, -1);}} 
                            className="w-5 h-5 flex items-center justify-center rounded bg-white border border-slate-200 text-[10px] text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                          >
                            ↑
                          </button>
                          <button 
                            disabled={index === tabOrder.length - 1} 
                            onClick={(e) => {e.stopPropagation(); moveTab(index, 1);}} 
                            className="w-5 h-5 flex items-center justify-center rounded bg-white border border-slate-200 text-[10px] text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                          >
                            ↓
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[9px] text-slate-400 text-center mb-2">左から順に並びます (↑=左, ↓=右)</p>
                  
                  <div className="border-t border-slate-100 pt-3">
                    <button 
                      onClick={handleClearApiKey}
                      className="w-full text-left text-xs font-bold text-red-500 hover:text-red-600 flex items-center gap-1"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      APIキーを削除
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top Tabs */}
        <div className="flex px-4 md:px-6 gap-6 overflow-x-auto hide-scrollbar">
          {tabOrder.map((tabId) => {
            const tab = TAB_CONFIG[tabId];
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 pt-1 text-sm font-bold flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id 
                    ? `${currentTheme.text} ${currentTheme.border}` 
                    : 'text-slate-400 border-transparent hover:text-slate-600'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Area: Keep all tabs mounted but hidden to preserve state */}
      <main className="flex-1 relative overflow-hidden bg-slate-50">
        <div className={`h-full w-full ${activeTab === TabId.CHAT ? 'block' : 'hidden'}`}>
           <ChatTab theme={currentTheme} />
        </div>
        <div className={`h-full w-full ${activeTab === TabId.LYRICS ? 'block' : 'hidden'}`}>
           <LyricsTab theme={currentTheme} />
        </div>
        <div className={`h-full w-full ${activeTab === TabId.PROMPT ? 'block' : 'hidden'}`}>
           <PromptTab theme={currentTheme} />
        </div>
        <div className={`h-full w-full ${activeTab === TabId.CREATION ? 'block' : 'hidden'}`}>
           <CreationTab theme={currentTheme} />
        </div>
      </main>

      {/* History Modal */}
      {isHistoryOpen && (
        <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-sm h-full bg-white shadow-2xl animate-in slide-in-from-right duration-200 flex flex-col">
            <div className={`p-4 ${currentTheme.lightBg} border-b border-slate-200 flex justify-between items-center shrink-0`}>
              <div className="flex items-center gap-2">
                 <svg className={`w-5 h-5 ${currentTheme.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                 </svg>
                 <h2 className="font-bold text-slate-800">プロンプト履歴</h2>
              </div>
              <button onClick={() => setIsHistoryOpen(false)} className="p-1 rounded hover:bg-black/5">
                <svg className="w-6 h-6 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
               {promptLogs.length === 0 ? (
                 <div className="text-center text-slate-400 py-10 text-sm">
                   履歴はまだありません。<br/>Promptタブで生成するとここに保存されます。
                 </div>
               ) : (
                 promptLogs.map(log => (
                   <div key={log.id} className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm hover:border-orange-200 transition-colors">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(log.timestamp).toLocaleString('ja-JP', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <div className="flex gap-1">
                           <button onClick={() => copyToClipboard(log.english)} className="text-[10px] bg-slate-100 px-2 py-1 rounded hover:bg-orange-100 text-slate-600 hover:text-orange-600 font-bold transition-colors">
                             English
                           </button>
                        </div>
                      </div>
                      <p className="text-xs font-mono text-slate-700 break-words leading-relaxed mb-2 bg-slate-50 p-2 rounded">
                        {log.english}
                      </p>
                      {log.artist && (
                        <div className="text-[10px] text-slate-500 flex gap-1 mb-1">
                          <span className="font-bold">Artist:</span> {log.artist}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1 mt-1">
                        {log.tags.slice(0, 4).map(t => (
                          <span key={t} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
                            {t}
                          </span>
                        ))}
                        {log.tags.length > 4 && <span className="text-[9px] text-slate-400">+{log.tags.length - 4}</span>}
                      </div>
                   </div>
                 ))
               )}
            </div>
          </div>
        </div>
      )}

      {/* API Key Modal Overlay */}
      {showApiKeyModal && (
        <div className="absolute inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className={`h-2 w-full ${currentTheme.primary}`}></div>
            <div className="p-8">
              <div className="flex items-center justify-center gap-3 mb-6">
                 <div className={`w-10 h-10 rounded-xl ${currentTheme.primary} flex items-center justify-center text-white font-bold text-xl`}>S</div>
                 <h2 className="text-xl font-bold text-slate-800">APIキーの設定</h2>
              </div>
              
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Gemini APIを利用するために、Google AI StudioのAPIキーが必要です。<br/>
                <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className={`font-bold underline ${currentTheme.text}`}>
                  こちらから取得できます
                </a>
              </p>

              <div className="relative mb-4">
                <input
                  type={isKeyVisible ? "text" : "password"}
                  value={tempApiKey}
                  onChange={(e) => setTempApiKey(e.target.value)}
                  placeholder="APIキーを入力 (AI...)"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-300 pr-12 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setIsKeyVisible(!isKeyVisible)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  {isKeyVisible ? (
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                     </svg>
                  ) : (
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                     </svg>
                  )}
                </button>
              </div>

              <button
                onClick={handleSaveApiKey}
                disabled={!tempApiKey}
                className={`w-full py-3 rounded-lg text-white font-bold shadow-md transition-all active:scale-95 disabled:opacity-50 ${currentTheme.primary}`}
              >
                保存して開始
              </button>

              <div className="mt-4 flex items-start gap-2 text-[10px] text-slate-400 bg-slate-50 p-3 rounded border border-slate-100">
                <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <p>
                  入力されたAPIキーは、お使いのブラウザのローカルストレージ（Local Storage）にのみ保存されます。
                  外部サーバーに送信されることはありません。
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
