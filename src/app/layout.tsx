import { GeistSans } from "geist/font/sans";
import { ThemeProvider } from "next-themes";
import "./globals.css";
export const metadata = {
  title: "Revibe",
  description: "Your personal wellness journal",
  icons: { icon: "/favicon.svg" },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html
      data-palette={
        process.env.NEXT_PUBLIC_STILLWATER === "off" ? "classic" : "iris"
      }
      lang="en"
      suppressHydrationWarning
    >
      <body className={GeistSans.variable}>
        <ThemeProvider attribute="class" defaultTheme="system">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
