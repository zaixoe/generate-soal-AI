import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.GEMINI_API_KEY || "";
const ai = new GoogleGenAI({ apiKey: API_KEY });

export interface QuestionParams {
  material: string;
  count: number;
  type: "pilihan-ganda" | "essay" | "campuran";
  difficulty: "mudah" | "sedang" | "sulit";
  level: string; // SD, SMP, SMA, Kuliah
}

export interface Question {
  id: string;
  question: string;
  options?: string[]; // Only for pilihan-ganda
  answer: string;
  explanation: string;
}

export async function generateQuestions(params: QuestionParams): Promise<Question[]> {
  if (!API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const prompt = `
    Anda adalah seorang ahli pembuat soal pendidikan. Buatlah soal berdasarkan materi berikut:
    
    MATERI:
    ${params.material}

    PARAMETER:
    - Jumlah soal: ${params.count}
    - Jenis: ${params.type}
    - Tingkat Kesulitan: ${params.difficulty}
    - Jenjang Pendidikan: ${params.level}

    INSTRUKSI:
    1. Hasilkan soal dalam format JSON array.
    2. Setiap objek dalam array harus memiliki properti:
       - id: string (unik)
       - question: string (teks soal)
       - options: string[] (hanya jika jenis soal 'pilihan-ganda', minimal 4 pilihan A, B, C, D)
       - answer: string (kunci jawaban yang benar)
       - explanation: string (pembahasan detail mengapa jawaban tersebut benar)
    3. Gunakan Bahasa Indonesia yang baik dan benar.
    4. Pastikan soal relevan dengan materi dan jenjang yang diminta.
    5. Jika jenis 'campuran', bagi jumlah soal secara proporsional antara pilihan ganda dan essay.

    FORMAT OUTPUT (HANYA JSON):
    [
      {
        "id": "1",
        "question": "...",
        "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
        "answer": "...",
        "explanation": "..."
      }
    ]
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "";
    if (!text) {
      throw new Error("Respon AI kosong.");
    }
    
    return JSON.parse(text) as Question[];
  } catch (error) {
    console.error("Error generating questions:", error);
    throw error;
  }
}
