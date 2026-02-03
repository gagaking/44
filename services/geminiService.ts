import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AIAnalysisResult } from "../types";

// Get API Key safely
const apiKey = process.env.API_KEY;

// Simplified schema focusing on text derivation
const analysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "A short, artistic title for the artwork in Chinese (max 10 chars).",
    },
    tags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "A list of relevant tags in Chinese (Style, Mood, Composition, Color).",
    },
  },
  required: ["title", "tags"],
};

// Now analyzes TEXT descriptions, not images. Cheaper and faster.
export const analyzeText = async (description: string): Promise<Omit<AIAnalysisResult, 'description'>> => {
  // Safety Check: If no API Key is provided (e.g. public deployment), skip AI and return manual defaults.
  if (!apiKey || apiKey.trim() === '') {
    console.warn("Gallery Mode: No API Key found. AI features are disabled.");
    return {
      title: "", // Leave empty for manual input
      tags: [],  // Empty tags
    };
  }

  try {
    // Initialize AI only when needed and if key exists
    const ai = new GoogleGenAI({ apiKey: apiKey });
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            text: `作为一位艺术博物馆策展人，请根据以下画面描述，提取一个充满艺术感的中文标题（简短），以及相关的中文标签（包含风格、颜色、构图、氛围）。\n\n描述词：${description}`,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
      },
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const result = JSON.parse(text);
    return result;
  } catch (error) {
    console.error("Gemini Text Analysis Error:", error);
    return {
      title: "未命名作品",
      tags: ["待整理"],
    };
  }
};