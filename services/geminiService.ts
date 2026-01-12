
import { GoogleGenAI, Type } from "@google/genai";

export interface GuessResult {
  digit: number | null;
  feedback: string;
  isCorrect: boolean;
}

/**
 * Single-pass vision processing for speed.
 * Identifies the digit and generates feedback/hints in one go.
 */
export async function processVisionGuess(
  base64Image: string, 
  isDrawing: boolean, 
  target: number
): Promise<GuessResult> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    Analyze this image of a ${isDrawing ? 'handwritten sketch' : 'hand gesture'}.
    1. Identify the single digit (0-9) being shown.
    2. The target number the user is trying to guess is ${target}.
    3. If the guess is wrong, provide a very short (max 12 words) witty hint. 
       Hints can mention if the target is even/odd, prime, or its relation to 5.
    4. If the guess is correct, provide a short victory message.

    Return the result in JSON format.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: base64Image
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            digit: {
              type: Type.NUMBER,
              description: "The detected digit 0-9, or null if not found",
              nullable: true
            },
            feedback: {
              type: Type.STRING,
              description: "Witty feedback or hint"
            },
            isCorrect: {
              type: Type.BOOLEAN,
              description: "Whether the detected digit matches the target"
            }
          },
          required: ["digit", "feedback", "isCorrect"]
        }
      }
    });

    const text = response.text || "{}";
    const result = JSON.parse(text);
    return {
      digit: result.digit ?? null,
      feedback: result.feedback || "I couldn't quite see that. Try again!",
      isCorrect: result.isCorrect || false
    };
  } catch (error) {
    console.error("Gemini Consolidated Error:", error);
    return {
      digit: null,
      feedback: "My vision is a bit blurry. Give it another shot!",
      isCorrect: false
    };
  }
}
