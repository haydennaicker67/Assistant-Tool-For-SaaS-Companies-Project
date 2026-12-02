import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Audit Log — Vizzly SA",
};

export default function AuditLayout({ children }: { children: React.ReactNode }) {
  return children;
}