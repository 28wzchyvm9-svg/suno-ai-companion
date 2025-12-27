
import { LyricState, PromptState, ChatMessage, ThemeColor, PromptLog, TabId } from '../types';

const KEYS = {
  LYRICS: 'suno_app_lyrics',
  PROMPT: 'suno_app_prompt',
  PROMPT_LOGS: 'suno_app_prompt_logs',
  CHAT: 'suno_app_chat',
  THEME: 'suno_app_theme',
  API_KEY: 'suno_app_api_key',
  TAB_ORDER: 'suno_app_tab_order',
  CUSTOM_LYRIC_TAGS: 'suno_app_custom_lyric_tags',
  CUSTOM_PROMPT_TAGS: 'suno_app_custom_prompt_tags',
};

// Helper to safely access localStorage
const safeStorage = {
  get: (key: string) => {
    try {
      if (typeof window !== 'undefined') {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : null;
      }
    } catch (e) {
      console.error('Storage access error', e);
    }
    return null;
  },
  set: (key: string, value: any) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch (e) {
      console.error('Storage access error', e);
    }
  },
  // Plain string storage for API Key to avoid JSON overhead/quotes issues
  getString: (key: string) => {
    try {
      if (typeof window !== 'undefined') {
        return localStorage.getItem(key);
      }
    } catch (e) { return null; }
    return null;
  },
  setString: (key: string, value: string) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch (e) {}
  }
};

export const storageService = {
  saveLyrics: (data: LyricState) => {
    // 意図的なリロード時はリセットするため保存しない（ユーザー指示）
    // safeStorage.set(KEYS.LYRICS, data);
  },
  getLyrics: (): LyricState | null => {
    // return safeStorage.get(KEYS.LYRICS);
    return null;
  },
  
  savePromptState: (data: PromptState) => {
    // 意図的なリロード時はリセットするため保存しない
    // safeStorage.set(KEYS.PROMPT, data);
  },
  getPromptState: (): PromptState | null => {
    // return safeStorage.get(KEYS.PROMPT);
    return null;
  },

  // Custom Tags Persistence
  saveCustomLyricTags: (tags: Record<string, string[]>) => {
    safeStorage.set(KEYS.CUSTOM_LYRIC_TAGS, tags);
  },
  getCustomLyricTags: (): Record<string, string[]> | null => {
    return safeStorage.get(KEYS.CUSTOM_LYRIC_TAGS);
  },
  
  saveCustomPromptTags: (tags: Record<string, any[]>) => {
    safeStorage.set(KEYS.CUSTOM_PROMPT_TAGS, tags);
  },
  getCustomPromptTags: (): Record<string, any[]> | null => {
    return safeStorage.get(KEYS.CUSTOM_PROMPT_TAGS);
  },

  // Prompt History Logs
  getPromptLogs: (): PromptLog[] => {
    return safeStorage.get(KEYS.PROMPT_LOGS) || [];
  },
  addPromptLog: (log: PromptLog) => {
    const current = safeStorage.get(KEYS.PROMPT_LOGS) || [];
    // Keep last 50 items
    const updated = [log, ...current].slice(0, 50);
    safeStorage.set(KEYS.PROMPT_LOGS, updated);
  },
  clearPromptLogs: () => {
    safeStorage.set(KEYS.PROMPT_LOGS, []);
  },

  saveChatHistory: (data: ChatMessage[]) => {
    safeStorage.set(KEYS.CHAT, data);
  },
  getChatHistory: (): ChatMessage[] | null => {
    return safeStorage.get(KEYS.CHAT);
  },

  saveTheme: (theme: ThemeColor) => {
    try {
      localStorage.setItem(KEYS.THEME, theme);
    } catch (e) {}
  },
  getTheme: (): ThemeColor | null => {
    try {
      return localStorage.getItem(KEYS.THEME) as ThemeColor;
    } catch (e) {
      return null;
    }
  },

  // API Key Management
  saveApiKey: (key: string) => {
    safeStorage.setString(KEYS.API_KEY, key);
  },
  getApiKey: (): string | null => {
    return safeStorage.getString(KEYS.API_KEY);
  },
  removeApiKey: () => {
    try {
      localStorage.removeItem(KEYS.API_KEY);
    } catch(e) {}
  },

  // Tab Order Management
  saveTabOrder: (order: TabId[]) => {
    safeStorage.set(KEYS.TAB_ORDER, order);
  },
  getTabOrder: (): TabId[] | null => {
    return safeStorage.get(KEYS.TAB_ORDER);
  }
};
