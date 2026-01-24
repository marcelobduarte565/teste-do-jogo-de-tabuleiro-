
import type { GameData, GroundingMetadata } from '../types';
import { GoogleGenAI, Type } from '@google/genai';

const DEFAULT_TEXTURE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAAyCAMAAAAp4XiDAAAAUVBMVEWFhYWDg4N8fHxqeXJvf3+FiIeOkpGNlI+AlIF2gHhzgXR/h4F9hH2Df4OEhISMg4x1g3ZzhHODgoKBgoF7fHt/f39+fn6EhISDg4N8fHx9fX229W3iAAAAG3RSTlMABrubKPj69vS2M/v28/Nq/vz58fH079vVwL21jo0AAAIlSURBVEjH7dbbcoMgEAZgIQhKQMWrRqOJy///xT2Ie8LuzC7tQz84PHR10D+6Lr/W20b97o/DdvO6yO06nQ9qu1tXu8e2tZvX5aG2+3W1+25b+8d1eajtf13tvtvW/nldHmr7X1e777a1f1yXh9r+19Xuu23tn9flobb/dbX7blv753V5qO1/Xe2+29b+cV0eavtfV7vvtrV/XJeH2v7X1e67be2f1+Whtv91tftW/vndXmo7X9d7b7b1v5xXR5q+19Xu++2tX9cl4fa/tfV7rtt7R/X5aG2/3W1+25b+8d1eajtf13tvtvW/nldHmr7X1e777a1f1yXh9r+19Xuu23tn9flobb/dbX7blv753V5qO1/Xe2+29b+cV0eavtfV7vvtrV/XJeH2v7X1e67be2f1+Whtv91tftuW/vndXmo7X9d7b7b1v5xXR5q+19Xu++2tf9f10/r76d+A828q7/Wz2WdAAAAAElFTkSuQmCC";

export const generateCoverImage = async (gameTitle: string, gameTheme: string): Promise<string | undefined> => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
                parts: [
                    { text: `A high quality, vibrant, kid-friendly board game cover illustration for a game titled "${gameTitle}". Theme: ${gameTheme}. Style: Digital Art, colorful, detailed, fun, no text on the image.` }
                ]
            },
            config: {
                imageConfig: {
                    aspectRatio: '1:1'
                }
            },
        });

        if (response.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    return `data:image/png;base64,${part.inlineData.data}`;
                }
            }
        }
        return undefined;
    } catch (error) {
        console.warn("Erro ao gerar imagem de capa:", error);
        return undefined;
    }
};

export const generateBoardTexture = async (gameTheme: string): Promise<string | undefined> => {
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
                parts: [
                    { text: `A seamless background pattern texture based on the theme "${gameTheme}". Style: Subtle watermark, light colors, paper texture, minimalist doodle art, low contrast, suitable for a board game background. No text.` }
                ]
            },
            config: {
                imageConfig: {
                    aspectRatio: '16:9'
                }
            },
        });

        if (response.candidates?.[0]?.content?.parts) {
            for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                    return `data:image/png;base64,${part.inlineData.data}`;
                }
            }
        }
        return DEFAULT_TEXTURE;
    } catch (error) {
        console.warn("Erro ao gerar textura, usando padrão.");
        return DEFAULT_TEXTURE;
    }
};

export const generateGame = async (userInput: string, numSpaces: number, numCards: number, learningLevel: string = 'Geral'): Promise<GameData> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        bncc: {
            type: Type.OBJECT,
            properties: {
                code: { type: Type.STRING },
                description: { type: Type.STRING }
            },
            required: ['code', 'description']
        },
        rules: { type: Type.STRING },
        board: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.INTEGER },
              type: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING }
            },
            required: ['id', 'type', 'title', 'description']
          }
        },
        cards: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              answer: { type: Type.STRING }
            },
            required: ['type', 'title', 'description']
          }
        }
      },
      required: ['title', 'description', 'bncc', 'rules', 'board', 'cards']
    };

    const prompt = `
      Você é um especialista em Gamificação Educacional para o nível ${learningLevel}.
      Crie um jogo de tabuleiro completo sobre: "${userInput}"
      
      TABULEIRO: ${numSpaces} casas.
      CARTAS: ${numCards} unidades.
    `;

    const response = await ai.models.generateContent({
        model: "gemini-3-pro-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: responseSchema,
          thinkingConfig: { thinkingBudget: 4000 }
        },
    });

    const text = response.text;
    if (!text) throw new Error("A IA retornou uma resposta vazia.");
    return JSON.parse(text.trim()) as GameData;
};

export const getAestheticSuggestions = async (theme: string): Promise<{ text: string, sources: GroundingMetadata[], colors: string[] }> => {
  return {
      text: "Estilo lúdico e vibrante focado no tema solicitado.",
      colors: ["#10B981", "#EF4444", "#3B82F6", "#F59E0B", "#F3F4F6"],
      sources: []
  };
}
