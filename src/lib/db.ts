import Dexie, { type Table } from "dexie";

export interface TextChunk {
  id?: number;
  fileId: string;
  index: number;

  // 데이터의 단계별 상태 (심플하게 3단계로 압축)
  originalContent: string; // 1. 원본 (절대 지키기)
  aiPolishedContent?: string; // 2. AI가 오타+윤문 한 번에 처리한 것
  userFinalContent?: string; // 3. 유저가 최종 승인/수정한 것

  metadata: {
    charCount: number;
    updatedAt: number;
  };

  // 상태 관리 (단계가 줄어서 관리하기 편함)
  // 'pending'(대기) -> 'processed'(AI완료) -> 'completed'(작업끝)
  status: "pending" | "processed" | "completed";
}

export class MyDatabase extends Dexie {
  chunks!: Table<TextChunk>;

  constructor() {
    super("PublishingStorage");
    // 버전을 올려서 기존 구조 덮어쓰기 (개발 중이니 DB 삭제하고 다시 해도 됨)
    this.version(2).stores({
      chunks: "++id, fileId, index, status",
    });
  }
}

export const db = new MyDatabase();
