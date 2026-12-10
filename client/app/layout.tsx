import type { Metadata } from "next";
import { Arimo, Inter, Poppins } from "next/font/google";
import { QueryProvider } from "./query-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const arimo = Arimo({ variable: "--font-arimo", subsets: ["latin"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "PaySplit",
  description: "Automatically distribute your salary across wallets and beneficiaries.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${arimo.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><QueryProvider>{children}</QueryProvider></body>
    </html>
  );
}
