"use client";

import { StateNotice } from "@/components/decision/StateNotice";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <StateNotice
      variant="error"
      title="We could not load this view"
      action={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => reset()}>Try again</Button>
          <ButtonLink href="/app" variant="secondary">
            Back to overview
          </ButtonLink>
        </div>
      }
    >
      Something went wrong while preparing the data. No values were changed. Please try again.
    </StateNotice>
  );
}
