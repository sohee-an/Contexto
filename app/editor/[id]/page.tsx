import EditorPage from "@/app/EditorPage/page"; // 경로 맞춰주세요

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function Page({ params }: PageProps) {
  const { id } = await params;

  return <EditorPage fileId={id} />;
}
