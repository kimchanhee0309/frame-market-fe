import type { Metadata } from "next";

import FrameListView from "@/features/frame-products/views/FrameListView";

export const metadata: Metadata = {
  title: "프레임 둘러보기 | Frame-Market",
};

export default function FramesPage() {
  return <FrameListView />;
}
