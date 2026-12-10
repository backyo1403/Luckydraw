import { Suspense } from "react";
import CheckinForm from "@/components/CheckinForm";

export default function CheckinPage() {
  return (
    <Suspense>
      <CheckinForm />
    </Suspense>
  );
}
