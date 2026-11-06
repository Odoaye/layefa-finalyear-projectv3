"use client";
import { Suspense } from "react";
import VerifyEmail from "@/page-components/auth/VerifyEmail";
export default function Page() { return <Suspense fallback={<div className="p-8">Loading verification...</div>}><VerifyEmail /></Suspense>; }
