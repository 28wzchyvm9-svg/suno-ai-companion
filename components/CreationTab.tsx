
import React, { useState } from 'react';
import { GeneratedImage, ThemeConfig, VideoPromptSection } from '../types';
import { generateWorldImage, generateVideoPrompts } from '../services/geminiService';
import { storageService } from '../services/storageService';

interface Props {
  theme: ThemeConfig;
}

type SubTab = 'image' | 'video';

const CreationTab: React.FC<Props> = ({ theme }) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('image');
  const [lyrics, setLyrics] = useState(storageService.getLyrics()?.original || "");
  
  // Image State
  const [imageResult, setImageResult] = useState<GeneratedImage | null>(null);
  const [isImageLoading, setIsImageLoading] = useState(false);

  // Video State
  const [videoPrompts, setVideoPrompts] = useState<VideoPromptSection[] | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState(false);

  const handleGenerateImage = async () => {
    if (!lyrics) return;
    setIsImageLoading(true);
    try {
      const data = await generateWorldImage(lyrics);
      setImageResult(data);
    } catch (e) {
      alert("画像の生成に失敗しました。");
    } finally {
      setIsImageLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!lyrics) return;
    setIsVideoLoading(true);
    try {
      const data = await generateVideoPrompts(lyrics);
      setVideoPrompts(data);
    } catch (e) {
      alert("動画プロンプトの生成に失敗しました。");
    } finally {
      setIsVideoLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("コピーしました");
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-slate-50">
      
      {/* Sub Tabs */}
      <div className="flex bg-white border-b border-slate-200 shrink-0">
        <button
          onClick={() => setActiveSubTab('image')}
          className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all flex items-center justify-center gap-2 ${
            activeSubTab === 'image' ? `${theme.text} ${theme.border}` : 'text-slate-400 border-transparent'
          }`}
        >
          <span>🖼️</span> イメージ生成 (Image)
        </button>
        <button
          onClick={() => setActiveSubTab('video')}
          className={`flex-1 py-3 text-sm font-bold border-b-2 transition-all flex items-center justify-center gap-2 ${
            activeSubTab === 'video' ? `${theme.text} ${theme.border}` : 'text-slate-400 border-transparent'
          }`}
        >
          <span>🎬</span> 動画プロンプト (Sora v2)
        </button>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-4 md:p-6 gap-6 relative">
        
        {/* Input Section (Shared) */}
        <div className="w-full md:w-1/3 flex flex-col gap-4 shrink-0 h-[40%] md:h-full">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex-1 flex flex-col overflow-hidden">
            <h3 className={`font-bold text-lg mb-2 ${theme.text}`}>
              {activeSubTab === 'image' ? '歌詞から世界観を生成' : '歌詞から動画構成を生成'}
            </h3>
            <p className="text-xs text-slate-500 mb-4 shrink-0">
              {activeSubTab === 'image' 
                ? 'AIが曲の雰囲気を読み取り、アルバムアートやMVのコンセプトとなる画像を生成します。'
                : 'Sora v2などの動画生成AI向けに、楽曲構成ごとの詳細な英語プロンプトを作成します。'
              }
            </p>
            <textarea
              className="flex-1 w-full p-3 bg-slate-50 rounded-lg resize-none outline-none text-sm border border-transparent focus:border-slate-300 transition-colors mb-2"
              placeholder="ここに歌詞を貼り付けてください..."
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
            />
            <button
              onClick={activeSubTab === 'image' ? handleGenerateImage : handleGenerateVideo}
              disabled={(activeSubTab === 'image' ? isImageLoading : isVideoLoading) || !lyrics}
              className={`w-full py-3 rounded-lg text-white font-bold shadow transition-all shrink-0 ${theme.primary} disabled:opacity-50`}
            >
              {(activeSubTab === 'image' ? isImageLoading : isVideoLoading) 
                ? 'AIが思考中...' 
                : (activeSubTab === 'image' ? 'ビジュアライズ' : 'プロンプト生成')}
            </button>
          </div>
        </div>

        {/* Result Section */}
        <div className="w-full md:w-2/3 bg-slate-100 rounded-xl border border-slate-200 flex flex-col relative overflow-hidden h-[60%] md:h-full">
          
          {/* IMAGE MODE */}
          {activeSubTab === 'image' && (
            imageResult ? (
              <div className="flex flex-col h-full w-full overflow-y-auto">
                {/* Image Container: Allow natural scroll if big */}
                <div className="w-full bg-slate-900 min-h-[50%] flex items-center justify-center">
                   <img 
                     src={imageResult.url} 
                     alt="Generated Visualization" 
                     className="w-full h-auto object-contain" 
                   />
                </div>
                <div className="bg-white p-6 border-t border-slate-200 shrink-0">
                  <span className={`text-xs font-bold uppercase ${theme.text}`}>AI解説</span>
                  <p className="text-sm text-slate-700 mt-2 leading-relaxed whitespace-pre-wrap">{imageResult.explanation}</p>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className={`w-16 h-16 rounded-full ${theme.lightBg} flex items-center justify-center mx-auto mb-4`}>
                  <svg className={`w-8 h-8 ${theme.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className="text-slate-400 font-medium">歌詞を入力して、<br/>あなたの曲の世界を覗いてみましょう</p>
              </div>
            )
          )}

          {/* VIDEO MODE */}
          {activeSubTab === 'video' && (
             videoPrompts ? (
               <div className="flex-1 overflow-y-auto p-4 space-y-4">
                 <div className="flex justify-between items-center mb-2 px-1">
                   <h3 className="font-bold text-slate-700">生成された動画プロンプト</h3>
                 </div>
                 {videoPrompts.map((section, idx) => (
                   <div key={idx} className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                     <div className={`px-4 py-2 ${theme.lightBg} border-b border-slate-100 flex justify-between items-center`}>
                        <span className={`font-bold text-sm ${theme.text}`}>{section.section}</span>
                        <button 
                          onClick={() => copyToClipboard(section.english)} 
                          className="text-[10px] bg-white border border-slate-200 px-2 py-1 rounded hover:bg-slate-50 text-slate-600 transition-colors"
                        >
                          Copy Prompt
                        </button>
                     </div>
                     <div className="p-4 space-y-3">
                        <div>
                          <p className="text-xs font-bold text-slate-400 mb-1">PROMPT (Sora v2 / English)</p>
                          <p className="text-sm font-mono text-slate-800 bg-slate-50 p-2 rounded border border-slate-100 leading-relaxed">
                            {section.english}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-400 mb-1">解説 (Japanese)</p>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {section.japanese}
                          </p>
                        </div>
                     </div>
                   </div>
                 ))}
                 <div className="h-10"></div>
               </div>
             ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <div className={`w-16 h-16 rounded-full ${theme.lightBg} flex items-center justify-center mx-auto mb-4`}>
                    <svg className={`w-8 h-8 ${theme.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-slate-400 font-medium">歌詞から各シーンごとの<br/>詳細な動画プロンプトを生成します</p>
                </div>
             )
          )}
        </div>
      </div>
    </div>
  );
};

export default CreationTab;
