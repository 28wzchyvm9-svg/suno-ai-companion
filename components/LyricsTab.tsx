
import React, { useState, useEffect, useRef } from 'react';
import { LyricState, ThemeConfig } from '../types';
import { SUNO_TAGS } from '../constants';
import { convertToHiragana, generateLyrics } from '../services/geminiService';
import { storageService } from '../services/storageService';

interface Props {
  theme: ThemeConfig;
}

const LyricsTab: React.FC<Props> = ({ theme }) => {
  const [state, setState] = useState<LyricState>({
    original: '',
    hiragana: '',
    mode: 'edit',
    activeSubTab: 'original',
  });
  
  const [lines, setLines] = useState<string[]>(['']);
  const [selectedLineIndex, setSelectedLineIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [localTags, setLocalTags] = useState<Record<string, string[]>>(SUNO_TAGS);
  const [customTag, setCustomTag] = useState('');
  const [targetCategory, setTargetCategory] = useState(Object.keys(SUNO_TAGS)[0]);
  
  // State for collapsible tag categories (Default: all collapsed)
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  // State for AI Lyrics Generation Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [isGeneratingLyrics, setIsGeneratingLyrics] = useState(false);

  const lineRefs = useRef<(HTMLTextAreaElement | null)[]>([]);

  useEffect(() => {
    const saved = storageService.getLyrics();
    if (saved) {
      setState(saved);
      if (saved.original) setLines(saved.original.split('\n'));
    }
    // Load custom tags
    const savedTags = storageService.getCustomLyricTags();
    if (savedTags) {
      setLocalTags(savedTags);
    }
  }, []);

  useEffect(() => {
    // Only save custom tags updates, not lyrics content (as per request)
    storageService.saveCustomLyricTags(localTags);
  }, [localTags]);

  useEffect(() => {
    const newOriginal = lines.join('\n');
    storageService.saveLyrics({ ...state, original: newOriginal });
  }, [lines, state]);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      const trimmedText = text.trim();
      if (!trimmedText) return;
      
      const newLines = trimmedText.split(/\r\n|\n|\r/);
      setLines(newLines);
      setSelectedLineIndex(0);
      if (trimmedText.length > 5) {
        triggerConversion(trimmedText);
      }
    } catch (err) {
      setError("クリップボードへのアクセスに失敗しました。");
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(lines.join('\n'));
    alert("コピーしました");
  };

  const handleClearAll = () => {
    if (window.confirm("全ての歌詞を削除しますか？")) {
      setLines(['']);
      setSelectedLineIndex(null);
    }
  };

  const triggerConversion = async (text: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await convertToHiragana(text);
      setState(prev => ({ ...prev, hiragana: result }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateLyrics = async () => {
    if (!aiTopic.trim()) return;
    setIsGeneratingLyrics(true);
    setError(null);
    try {
      const generatedText = await generateLyrics(aiTopic);
      const newLines = generatedText.split(/\r\n|\n|\r/);
      
      setLines(newLines);
      setState(prev => ({ ...prev, activeSubTab: 'original' })); // Switch to original tab to see result
      setShowAiModal(false);
      setAiTopic('');
      
      // Also trigger hiragana conversion for the new lyrics
      triggerConversion(generatedText);
    } catch (e: any) {
      alert(e.message || "歌詞の生成に失敗しました");
    } finally {
      setIsGeneratingLyrics(false);
    }
  };

  const insertTag = (tag: string) => {
    if (state.mode === 'view') return;
    const newLines = [...lines];
    const index = selectedLineIndex !== null ? selectedLineIndex : 0;
    
    // Insert at the beginning of the line
    newLines[index] = `${tag} ${newLines[index]}`.trim();
    setLines(newLines);
    
    // Ensure the selected line remains selected
    setSelectedLineIndex(index);
  };

  const handleAddCustomTag = () => {
    if (!customTag.trim()) return;
    const tagToAdd = customTag.startsWith('[') && customTag.endsWith(']') 
      ? customTag 
      : `[${customTag}]`;

    setLocalTags(prev => ({
      ...prev,
      [targetCategory]: [...prev[targetCategory], tagToAdd]
    }));
    setCustomTag('');
  };

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const adjustHeight = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden relative">
      {/* Subtabs Header */}
      <div className="flex bg-white border-b border-slate-200 shrink-0">
        <button
          onClick={() => setState(s => ({ ...s, activeSubTab: 'original' }))}
          className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all ${
            state.activeSubTab === 'original' ? `text-orange-600 border-orange-500` : 'text-slate-400 border-transparent'
          }`}
        >
          オリジナル歌詞
        </button>
        <button
          onClick={() => {
            setState(s => ({ ...s, activeSubTab: 'hiragana' }));
            if (!state.hiragana && lines.join('\n')) triggerConversion(lines.join('\n'));
          }}
          className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all ${
            state.activeSubTab === 'hiragana' ? `text-orange-600 border-orange-500` : 'text-slate-400 border-transparent'
          }`}
        >
          ✨ ひらがな変換 (AI)
        </button>
      </div>

      {/* Mini Toolbar */}
      <div className="flex justify-between items-center p-2 bg-white border-b border-slate-100 shrink-0 overflow-x-auto gap-2">
        <div className="flex gap-2 items-center shrink-0">
          <button 
             onClick={() => setShowAiModal(true)}
             className="whitespace-nowrap px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1 shrink-0"
          >
             <span className="text-orange-500">✦</span> AI作詞
          </button>
          
          <div className="w-px h-4 bg-slate-300 mx-1 shrink-0"></div>

          <button onClick={handlePaste} className="whitespace-nowrap px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1 shrink-0">
             <span className="text-orange-500">📋</span> 貼付
          </button>
          <button onClick={handleCopy} className="whitespace-nowrap px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1 shrink-0">
             <span className="text-orange-500">📄</span> コピ
          </button>
          <button onClick={handleClearAll} className="whitespace-nowrap px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-bold text-red-500 hover:bg-red-50 flex items-center gap-1 shrink-0">
             <span>🗑️</span> 全削
          </button>
        </div>
        <button 
          onClick={() => setState(s => ({ ...s, mode: s.mode === 'edit' ? 'view' : 'edit' }))}
          className={`whitespace-nowrap px-3 py-1.5 border rounded text-[10px] font-bold flex items-center gap-1 transition-colors shrink-0 ${
            state.mode === 'edit' ? 'bg-orange-500 border-orange-500 text-white' : 'bg-slate-100 border-slate-200 text-slate-500'
          }`}
        >
           <span>{state.mode === 'edit' ? '✏️' : '👁️'}</span> {state.mode === 'edit' ? '編集' : '閲覧'}
        </button>
      </div>

      {/* Split Layout */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0 relative">
        
        {/* Editor Area (Top on mobile, Left on desktop) */}
        <div className="h-[45%] md:h-full md:flex-1 relative flex flex-col bg-slate-50/50 overflow-hidden">
          {isLoading && (
            <div className="absolute inset-x-0 top-0 z-10 bg-orange-100/90 text-orange-700 p-2 text-[10px] font-bold text-center animate-pulse">
              AI変換中...
            </div>
          )}
          {error && <div className="absolute inset-x-0 top-0 z-10 bg-red-100 text-red-700 p-2 text-[10px] text-center">{error}</div>}
          
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {state.activeSubTab === 'original' ? (
              lines.map((line, idx) => (
                <div 
                  key={idx}
                  className={`relative group transition-all duration-200 rounded border flex items-center cursor-pointer ${
                    selectedLineIndex === idx 
                      ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-200 shadow-md z-10' 
                      : 'border-slate-200 bg-white/80 hover:border-slate-300'
                  }`}
                  // Tapping the container selects the line
                  onClick={() => setSelectedLineIndex(idx)}
                >
                  <textarea
                    ref={el => {
                      lineRefs.current[idx] = el;
                      if (el) adjustHeight(el);
                    }}
                    value={line}
                    rows={1}
                    onChange={(e) => {
                      const newLines = [...lines];
                      newLines[idx] = e.target.value;
                      setLines(newLines);
                      adjustHeight(e.target);
                    }}
                    readOnly={state.mode === 'view'}
                    className={`flex-1 p-2 bg-transparent resize-none outline-none text-sm font-mono leading-normal overflow-hidden ${
                      selectedLineIndex === idx ? 'text-slate-900 font-bold' : 'text-slate-700'
                    }`}
                    placeholder={idx === 0 ? "歌詞を入力..." : ""}
                    style={{ fontSize: '14px', minHeight: '38px' }}
                  />
                  <div className="flex flex-col pr-1 opacity-0 group-hover:opacity-100 transition-opacity">
                     <button className="text-[10px] text-slate-300 hover:text-orange-500">▲</button>
                     <button className="text-[10px] text-slate-300 hover:text-orange-500">▼</button>
                  </div>
                </div>
              ))
            ) : (
              state.hiragana.split('\n').map((line, idx) => (
                <div key={idx} className="p-2 bg-white rounded border border-slate-200 text-slate-800 font-mono text-sm min-h-[38px]">
                  {line || <span className="text-slate-200">-</span>}
                </div>
              ))
            )}
            {state.mode === 'edit' && state.activeSubTab === 'original' && (
              <button 
                onClick={() => {
                  const newLines = [...lines, ''];
                  setLines(newLines);
                  setSelectedLineIndex(newLines.length - 1);
                }}
                className="w-full py-2 border border-dashed border-slate-300 rounded text-slate-400 text-xs hover:border-orange-200 hover:text-orange-400 transition-colors"
              >
                +
              </button>
            )}
            <div className="h-10" />
          </div>
        </div>

        {/* Tags Zone (Bottom on mobile, Right on desktop) */}
        {state.mode === 'edit' && (
          <div className="md:w-80 bg-white border-t md:border-t-0 md:border-l border-slate-200 flex flex-col shrink-0 h-[55%] md:h-full overflow-hidden">
            <div className="bg-orange-500 px-3 py-2 flex justify-between items-center shrink-0">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">SUNOタグ</h3>
              <span className="text-[9px] text-orange-100">タップで展開</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-3 bg-slate-50/50">
              <div className="space-y-2">
                {Object.entries(localTags).map(([category, tags]) => {
                  const isExpanded = expandedCategories[category];
                  return (
                    <div key={category} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm transition-all">
                        <button 
                            onClick={() => toggleCategory(category)}
                            className="w-full flex items-center justify-between px-3 py-2.5 bg-white hover:bg-slate-50 transition-colors"
                        >
                             <div className="flex items-center gap-2">
                                <div className={`w-1 h-3 rounded-full transition-colors ${isExpanded ? 'bg-orange-500' : 'bg-slate-300'}`}></div>
                                <h4 className={`text-[11px] font-bold ${isExpanded ? 'text-slate-800' : 'text-slate-500'}`}>{category}</h4>
                             </div>
                             <span className="text-[10px] text-slate-400">
                                {isExpanded ? '▲' : '▼'}
                             </span>
                        </button>
                        
                        {isExpanded && (
                            <div className="p-2 bg-slate-50 border-t border-slate-100 grid grid-cols-3 gap-1.5 animate-in slide-in-from-top-1 duration-200">
                                {(tags as string[]).map(tag => (
                                    <button
                                    key={tag}
                                    onClick={() => insertTag(tag)}
                                    className="px-1 py-2 text-[9px] font-bold rounded border border-orange-100 bg-white text-orange-600 hover:bg-orange-50 hover:border-orange-200 transition-all active:scale-95 truncate text-center shadow-sm"
                                    title={tag}
                                    >
                                    {tag.replace(/[\[\]]/g, '')}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                  );
                })}
              </div>

              {/* Custom Tag Form */}
              <div className="mt-4 pt-4 border-t border-slate-200">
                <h4 className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">カスタム登録</h4>
                <div className="flex flex-col gap-1.5">
                  <div className="flex gap-1.5">
                    <select 
                      value={targetCategory} 
                      onChange={(e) => setTargetCategory(e.target.value)}
                      className="w-[70px] px-1 py-1.5 text-[9px] border border-slate-200 rounded outline-none bg-slate-50 text-slate-600 font-bold"
                    >
                      {Object.keys(localTags).map(key => (
                        <option key={key} value={key}>{key.split(' ')[0]}</option>
                      ))}
                    </select>
                    <input 
                      type="text" 
                      value={customTag}
                      onChange={(e) => setCustomTag(e.target.value)}
                      placeholder="例: Sad Piano"
                      className="flex-1 px-2 py-1.5 text-[10px] border border-slate-200 rounded focus:ring-1 focus:ring-orange-300 outline-none"
                    />
                    <button 
                      onClick={handleAddCustomTag}
                      disabled={!customTag.trim()}
                      className="px-2 py-1.5 rounded bg-orange-500 text-white text-[10px] font-bold active:scale-95 disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AI Lyrics Generation Modal */}
        {showAiModal && (
          <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-start justify-center p-4 pt-16">
             <div className="bg-white w-full max-w-sm rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200">
               <div className="bg-orange-500 p-3 flex justify-between items-center">
                  <div className="flex items-center gap-2 text-white">
                    <span className="font-bold text-sm">✨ AI自動作詞</span>
                  </div>
                  <button onClick={() => setShowAiModal(false)} className="text-orange-100 hover:text-white">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
               </div>
               <div className="p-4">
                  <p className="text-xs text-slate-500 mb-3">
                    テーマやキーワードを入力すると、AIが曲の構成を含めた歌詞を自動生成します。
                    <br/><span className="text-[10px] text-orange-500">※現在の歌詞は上書きされます</span>
                  </p>
                  <textarea
                    autoFocus
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    onKeyDown={(e) => {
                       if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                         handleGenerateLyrics();
                       }
                    }}
                    placeholder="例: 夏の終わりの失恋、海辺、花火..."
                    className="w-full h-24 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 resize-none mb-4"
                  />
                  <button
                    onClick={handleGenerateLyrics}
                    disabled={!aiTopic.trim() || isGeneratingLyrics}
                    className="w-full py-2.5 rounded-lg bg-orange-500 text-white font-bold text-sm shadow-sm hover:bg-orange-600 disabled:opacity-50 flex justify-center items-center gap-2 transition-all active:scale-95"
                  >
                    {isGeneratingLyrics ? (
                       <>
                         <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                         生成中...
                       </>
                    ) : (
                       '作成する'
                    )}
                  </button>
               </div>
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LyricsTab;
