import type { Metadata } from "next";

import FrameDetailView from "@/features/frame-products/views/FrameDetailView";

interface FrameDetailPageProps {
  params: Promise<{
    frameId: string;
  }>;
}

export const metadata: Metadata = {
  title: "프레임 상세 | Frame Market",
};

export default async function FrameDetailPage({
  params,
}: FrameDetailPageProps) {
  const { frameId } = await params;

  return <FrameDetailView frameId={frameId} />;
}
