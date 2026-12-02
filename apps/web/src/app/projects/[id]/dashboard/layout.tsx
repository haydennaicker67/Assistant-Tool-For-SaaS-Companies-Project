import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Test Dashboard — Vizzly SA",
};

export default function TestDashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}