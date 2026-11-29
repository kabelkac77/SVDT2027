import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "SVDT · Partneři",
  description: "Interní organizace SVDT",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      {/* Browser extensions may add attributes to body before hydration. Descendant checks remain enabled. */}
      <body suppressHydrationWarning>
        {process.env.NEXT_PUBLIC_APP_STAGE === "test" && (
          <aside className="test-environment" aria-label="Testovací prostředí">
            <strong>TESTOVACÍ VERZE</strong> · Přihlášení a data jsou společné s
            místní aplikací. Změny se ukládají do stejné evidence.
          </aside>
        )}
        {children}
      </body>
    </html>
  );
}
