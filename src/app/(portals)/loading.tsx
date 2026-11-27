import { LoadingState } from "@/components/feedback";

export default function Loading() {
  return <main id="main-content" tabIndex={-1}><LoadingState label="Loading workspace" /></main>;
}

