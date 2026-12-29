import Image from "next/image";
import Link from "next/link";

import type { FrameSummary } from "../models/frame.schema";

interface FrameCardProps {
  frame: FrameSummary;
}

const priceFormatter = new Intl.NumberFormat("ko-KR");

export default function FrameCard({ frame }: FrameCardProps) {
  return (
    <article className="h-full">
      <Link
        href={`/frames/${encodeURIComponent(frame.id)}`}
        className="block h-full overflow-hidden rounded-2xl border border-gray-200 bg-white transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
      >
        <div
          className="relative flex aspect-square items-center justify-center"
          style={{
            backgroundColor: frame.backgroundColor,
          }}
        >
          {frame.previewImageUrl ? (
            <Image
              src={frame.previewImageUrl}
              alt={`${frame.title} 미리보기`}
              fill
              unoptimized
              sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
              className="object-contain"
            />
          ) : (
            <p className="rounded-lg bg-white/80 px-4 py-2 text-sm text-gray-500">
              미리보기 이미지가 없습니다.
            </p>
          )}
        </div>

        <div className="space-y-2 border-t border-gray-100 p-5">
          <h2 className="truncate text-lg font-semibold" title={frame.title}>
            {frame.title}
          </h2>

          <p className="text-sm text-gray-500">
            제작자 · {frame.creator.displayName}
          </p>

          <p className="pt-2 text-lg font-bold">
            {frame.price === 0
              ? "무료"
              : `${priceFormatter.format(frame.price)}원`}
          </p>
        </div>
      </Link>
    </article>
  );
}
