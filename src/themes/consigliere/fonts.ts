import { Dancing_Script, Poppins } from "next/font/google";

// preload: false — i caratteri del tema si scaricano solo dove vengono usati,
// senza pesare sulle pagine dei siti che non adottano questo tema.
export const testo = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-tema-testo",
});

export const firma = Dancing_Script({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-tema-firma",
});
