import React, { useState, useEffect, useRef } from 'react';
import { PromptState, ThemeConfig, PromptLog } from '../types';
import { STYLE_CATEGORIES } from '../constants';
import { analyzeArtistStyle, generateSunoPrompt, previewVoice, analyzeAudioFile, getVoiceSettings } from '../services/geminiService';
import { storageService } from '../services/storageService';

interface Props {
  theme: ThemeConfig;
}

const PromptTab: React.FC<Props> = ({ theme }) => {
  const [state, setState] = useState<PromptState>({
    gender: 0,
    range: 0,
    artistInput: '',
    selectedTags: [],
    generatedPrompt: '',
    japanesePrompt: '',
    isProcessing: false,
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  
  // Local state for collapsible categories and custom tags
  const [localCategories, setLocalCategories] = useState(STYLE_CATEGORIES);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [customTagInputs, setCustomTagInputs] = useState<Record<string, string>>({});
  
  const padRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // AudioContext for advanced playback (Pitch shift/Detune)
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    const saved = storageService.getPromptState();
    if (saved) setState(saved);
    // Load custom tags
    const savedTags = storageService.getCustomPromptTags();
    if (savedTags) setLocalCategories(savedTags);

    // Initialize AudioContext safely
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioContextRef.current = new AudioContext();
    }

    return () => {
      // Cleanup audio context on unmount
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    storageService.savePromptState(state);
  }, [state]);

  useEffect(() => {
    storageService.saveCustomPromptTags(localCategories);
  }, [localCategories]);

  const handlePadMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    let x = ((clientX - rect.left) / rect.width) * 200 - 100;
    // Top is High Pitch (+100), Bottom is Low Pitch (-100)
    let y = -(((clientY - rect.top) / rect.height) * 200 - 100);

    x = Math.max(-100, Math.min(100, x));
    y = Math.max(-100, Math.min(100, y));

    setState(prev => ({ 
      ...prev, 
      gender: Math.round(x), 
      range: Math.round(y),
      // Do NOT clear prompt here to allow tweaking voice without regenerating text every time
      // But we will use current params for Voice Preview
    }));
  };

  const handleArtistAnalyze = async () => {
    if (!state.artistInput) return;
    setState(prev => ({ ...prev, isProcessing: true }));
    try {
      const analysis = await analyzeArtistStyle(state.artistInput);
      setState(prev => ({
        ...prev,
        gender: analysis.gender,
        range: analysis.range,
        selectedTags: [...new Set([...prev.selectedTags, ...analysis.tags])],
        generatedPrompt: '', // Clear old prompt on new analysis
        japanesePrompt: '',
        isProcessing: false
      }));
    } catch (e: any) {
      console.error(e);
      alert(e.message || "分析に失敗しました");
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const handleGenerate = async () => {
    setState(prev => ({ ...prev, isProcessing: true }));
    try {
      const result = await generateSunoPrompt(state.gender, state.range, state.selectedTags, state.artistInput);
      setState(prev => ({ 
        ...prev, 
        generatedPrompt: result.english,
        japanesePrompt: result.japanese,
        isProcessing: false 
      }));

      const log: PromptLog = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        artist: state.artistInput,
        tags: state.selectedTags,
        english: result.english,
        japanese: result.japanese
      };
      storageService.addPromptLog(log);

    } catch (e: any) {
      console.error(e);
      alert(e.message || "プロンプト生成に失敗しました");
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const toggleTag = (tagValue: string) => {
    setState(prev => {
      const tags = prev.selectedTags.includes(tagValue)
        ? prev.selectedTags.filter(t => t !== tagValue)
        : [...prev.selectedTags, tagValue];
      return { 
        ...prev, 
        selectedTags: tags,
        // Keep current prompt if just toggling tags, user can regenerate manually
      };
    });
  };

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const handleAddCustomTag = (category: string) => {
    const val = customTagInputs[category]?.trim();
    if (!val) return;

    // Add to local categories if not exists to update the UI list
    const exists = localCategories[category].some(t => t.value.toLowerCase() === val.toLowerCase());
    
    if (!exists) {
       setLocalCategories(prev => ({
         ...prev,
         [category]: [...prev[category], { label: val, value: val }]
       }));
    }

    // Select it automatically
    if (!state.selectedTags.includes(val)) {
       toggleTag(val);
    }
    
    // Clear input
    setCustomTagInputs(prev => ({ ...prev, [category]: '' }));
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(',')[1];
      setState(prev => ({ ...prev, isProcessing: true }));
      try {
        const result = await analyzeAudioFile(base64, file.type);
        setState(prev => ({
           ...prev,
           gender: result.gender,
           range: result.range,
           selectedTags: [...new Set([...prev.selectedTags, ...result.tags])],
           generatedPrompt: '',
           japanesePrompt: '',
           isProcessing: false
        }));
      } catch (err: any) {
        alert(err.message || "音声分析に失敗しました");
        setState(prev => ({ ...prev, isProcessing: false }));
      }
    };
    reader.readAsDataURL(file);
  };

  const playPreview = async () => {
    if (isPlaying || loadingAudio || state.isProcessing) return;
    setLoadingAudio(true);
    
    // Ensure AudioContext is running
    if (audioContextRef.current?.state === 'suspended') {
      await audioContextRef.current.resume();
    }
    
    try {
      // 1. One-Tap Flow: If no prompt exists, generate it first
      let currentGeneratedPrompt = state.generatedPrompt;
      
      if (!currentGeneratedPrompt) {
        const result = await generateSunoPrompt(state.gender, state.range, state.selectedTags, state.artistInput);
        
        setState(prev => ({ 
          ...prev, 
          generatedPrompt: result.english,
          japanesePrompt: result.japanese
        }));
        
        currentGeneratedPrompt = result.english;
        
        // Log history
        const log: PromptLog = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            artist: state.artistInput,
            tags: state.selectedTags,
            english: result.english,
            japanese: result.japanese
        };
        storageService.addPromptLog(log);
      }

      // 2. Determine Voice & Pitch Settings
      // This uses Gender/Range to pick from 5 voices AND calculate a pitch shift
      const { voiceName, detune } = getVoiceSettings(state.gender, state.range);
      
      const speechText = "生成されたプロンプトのイメージ音声です。";

      // 3. Request TTS (returns ArrayBuffer)
      const arrayBuffer = await previewVoice(speechText, voiceName);
      
      if (!audioContextRef.current) {
         // Fallback re-init
         audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      // 4. Decode Audio Data
      const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
      
      // 5. Setup Source Node
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      
      // 6. Apply Detune (Pitch Shift) for infinite variety
      if (source.detune) {
        source.detune.value = detune; 
      } else {
        // Fallback for older browsers: playbackRate
        // 100 cents = 1 semitone = approx 5.9% speed change
        // rate = 2 ^ (cents / 1200)
        source.playbackRate.value = Math.pow(2, detune / 1200);
      }
      
      source.connect(audioContextRef.current.destination);
      sourceNodeRef.current = source;

      source.onended = () => {
        setIsPlaying(false);
      };
      
      setIsPlaying(true);
      setLoadingAudio(false);
      
      source.start(0);

    } catch (e: any) {
      console.error("Preview failed:", e);
      alert(e.message || "プレビュー生成に失敗しました。");
      setLoadingAudio(false);
      setIsPlaying(false);
    }
  };

  const stopPreview = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {}
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto overflow-x-hidden">
      <div className="flex flex-col md:flex-row pb-32">
        
        {/* Left Control Column */}
        <div className="w-full md:w-1/2 p-4 flex flex-col gap-6 shrink-0">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-center mb-3">
               <h3 className="text-xs font-bold text-slate-400 uppercase">声質・音域</h3>
               <button 
                 onClick={isPlaying ? stopPreview : playPreview} 
                 disabled={loadingAudio || state.isProcessing} 
                 className={`text-xs font-bold ${theme.text} flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors shadow-sm border border-slate-100 min-w-[100px] justify-center`}
               >
                  {loadingAudio ? (
                    <span className="opacity-50 flex items-center gap-1">
                       <span className="w-2 h-2 rounded-full bg-current animate-ping"></span>
                       生成中
                    </span>
                  ) : isPlaying ? (
                    <span className="flex items-center gap-1 animate-pulse text-red-500">
                      ■ 停止
                    </span>
                  ) : (
                    `▶ ${state.generatedPrompt ? '試聴する' : '生成して試聴'}`
                  )}
               </button>
            </div>
            {/* XY Pad */}
            <div className="relative aspect-square w-full max-w-[180px] mx-auto bg-slate-100 rounded border border-slate-200 cursor-crosshair touch-none"
                 ref={padRef}
                 onMouseDown={(e) => {
                   const moveHandler = (ev: MouseEvent) => handlePadMove(ev as unknown as React.MouseEvent);
                   const upHandler = () => {
                     window.removeEventListener('mousemove', moveHandler);
                     window.removeEventListener('mouseup', upHandler);
                   };
                   window.addEventListener('mousemove', moveHandler);
                   window.addEventListener('mouseup', upHandler);
                   handlePadMove(e);
                 }}
                 onTouchMove={handlePadMove}
            >
               <div className="absolute top-1/2 left-0 w-full h-px bg-slate-300"></div>
               <div className="absolute left-1/2 top-0 h-full w-px bg-slate-300"></div>
               <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] text-slate-400 font-bold">高音 (High)</span>
               <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] text-slate-400 font-bold">低音 (Low)</span>
               <span className="absolute top-1/2 left-1 -translate-y-1/2 text-[9px] text-slate-400 font-bold -rotate-90">男性</span>
               <span className="absolute top-1/2 right-1 -translate-y-1/2 text-[9px] text-slate-400 font-bold rotate-90">女性</span>
               <div className={`absolute w-4 h-4 rounded-full border-2 border-white shadow-md transform -translate-x-1/2 -translate-y-1/2 ${theme.primary}`}
                 style={{ left: `${(state.gender + 100) / 2}%`, top: `${(-state.range + 100) / 2}%` }}
               />
            </div>
            <div className="mt-2 text-center text-[10px] text-slate-400 font-mono">
               Gender: {state.gender}, Pitch: {state.range}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-2 uppercase">アーティスト・スタイル分析</label>
                <div className="flex gap-2 w-full">
                  <input 
                    type="text" 
                    value={state.artistInput} 
                    onChange={(e) => setState(s => ({...s, artistInput: e.target.value}))}
                    placeholder="例: King Gnu, Ado..." 
                    className="flex-1 min-w-0 px-3 py-2 border rounded text-base md:text-sm outline-none focus:ring-1 focus:ring-slate-200"
                  />
                  <button 
                    onClick={handleArtistAnalyze} 
                    disabled={state.isProcessing} 
                    className={`shrink-0 px-4 py-2 rounded text-white text-xs font-bold ${theme.secondary} disabled:opacity-50 whitespace-nowrap`}
                  >
                    分析
                  </button>
                </div>
              </div>
              <div className="border-t border-slate-100 pt-4">
                 <input type="file" accept="audio/*" ref={fileInputRef} onChange={handleAudioUpload} className="hidden" />
                 <button onClick={() => fileInputRef.current?.click()} disabled={state.isProcessing} className="w-full py-2 border border-dashed border-slate-300 rounded text-slate-500 text-xs hover:bg-slate-50">
                   + 音声ファイルから分析
                 </button>
              </div>
          </div>
        </div>

        {/* Right Content Column */}
        <div className="w-full md:w-1/2 p-4 bg-white md:border-l border-slate-200 flex flex-col gap-6">
           <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2 uppercase mb-4">スタイルタグ</h3>
              {Object.entries(localCategories).map(([category, tagsVal]) => {
                const tags = tagsVal as typeof STYLE_CATEGORIES[string];
                const isExpanded = expandedCategories[category];
                const inputValue = customTagInputs[category] || '';
                const selectedCount = tags.filter(t => state.selectedTags.includes(t.value)).length;

                return (
                  <div key={category} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <button 
                        onClick={() => toggleCategory(category)}
                        className="w-full flex items-center justify-between px-3 py-3 bg-white hover:bg-slate-50 transition-colors"
                    >
                         <div className="flex items-center gap-2">
                            <h4 className={`text-[10px] font-bold uppercase ${theme.text}`}>{category}</h4>
                            {selectedCount > 0 && !isExpanded && (
                              <span className={`text-[9px] px-1.5 py-0.5 rounded-full text-white ${theme.primary}`}>
                                {selectedCount}
                              </span>
                            )}
                         </div>
                         <span className="text-[10px] text-slate-400">
                            {isExpanded ? '▲' : '▼'}
                         </span>
                    </button>
                    
                    {isExpanded && (
                        <div className="p-3 bg-slate-50 border-t border-slate-100">
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {tags.map(tag => (
                                <button key={tag.value} onClick={() => toggleTag(tag.value)} className={`px-2 py-1 rounded-full text-[10px] font-medium transition-all ${
                                    state.selectedTags.includes(tag.value) ? `${theme.primary} text-white shadow-sm` : `bg-white border border-slate-200 text-slate-500 hover:bg-slate-100`
                                }`}>
                                    {tag.label}
                                </button>
                                ))}
                            </div>
                            {/* Custom Input */}
                            <div className="flex gap-2">
                                <input 
                                    type="text" 
                                    value={inputValue}
                                    onChange={(e) => setCustomTagInputs(prev => ({ ...prev, [category]: e.target.value }))}
                                    placeholder="カスタムタグ (例: Epic)"
                                    className="flex-1 px-2 py-1.5 text-[10px] border border-slate-200 rounded outline-none focus:border-slate-400"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddCustomTag(category);
                                        }
                                    }}
                                />
                                <button 
                                    onClick={() => handleAddCustomTag(category)}
                                    disabled={!inputValue.trim()}
                                    className={`px-3 py-1.5 rounded text-white text-[10px] font-bold ${theme.secondary} disabled:opacity-50`}
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    )}
                  </div>
                );
              })}
           </div>

           <div className="mt-4 pt-6 border-t border-slate-100 space-y-4">
             <button onClick={handleGenerate} disabled={state.isProcessing} className={`w-full py-3 rounded-lg text-white font-bold text-sm shadow-md ${theme.primary} disabled:opacity-70`}>
               {state.isProcessing ? 'プロンプト生成中...' : 'プロンプト生成'}
             </button>
             
             {/* Result Section */}
             <div className="space-y-3">
               <div className="bg-slate-50 p-3 rounded border border-slate-200 relative group">
                 <div className="flex justify-between items-center mb-1">
                    <span className="text-[9px] font-bold text-slate-400">生成結果 (英語) - Suno用</span>
                    <button onClick={() => {navigator.clipboard.writeText(state.generatedPrompt); alert("コピーしました");}} className="text-[9px] text-orange-500 font-bold opacity-0 group-hover:opacity-100 transition-opacity">コピー</button>
                 </div>
                 <div className="text-xs font-mono text-slate-700 leading-relaxed break-words whitespace-pre-wrap">
                   {state.generatedPrompt || "プロンプトがここに表示されます"}
                 </div>
               </div>
               
               {state.japanesePrompt && (
                 <div className="bg-orange-50/50 p-3 rounded border border-orange-100">
                    <span className="text-[9px] font-bold text-orange-400 block mb-1">日本語訳・解説</span>
                    <div className="text-xs text-slate-600 leading-relaxed">
                      {state.japanesePrompt}
                    </div>
                 </div>
               )}
             </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default PromptTab;