import { appPath } from "@/lib/app-path";
import { Intake } from "@/components/intake";
export default function Page() {
  return (
    <main className="standalone">
      <a href={appPath("/")} className="back">
        ← Zpět k aplikaci
      </a>
      <Intake />
    </main>
  );
}
