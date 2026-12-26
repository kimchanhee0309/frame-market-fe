import DraggablePhoto from "./DraggablePhoto";

import { DEFAULT_FRAME, FRAME_LABEL } from "../constants/frame";
import type { EditorPhotos } from "../types/photo";

interface FramePreviewProps {
  photos?: EditorPhotos;
  onPhotoError?: (slotId: number) => void;
  onPhotoMove: (slotId: number, offsetX: number, offsetY: number) => void;
}

export default function FramePreview({
  photos = {},
  onPhotoError,
  onPhotoMove,
}: FramePreviewProps) {
  const frame = DEFAULT_FRAME;

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative w-full max-w-64 overflow-hidden rounded-sm shadow-lg"
        style={{
          aspectRatio: `${frame.width} / ${frame.height}`,
          backgroundColor: frame.backgroundColor,
        }}
      >
        {frame.slots.map((slot) => {
          const photo = photos[slot.id];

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
              {photo ? (
                <DraggablePhoto
                  key={photo.src}
                  slotId={slot.id}
                  photo={photo}
                  onMove={onPhotoMove}
                  onError={onPhotoError}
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

        <svg
          aria-hidden="true"
          viewBox={`0 0 ${frame.width} ${frame.height}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <text
            x={FRAME_LABEL.x}
            y={FRAME_LABEL.y}
            textAnchor="middle"
            fontFamily={FRAME_LABEL.fontFamily}
            fontSize={FRAME_LABEL.fontSize}
            fontWeight={FRAME_LABEL.fontWeight}
            fill={FRAME_LABEL.color}
          >
            {FRAME_LABEL.text}
          </text>
        </svg>
      </div>

      <p className="text-sm text-gray-500">
        출력 크기 {frame.width} × {frame.height}px
      </p>
    </div>
  );
}
