
import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage, ThemeConfig } from '../types';
import { chatWithAI } from '../services/geminiService';
import { storageService } from '../services/storageService';

interface Props {
  theme: ThemeConfig;
}

const ChatTab: React.FC<Props> = ({ theme }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = storageService.getChatHistory();
    if (saved) setMessages(saved);
  }, []);

  useEffect(() => {
    storageService.saveChatHistory(messages);
    if (endOfMessagesRef.current) {
      endOfMessagesRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isSending) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const responseText = await chatWithAI(history, userMsg.content);
      
      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: responseText || "すみません、応答できませんでした。",
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (e) {
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: "エラーが発生しました。もう一度お試しください。",
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const clearHistory = () => {
    if (window.confirm("チャット履歴を削除しますか？")) {
      setMessages([]);
      storageService.saveChatHistory([]);
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-slate-50">
      {/* Floating Header for Clear Button */}
      {messages.length > 0 && (
        <div className="absolute top-2 right-4 z-10">
          <button 
            onClick={clearHistory}
            className="text-[10px] text-slate-400 hover:text-red-500 bg-slate-50/80 px-2 py-1 rounded backdrop-blur-sm shadow-sm"
          >
            履歴クリア
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 pb-32" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50 space-y-4">
             <div className={`p-4 rounded-full ${theme.lightBg}`}>
               <svg className={`w-8 h-8 ${theme.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
               </svg>
             </div>
             <p className="text-sm font-medium text-center">Geminiとチャットして<br/>歌詞やアイデアを作りましょう</p>
          </div>
        )}
        
        <div className="space-y-4">
          {messages.map(msg => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div 
                className={`max-w-[85%] md:max-w-[75%] p-3.5 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user' 
                    ? `${theme.primary} text-white rounded-br-sm` 
                    : 'bg-white text-slate-800 rounded-bl-sm border border-slate-200'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          
          {isSending && (
            <div className="flex justify-start">
              <div className="bg-white p-3 rounded-2xl rounded-bl-sm border border-slate-200 shadow-sm flex items-center gap-1.5">
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${theme.primary}`} style={{ animationDelay: '0ms'}}></div>
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${theme.primary}`} style={{ animationDelay: '150ms'}}></div>
                <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${theme.primary}`} style={{ animationDelay: '300ms'}}></div>
              </div>
            </div>
          )}
        </div>
        
        {/* Invisible element to scroll to */}
        <div ref={endOfMessagesRef} />
      </div>

      {/* Input Area - Absolute Bottom */}
      <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50">
        <div className="p-3 pb-[max(12px,env(safe-area-inset-bottom))] max-w-4xl mx-auto flex gap-2 items-end">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
               if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                 e.preventDefault();
                 handleSend();
               }
            }}
            placeholder="メッセージを入力..."
            rows={1}
            className="flex-1 px-4 py-3 bg-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-300 transition-all text-slate-800 placeholder-slate-400 resize-none min-h-[44px] max-h-[120px]"
            style={{ height: 'auto' }}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
            }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isSending}
            className={`shrink-0 w-11 h-11 flex items-center justify-center rounded-xl font-bold text-white shadow-md transition-transform active:scale-95 disabled:opacity-50 disabled:scale-100 ${theme.primary}`}
          >
            <svg className="w-5 h-5 ml-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatTab;
