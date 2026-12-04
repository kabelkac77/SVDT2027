import { appPath } from "@/lib/app-path";
import { Intake } from "@/components/intake";
import { ThemeSwitch } from "@/components/theme-switch";
export default function Page() {
  return (
    <main className="standalone">
      <ThemeSwitch />
      <a href={appPath("/")} className="back">
        ← Zpět k aplikaci
      </a>
      <Intake />
    </main>
  );
}
