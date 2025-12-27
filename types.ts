
export type ThemeColor = 'orange' | 'blue' | 'emerald' | 'violet' | 'rose';

export interface ThemeConfig {
  name: ThemeColor;
  primary: string;
  secondary: string;
  accent: string;
  border: string;
  text: string;
  lightBg: string;
  ring: string;
}

export enum TabId {
  CHAT = 'chat',
  LYRICS = 'lyrics',
  PROMPT = 'prompt',
  CREATION = 'creation',
}

export interface LyricState {
  original: string;
  hiragana: string;
  mode: 'edit' | 'view';
  activeSubTab: 'original' | 'hiragana';
}

export interface PromptState {
  gender: number; // -100 (Male) to 100 (Female)
  range: number; // -100 (Low) to 100 (High)
  artistInput: string;
  selectedTags: string[];
  generatedPrompt: string;
  japanesePrompt: string; // Added for translated prompt
  isProcessing: boolean;
}

export interface PromptLog {
  id: string;
  timestamp: number;
  artist: string;
  tags: string[];
  english: string;
  japanese: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
}

export interface GeneratedImage {
  url: string;
  explanation: string;
}

export interface VideoPromptSection {
  section: string; // e.g., "Intro", "Chorus"
  english: string; // Sora v2 prompt
  japanese: string; // Explanation
}
