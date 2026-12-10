import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BI Data Warehouse · Painel Analítico Interativo",
  description:
    "Painéis executivos interativos conectados ao Supabase PostgreSQL — Cadastros, Produção, Transferências, Estoque/Geografia/Clima e Qualidade ETL.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F4F7FB] text-[#0A1E46] flex flex-col">
        {children}
      </body>
    </html>
  );
}
