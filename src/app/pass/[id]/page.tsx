import { Suspense } from "react";
import PassView from "./PassView";

export default function PassPage() {
  return (
    <Suspense>
      <PassView />
    </Suspense>
  );
}
