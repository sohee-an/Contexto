import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: "API Key가 없습니다." });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
    );
    const data = await response.json();

    // 모델 이름
    const availableModels = data.models?.map((m: any) => m.name) || data;

    return NextResponse.json({ availableModels });
  } catch (error) {
    return NextResponse.json({ error: String(error) });
  }
}

export async function POST(req: Request) {
  try {
    const { text } = await req.json();

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `당신은 전문 출판 교정자입니다. 
              아래 텍스트의 오타를 수정하고 문맥을 자연스럽게 다듬어주세요. 
              
              설명 없이 **결과 텍스트만** 출력하세요.
              
              [텍스트]: ${text}`,
            },
          ],
        },
      ],
    });

    // 2. 결과 추출 (새로운 방식은 .text 가 바로 나옵니다)
    const polishedText = response.text;

    return NextResponse.json({ result: polishedText });
  } catch (error) {
    console.error("AI Error:", error);
    // 에러 내용을 더 자세히 보기 위해 JSON으로 내려줍니다.
    return NextResponse.json(
      { error: "AI Processing Failed", details: String(error) },
      { status: 500 }
    );
  }
}
