
import { GoogleGenAI, Modality, Type } from "@google/genai";
import { GeneratedImage, VideoPromptSection } from "../types";
import { storageService } from "./storageService";

/**
 * Helper to get the AI client with the user's stored API Key.
 * Throws an error if the key is missing.
 */
const getAiClient = (): GoogleGenAI => {
  // First check local storage (user provided), then fallback to env (dev/deployment)
  const apiKey = storageService.getApiKey() || process.env.API_KEY;
  
  if (!apiKey) {
    throw new Error("APIキーが設定されていません。設定画面からAPIキーを入力してください。");
  }
  
  return new GoogleGenAI({ apiKey });
};

/**
 * Helper: Decodes base64 string to Uint8Array.
 */
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Helper: Write string to DataView
 */
function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * Helper: Create WAV header for raw PCM data
 * Gemini returns 24kHz, 1 channel, 16-bit PCM (Little Endian)
 */
function createWavHeader(dataLength: number, sampleRate: number, numChannels: number, bitsPerSample: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  
  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // file length
  view.setUint32(4, 36 + dataLength, true);
  // RIFF type
  writeString(view, 8, 'WAVE');
  // format chunk identifier
  writeString(view, 12, 'fmt ');
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (1 = PCM)
  view.setUint16(20, 1, true);
  // channel count
  view.setUint16(22, numChannels, true);
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  // bits per sample
  view.setUint16(34, bitsPerSample, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, dataLength, true);
  
  return buffer;
}

/**
 * Converts Japanese Lyrics to Hiragana using Gemini
 */
export const convertToHiragana = async (lyrics: string): Promise<string> => {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        以下の歌詞を読み仮名（ひらがな）に変換してください。
        
        # ルール
        1. 漢字やカタカナの部分を、曲のリズムや文脈に合ったひらがなに直してください。
        2. 元の行構造（改行）はそのまま維持してください。
        3. 英語の部分はそのまま残してください。
        4. 余計な説明は省き、変換後のテキストのみを出力してください。

        # 歌詞
        ${lyrics}
      `,
    });
    return response.text || "";
  } catch (error: any) {
    console.error("Hiragana Conversion Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("ひらがな変換中にエラーが発生しました。");
  }
};

/**
 * Generates Lyrics based on a topic/keywords
 */
export const generateLyrics = async (topic: string): Promise<string> => {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        以下のテーマやキーワードに基づいて、曲の歌詞を作成してください。
        
        # テーマ・キーワード
        ${topic}

        # ルール
        1. [Verse], [Chorus], [Bridge] などのセクションタグを含めてください。
        2. 日本語で記述してください（英語のフレーズが混ざっても構いません）。
        3. クリエイティブで情緒的な歌詞にしてください。
        4. タイトルや余計な挨拶、説明は省き、歌詞本文のみを出力してください。
      `,
    });
    return response.text || "";
  } catch (error: any) {
    console.error("Lyrics Generation Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("歌詞の生成中にエラーが発生しました。");
  }
};

/**
 * Analyzes Artist Style for Prompt Generation
 */
export const analyzeArtistStyle = async (artistName: string): Promise<{ gender: number; range: number; tags: string[]; description: string }> => {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        アーティスト「${artistName}」の音楽スタイルを分析し、JSONで返してください。
        
        # JSON Schema
        {
          "gender": number (-100は男性, 100は女性, 0は中性),
          "range": number (-100は低音/Dark, 100は高音/Bright),
          "tags": string[] (ジャンル、楽器、雰囲気などを表す英語のタグ。Suno AIプロンプト用。最大10個),
          "description": string (分析の要約。日本語で50文字以内)
        }
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            gender: { type: Type.NUMBER },
            range: { type: Type.NUMBER },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            description: { type: Type.STRING },
          },
          required: ["gender", "range", "tags", "description"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error("No response content");
  } catch (error: any) {
    console.error("Artist Analysis Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("アーティスト分析に失敗しました。");
  }
};

/**
 * Generates Optimized Suno AI Prompt with Japanese Translation
 */
