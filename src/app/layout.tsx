import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ShiftGo — AI-Assisted Temporary Workforce Platform",
  description:
    "Fill urgent local shifts in minutes with atomic zero-double-booking locks, emergency rescue outreach, OTP attendance, and human-approved Gemini AI drafting.",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white font-sans text-[#0B1221] overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
