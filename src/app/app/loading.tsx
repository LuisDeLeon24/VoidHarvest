import { StateNotice } from "@/components/decision/StateNotice";

export default function AppLoading() {
  return (
    <div aria-busy="true">
      <div className="neu-inset mb-6 h-9 w-64 animate-pulse motion-reduce:animate-none" />
      <StateNotice variant="loading" title="Loading">
        Preparing this view…
      </StateNotice>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="neu-inset h-32 animate-pulse motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
