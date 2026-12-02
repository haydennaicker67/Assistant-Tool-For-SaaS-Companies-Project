import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vizzly SA — Embedded Analytics for South African SaaS",
  description: "POPIA-compliant, AI-native analytics for SA SaaS. Data never leaves your database.",
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return children;
}