export const generateSunoPrompt = async (
  gender: number, 
  range: number, 
  tags: string[], 
  extraContext: string
): Promise<{ english: string, japanese: string }> => {
  try {
    const ai = getAiClient();
    const genderStr = gender < -30 ? "Male vocals" : gender > 30 ? "Female vocals" : "Androgynous vocals";
    const rangeStr = range < -30 ? "Deep, Low register" : range > 30 ? "High register, Bright" : "Mid-range";
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        Create a style description prompt for Suno AI (music generation).
        
        Requirements:
        1. 'english': A concise, comma-separated English prompt (max 150 chars).
        2. 'japanese': A natural Japanese translation/explanation of the style for the user to understand.

        # Input Data
        - Vocals: ${genderStr}, ${rangeStr}
        - Desired Tags: ${tags.join(', ')}
        - Additional Context: ${extraContext}
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                english: { type: Type.STRING },
                japanese: { type: Type.STRING }
            },
            required: ["english", "japanese"]
        }
      }
    });
    
    if (response.text) {
        return JSON.parse(response.text);
    }
    return { english: "", japanese: "" };
  } catch (error: any) {
    console.error("Prompt Gen Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("プロンプト生成に失敗しました。");
  }
};

/**
 * Analyzes uploaded audio file to extract style parameters
 */
export const analyzeAudioFile = async (base64Audio: string, mimeType: string): Promise<{ gender: number; range: number; tags: string[] }> => {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      contents: {
        parts: [
          { inlineData: { mimeType: mimeType, data: base64Audio } },
          { text: `
            Analyze this audio clip and extract music style parameters for Suno AI generation.
            Return JSON.
            
            JSON Schema:
            {
               "gender": number (-100 male, 100 female),
               "range": number (-100 low/dark, 100 high/bright),
               "tags": string[] (English genre/style tags)
            }
          `}
        ]
      },
      config: {
        responseMimeType: "application/json",
         responseSchema: {
          type: Type.OBJECT,
          properties: {
            gender: { type: Type.NUMBER },
            range: { type: Type.NUMBER },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["gender", "range", "tags"]
        }
      }
    });
    
    if (response.text) return JSON.parse(response.text);
    throw new Error("Empty response");
  } catch (error: any) {
    console.error("Audio Analysis Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("音声分析に失敗しました。");
  }
};

/**
 * Generates an image based on lyrics (World Visualization)
 */
