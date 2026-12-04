import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import PerformanceView from "../PerformanceView";

export const metadata: Metadata = { title: "A/B-tester" };

export default function AbTestsPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ campaign?: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PerformanceView {...props} section="tests" />
    </Suspense>
  );
}
