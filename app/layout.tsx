import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = { title: "El súper de Xime", description: "Compara precios entre Lider y Jumbo" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="es-CL"><body className={poppins.className}>{children}</body></html>;
}
