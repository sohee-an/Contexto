"use client";

import React, { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, TextChunk } from "@/src/lib/db";
import ReactDiffViewer, { DiffMethod } from "react-diff-viewer-continued";

const EditorPage = ({ fileId }: { fileId: string }) => {
  // 1. 해당 파일의 모든 청크를 가져옴 (Dexie Hook 사용)
  const chunks = useLiveQuery(
    () => db.chunks.where("fileId").equals(fileId).sortBy("index"),
    [fileId]
  );

  const [processingIdx, setProcessingIdx] = useState<number | null>(null);

  // 2. AI 분석 실행 함수 (순차 처리)
  const runAiAnalysis = async () => {
    if (!chunks) return;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];

      // 이미 처리된 건 건너뛰기
      if (chunk.status !== "pending") continue;

      setProcessingIdx(i); // 현재 몇 번째 처리 중인지 표시

      try {
        // API 호출
        const res = await fetch("/api/polish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: chunk.originalContent }),
        });

        const data = await res.json();

        // DB 업데이트 (AI 결과 저장 + 상태 변경)
        await db.chunks.update(chunk.id!, {
          aiPolishedContent: data.result,
          status: "processed",
        });
      } catch (err) {
        console.error("AI Error:", err);
        // 에러 나면 멈출지, 계속 할지 결정 (여기선 일단 로그만)
      }
    }
    setProcessingIdx(null); // 끝
    alert("AI 교정이 완료되었습니다!");
  };

  if (!chunks) return <div>Loading...</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* 상단 컨트롤 바 */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">원고 교정 스튜디오</h1>
        <button
          onClick={runAiAnalysis}
          disabled={processingIdx !== null}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold disabled:opacity-50"
        >
          {processingIdx !== null
            ? `AI 분석 중... (${processingIdx + 1}/${chunks.length})`
            : "✨ AI 교정 시작"}
        </button>
      </div>

      {/* 청크 리스트 (Diff View) */}
      <div className="space-y-12">
        {chunks.map((chunk) => (
          <div
            key={chunk.id}
            className="border rounded-xl overflow-hidden shadow-sm bg-white dark:bg-zinc-900"
          >
            {/* 헤더 */}
            <div className="bg-zinc-100 dark:bg-zinc-800 p-3 flex justify-between items-center border-b dark:border-zinc-700">
              <span className="font-mono text-sm text-zinc-500">
                Section #{chunk.index + 1}
              </span>
              <span
                className={`text-xs px-2 py-1 rounded ${
                  chunk.status === "pending"
                    ? "bg-gray-200 text-gray-700"
                    : "bg-green-100 text-green-700"
                }`}
              >
                {chunk.status === "pending" ? "대기 중" : "AI 완료"}
              </span>
            </div>

            {/* 비교 뷰어 (AI 처리가 됐을 때만 비교, 아니면 원본만) */}
            {chunk.status === "processed" && chunk.aiPolishedContent ? (
              // [핵심] React Diff Viewer
              <ReactDiffViewer
                oldValue={chunk.originalContent}
                newValue={chunk.aiPolishedContent}
                splitView={true} // 좌우 분할 (false면 위아래)
                compareMethod={DiffMethod.WORDS} // 단어 단위 비교
                leftTitle="원본 (Original)"
                rightTitle="AI 교정본 (Polished)"
                // 스타일 커스텀 (다크모드 대응 등 필요하면 추가)
                styles={{
                  variables: {
                    dark: {
                      diffViewerBackground: "#18181b", // zinc-900
                      diffViewerColor: "#fff",
                      addedBackground: "#064e3b", // 초록 배경
                      removedBackground: "#7f1d1d", // 빨강 배경
                    },
                  },
                }}
                // useDarkTheme={true} // 다크모드 쓸 때 켜기
              />
            ) : (
              // 아직 분석 전이면 원본만 보여줌
              <div className="p-6 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                {chunk.originalContent}
              </div>
            )}

            {/* 최종 선택/수정 영역 (하단에 추가 예정) */}
            <div className="p-4 bg-zinc-50 dark:bg-zinc-950 border-t dark:border-zinc-700 text-right">
              <button className="text-sm text-blue-500 hover:underline">
                이 섹션 최종 확정하기 &rarr;
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default EditorPage;
