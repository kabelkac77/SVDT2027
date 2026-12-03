import type { Metadata } from "next";
import "./globals.css";
const initializeTheme = `(() => {
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const key = "svdt-color-theme";
  function apply(readStorage) {
    let choice = root.dataset.themeChoice;
    if (readStorage) {
      try { choice = localStorage.getItem(key); } catch {}
    }
    if (choice === "light" || choice === "dark") {
      root.dataset.theme = choice;
      root.dataset.themeChoice = choice;
    } else {
      delete root.dataset.themeChoice;
      root.dataset.theme = media.matches ? "dark" : "light";
    }
  }
  apply(true);
  media.addEventListener("change", () => apply(false));
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) apply(true);
  });
})();`;
export const metadata: Metadata = {
  title: "SVDT · Partneři",
  description: "Interní organizace SVDT",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
      </head>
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
