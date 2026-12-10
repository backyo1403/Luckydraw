import { Suspense } from "react";
import CheckinForm from "@/components/CheckinForm";

export default function Home() {
  return (
    <Suspense>
      <CheckinForm />
    </Suspense>
  );
}
