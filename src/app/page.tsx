import FrameEditor from "@/features/frame-editor/components/FrameEditor";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-5">
          <span className="text-xl font-bold tracking-tight">Frame Market</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          내 사진으로 완성하는 네 컷
        </h1>

        <p className="mt-4 text-base leading-7 text-gray-600">
          사진 네 장을 넣고, 마음에 드는 구도로 조절해보세요.
        </p>

        <section
          aria-labelledby="editor-title"
          className="mt-10 rounded-2xl border border-gray-200 bg-white p-6 sm:p-8"
        >
          <h2 id="editor-title" className="text-xl font-semibold">
            프레임 편집기
          </h2>

          <div className="mt-6">
            <FrameEditor />
          </div>
        </section>
      </main>
    </div>
  );
}
