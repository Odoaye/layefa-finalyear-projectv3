import { Suspense } from "react";
import Login from "@/page-components/auth/Login";
export default function Page() {
  return <Suspense fallback={<div className="p-10 text-center">Loading sign in...</div>}><Login /></Suspense>;
}