export const generateWorldImage = async (lyrics: string): Promise<GeneratedImage> => {
  try {
    const ai = getAiClient();
    // 1. Analyze lyrics to get a visual description
    const analysisResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        以下の歌詞の世界観を表現するアートワークのための、詳細な視覚的プロンプト（英語）を作成してください。
        また、その画像のコンセプト解説（日本語）も作成してください。

        JSONで返してください。
        {
          "prompt": "English prompt for image generation...",
          "explanation": "日本語の解説..."
        }

        # 歌詞
        ${lyrics.substring(0, 1000)}...
      `,
      config: { responseMimeType: "application/json" }
    });

    const analysis = JSON.parse(analysisResponse.text || "{}");
    if (!analysis.prompt) throw new Error("Failed to analyze lyrics");

    // 2. Generate Image
    const imageResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: analysis.prompt }]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    let imageUrl = '';
    // Iterate parts to find inline image data
    if (imageResponse.candidates?.[0]?.content?.parts) {
      for (const part of imageResponse.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }
    }
    
    if (!imageUrl) throw new Error("No image generated");

    return {
      url: imageUrl,
      explanation: analysis.explanation
    };

  } catch (error: any) {
    console.error("Image Gen Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("イメージ生成に失敗しました。");
  }
};

/**
 * Generates Video Prompts for Sora v2 based on song sections
 */
export const generateVideoPrompts = async (lyrics: string): Promise<VideoPromptSection[]> => {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        Analyze the following song lyrics and break them down into 4-6 distinct visual scenes based on the song structure (e.g., Intro, Verse, Chorus, Bridge, Ending).
        For each scene, create a highly detailed video generation prompt suitable for Sora v2 (OpenAI).
        
        # Requirements for Prompts
        - Style: Photorealistic, Cinematic, 8k resolution, high detail.
        - Describe: Camera movement (drone shot, close up, dolly zoom, etc.), lighting, environment, characters, and mood.
        - Output format: JSON array of objects.

        # Input Lyrics
        ${lyrics.substring(0, 2000)}...

        # JSON Schema
        [
          {
            "section": "Intro / Verse 1",
            "english": "Detailed English prompt for video generation...",
            "japanese": "日本語でのシーン解説とプロンプトの翻訳"
          }
        ]
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              section: { type: Type.STRING },
              english: { type: Type.STRING },
              japanese: { type: Type.STRING }
            },
            required: ["section", "english", "japanese"]
          }
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error("No response content");
  } catch (error: any) {
    console.error("Video Prompt Gen Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("動画プロンプトの生成に失敗しました。");
  }
};

/**
 * Calculates Voice Name and Detune (Pitch Shift) based on Gender/Range
 * This allows for granular control beyond the 5 base voices.
 */
export const getVoiceSettings = (gender: number, range: number): { voiceName: string, detune: number } => {
  // 1. Select Base Voice based on Gender (X-axis)
  // We map -100 to 100 to 5 voices roughly
  let voiceName = 'Puck'; // Default

  if (gender <= -60) {
    voiceName = 'Fenrir'; // Deepest Male
  } else if (gender <= -20) {
    voiceName = 'Charon'; // Mature Male
  } else if (gender <= 20) {
    voiceName = 'Puck'; // Young/Neutral Male
  } else if (gender <= 60) {
    voiceName = 'Zephyr'; // Calm Female
  } else {
    voiceName = 'Kore'; // Bright Female
  }

  // 2. Calculate Detune (Pitch Shift) based on Range (Y-axis) and Gender offset
  // Range is -100 to 100.
  // We use the Web Audio API detune property (cents).
  // +/- 100 range -> +/- 300 cents (3 semitones) for subtle but noticeable effect.
  
  // Add some randomness/variety based on the exact coordinates to feel "infinite"
  const detune = (range * 3) + (gender % 10); 

  return { voiceName, detune };
};

/**
 * Text-to-Speech Preview (Generates Buffer, not just Blob)
 */
export const previewVoice = async (text: string, voiceName: string): Promise<ArrayBuffer> => {
  try {
    const ai = getAiClient();
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data returned");

    // Decoding process:
    // 1. Decode base64 to raw PCM bytes (Int16, Little Endian)
    const pcmBytes = decode(base64Audio);

    // 2. Wrap PCM in a WAV container
    // Gemini Output: 24000 Hz, 1 Channel, 16-bit
    const wavHeader = createWavHeader(pcmBytes.length, 24000, 1, 16);
    
    // 3. Concatenate Header and PCM data
    const wavBuffer = new Uint8Array(wavHeader.byteLength + pcmBytes.byteLength);
    wavBuffer.set(new Uint8Array(wavHeader), 0);
    wavBuffer.set(pcmBytes, wavHeader.byteLength);

    return wavBuffer.buffer;

  } catch (error: any) {
    console.error("TTS Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("音声プレビュー生成に失敗しました。");
  }
};

/**
 * Chat with AI
 */
export const chatWithAI = async (history: {role: string, content: string}[], newMessage: string) => {
  try {
    const ai = getAiClient();
    const chat = ai.chats.create({
      model: 'gemini-3-pro-preview',
      history: history.map(h => ({
        role: h.role === 'model' ? 'model' : 'user',
        parts: [{ text: h.content }]
      })),
      config: {
        systemInstruction: "You are a creative assistant for music production. You can help with writing lyrics, suggesting rhymes, discussing song themes, and creating prompts for AI music generators like Suno. Be friendly, encouraging, and helpful."
      }
    });

    const result = await chat.sendMessage({ message: newMessage });
    return result.text;
  } catch (error: any) {
    console.error("Chat Error:", error);
    if (error.message.includes("APIキー")) throw error;
    if (error.message.includes("429") || error.message.includes("quota")) {
      throw new Error("API利用制限(無料枠上限)に達しました。数分待ってから再度お試しください。");
    }
    throw new Error("AIとの通信に失敗しました。");
  }
};
