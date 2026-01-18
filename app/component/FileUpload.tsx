"use client";

import React, { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import mammoth from "mammoth"; // 워드 변환용
import { db } from "@/src/lib/db"; // Dexie DB
import { useRouter } from "next/navigation"; // 페이지 이동용

// 1. 용량 제한 설정 (50MB)
const MAX_SIZE = 50 * 1024 * 1024;

const FileUpload = () => {
  const router = useRouter(); // 이동 훅
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // [핵심] 파일 처리 로직
  const processLargeFile = async (file: File) => {
    // (1) 용량 체크: 너무 크면 바로 컷!
    if (file.size > MAX_SIZE) {
      alert("파일이 너무 큽니다. (50MB 이하만 업로드 가능)");
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    const fileId = uuidv4();

    // 목표 청크 크기 (이 근처에서 문맥을 고려해 자름)
    const TARGET_CHUNK_SIZE = 3000;

    try {
      let fullText = "";

      // (2) 파일 타입별 텍스트 추출
      if (file.name.toLowerCase().endsWith(".docx")) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        fullText = result.value;
      } else {
        fullText = await file.text();
      }

      if (!fullText) {
        alert("파일에서 텍스트를 추출할 수 없습니다.");
        setIsProcessing(false);
        return;
      }

      // 스마트 청킹 (Smart Chunking) 로직 시작
      let cursor = 0;
      let chunkIndex = 0;

      while (cursor < fullText.length) {
        // 일단 목표치만큼 범위를 잡음
        let limit = Math.min(cursor + TARGET_CHUNK_SIZE, fullText.length);
        let splitPoint = limit;

        //  줄바꿈(\n) 위치 찾기 (가장 자연스러운 절단)
        // 위치에서 거꾸로 탐색하여 가장 가까운 줄바꿈을 찾음
        const lastNewLine = fullText.lastIndexOf("\n", limit);

        if (lastNewLine > cursor) {
          splitPoint = lastNewLine + 1; // 줄바꿈 문자 포함해서 자름
        } else {
          // 줄바꿈이 없으면 마침표/물음표/느낌표 찾기
          const candidateText = fullText.slice(cursor, limit);
          const lastPunctuation = Math.max(
            candidateText.lastIndexOf("."),
            candidateText.lastIndexOf("?"),
            candidateText.lastIndexOf("!")
          );

          if (lastPunctuation !== -1) {
            splitPoint = cursor + lastPunctuation + 1;
          }
        }

        //  따옴표 짝수 법칙 (대화문 절단 방지)
        // 현재 자르기로 한 구간의 텍스트를 임시로 가져옴
        const tempChunk = fullText.slice(cursor, splitPoint);
        // 큰따옴표 개수를 셈
        const quoteCount = (tempChunk.match(/"/g) || []).length;

        // 만약 따옴표가 홀수 개라면? -> 대화문 중간에 잘린 것임!
        if (quoteCount % 2 !== 0) {
          // 뒤에서부터 닫는 따옴표(")를 찾아서 거기까지만 자르도록 범위를 축소함
          const lastQuoteIndex = tempChunk.lastIndexOf('"');

          if (lastQuoteIndex !== -1) {
            splitPoint = cursor + lastQuoteIndex + 1;

            // 디테일: 닫는 따옴표 뒤에 마침표나 쉼표가 붙어있으면 그것까지 포함 (예: "끝났다.",)
            if (splitPoint < fullText.length) {
              const nextChar = fullText[splitPoint];
              if (nextChar === "." || nextChar === ",") {
                splitPoint++;
              }
            }
          }
        }

        // [안전장치] 만약 위 로직들 때문에 splitPoint가 제자리걸음(cursor와 같음)이라면
        // 무한루프 방지를 위해 강제로 TARGET_CHUNK_SIZE만큼 자름
        if (splitPoint <= cursor) {
          splitPoint = Math.min(cursor + TARGET_CHUNK_SIZE, fullText.length);
        }

        // 실제 자르기
        const chunkText = fullText.slice(cursor, splitPoint);

        // 빈 줄만 있는 게 아니라면 DB 저장
        if (chunkText.trim().length > 0) {
          await db.chunks.add({
            fileId,
            index: chunkIndex,
            originalContent: chunkText,
            metadata: {
              charCount: chunkText.length,
              updatedAt: Date.now(),
            },
            status: "pending",
          });
          chunkIndex++;
        }

        // 다음 시작점 이동
        cursor = splitPoint;

        // 진행률 업데이트
        setProgress(Math.round((cursor / fullText.length) * 100));
      }

      // 저장 완료 후 이동
      router.push(`/editor/${fileId}`);
    } catch (error) {
      console.error("파일 처리 중 오류:", error);
      alert("파일을 처리하는 도중 문제가 발생했습니다.");
      setIsProcessing(false);
    }
  };

  // --- 드래그 앤 드롭 UI 핸들러 ---
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file && (file.name.endsWith(".docx") || file.name.endsWith(".txt"))) {
      processLargeFile(file);
    } else {
      alert("지원하지 않는 파일 형식입니다. (.docx, .txt 만 가능)");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processLargeFile(file);
  };

  return (
    <div className="w-full max-w-3xl mx-auto p-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative group flex flex-col items-center justify-center w-full h-80 
          border-4 border-dashed rounded-[2rem] transition-all duration-300
          ${
            isDragging
              ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-[1.02]"
              : "border-zinc-700 bg-zinc-900/50 hover:border-zinc-500"
          }
          ${isProcessing ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
        `}
      >
        <input
          type="file"
          accept=".docx,.txt"
          onChange={handleFileChange}
          disabled={isProcessing}
          className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />

        <div className="text-center pointer-events-none">
          <div className="text-6xl mb-4 transition-transform group-hover:scale-110 duration-300">
            {isProcessing ? "⚙️" : isDragging ? "📥" : "📄"}
          </div>
          <h3 className="text-xl font-bold text-zinc-200 mb-2">
            {isProcessing ? "스마트 분석 중..." : "원고를 드래그하세요"}
          </h3>
          <p className="text-zinc-500 text-sm">
            지원 형식: .docx, .txt (최대 50MB)
          </p>
        </div>

        {/* 진행률 바 */}
        {isProcessing && (
          <div className="absolute bottom-8 left-10 right-10">
            <div className="flex justify-between mb-2">
              <span className="text-xs font-medium text-blue-400">
                Processing...
              </span>
              <span className="text-xs font-medium text-blue-400">
                {progress}%
              </span>
            </div>
            <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-500 h-full transition-all duration-300 shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FileUpload;
