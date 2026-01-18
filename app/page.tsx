import FileUpload from "./component/FileUpload";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 font-sans">
      <main className="mx-auto max-w-[1600px] w-full flex flex-col py-12 px-8 sm:px-12">
        <div className="w-full mb-10">
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
            문서를 업로드 해주세요.
          </h1>
          <p className="mt-2 text-zinc-500 dark:text-zinc-400">
            문서를 드래그 또는 클릭하여 문서를 업로드해주세요
          </p>
        </div>

        {/* 꽉 차는 레이아웃을 위해 배경색이나 테두리 제거 가능 */}
        <div className="w-full">
          <FileUpload />
        </div>
      </main>
    </div>
  );
}
