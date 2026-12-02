import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Semantic Layer — Vizzly SA",
};

export default function SemanticLayerLayout({ children }: { children: React.ReactNode }) {
  return children;
}