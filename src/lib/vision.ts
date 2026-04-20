import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface ExtractedMatch {
  map: string;
  totalFinishes: number;
  totalDamage: number;
  players: {
    alias: string;
    finishes: number;
    damage: number;
    survival: number;
    assists: number;
  }[];
}

export async function extractMatchData(base64Image: string): Promise<ExtractedMatch> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Extract match statistics from this PUBG/BGMI "Detailed Statistics" screenshot.
    
    Return a JSON object with the following structure:
    {
      "map": string (e.g. "ERANGEL", "MIRAMAR", "SANHOK", "VIKENDI", "LIVIK", "NUSA"),
      "totalFinishes": number (Sum of all player finishes),
      "totalDamage": number (Sum of all player damage),
      "players": [
        {
          "alias": string (The in-game name found in the "Player" column on the left),
          "finishes": number (Found in the "Finishes" column),
          "damage": number (Found in the "Damage" column),
          "survival": number (Found in the "Survived" column. CONVERT values like "24.7m" or "7.2m" to total SECONDS. e.g., 24.7m = 24.7 * 60 = 1482),
          "assists": number (Found in the "Assists" column)
        }
      ]
    }
    
    CRITICAL RULES:
    1. There are exactly 4 players in the squad.
    2. Survival Time Conversion: The screenshot shows survival time in minutes (e.g., "24.7m"). You MUST multiply by 60 to return the value in SECONDS.
    3. Player Names: Extract names from the "Player" column on the far left (e.g., SBRetroLive, S8Beast, etc.).
    4. Mathematical Audit: totalFinishes and totalDamage must be the sum of individual player stats.
    5. If the image is unclear, provide the most logical estimate based on visible fragments.
  `;

  const imagePart = {
    inlineData: {
      mimeType: "image/jpeg",
      data: base64Image.split(',')[1] || base64Image,
    },
  };

  const response = await ai.models.generateContent({
    model,
    contents: { parts: [imagePart, { text: prompt }] },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          map: { type: Type.STRING },
          totalFinishes: { type: Type.NUMBER },
          totalDamage: { type: Type.NUMBER },
          players: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                alias: { type: Type.STRING },
                finishes: { type: Type.NUMBER },
                damage: { type: Type.NUMBER },
                survival: { type: Type.NUMBER },
                assists: { type: Type.NUMBER },
              },
              required: ["alias", "finishes", "damage", "survival", "assists"],
            },
          },
        },
        required: ["map", "totalFinishes", "totalDamage", "players"],
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("Failed to extract data from image");
  
  const data = JSON.parse(text) as ExtractedMatch;
  
  // Mathematical Audit
  const sumFinishes = data.players.reduce((acc, p) => acc + p.finishes, 0);
  if (sumFinishes !== data.totalFinishes) {
    console.warn("Audit Warning: Sum of finishes does not match total");
  }

  return data;
}
