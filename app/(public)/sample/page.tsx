import type { Metadata } from "next";
import PackView from "@/components/PackView";
import { SAMPLE } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sample bid pack · BidDesk" };

export default function SamplePage() {
  return <PackView pack={SAMPLE} mode="public" />;
}
