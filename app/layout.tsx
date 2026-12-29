import type { Metadata } from "next";
import "@fontsource/fraunces/600.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Copiloto Scuadra",
  description: "Assistente corporativo com IA para colaboradores da Scuadra Embalagens",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
