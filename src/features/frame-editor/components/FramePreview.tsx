import Image from "next/image";

import { DEFAULT_FRAME } from "../constants/frame";

interface FramePreviewProps {
  photos?: Partial<Record<number, string>>;
  onPhotoError?: (slotId: number) => void;
}

export default function FramePreview({
  photos = {},
  onPhotoError,
}: FramePreviewProps) {
  const frame = DEFAULT_FRAME;

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        role="img"
        aria-label="사진 네 장을 세로로 배치하는 프레임 미리보기"
        className="relative w-full max-w-64 overflow-hidden rounded-sm shadow-lg"
        style={{
          aspectRatio: `${frame.width} / ${frame.height}`,
          backgroundColor: frame.backgroundColor,
        }}
      >
        {frame.slots.map((slot) => {
          const photoUrl = photos[slot.id];

          return (
            <div
              key={slot.id}
              className="absolute flex flex-col items-center justify-center gap-2 overflow-hidden bg-gray-100 text-gray-500"
              style={{
                left: `${(slot.x / frame.width) * 100}%`,
                top: `${(slot.y / frame.height) * 100}%`,
                width: `${(slot.width / frame.width) * 100}%`,
                height: `${(slot.height / frame.height) * 100}%`,
              }}
            >
              {photoUrl ? (
                <Image
                  src={photoUrl}
                  alt={`${slot.id}번째 사진`}
                  fill
                  unoptimized
                  sizes="256px"
                  className="object-cover"
                  onError={() => onPhotoError?.(slot.id)}
                />
              ) : (
                <>
                  <span className="text-2xl font-semibold">{slot.id}</span>

                  <span className="text-sm">사진 영역</span>
                </>
              )}
            </div>
          );
        })}

        <div
          className="absolute inset-x-0 flex items-center justify-center"
          style={{
            top: `${(3200 / frame.height) * 100}%`,
            height: `${(400 / frame.height) * 100}%`,
          }}
        >
          <span className="text-sm font-bold tracking-widest">
            FRAME MARKET
          </span>
        </div>
      </div>

      <p className="text-sm text-gray-500">
        출력 크기 {frame.width} × {frame.height}px
      </p>
    </div>
  );
}
