import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Project Overview — Vizzly SA",
};

export default function OverviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}