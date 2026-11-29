import { appPath } from "./app-path";
/** Keep recovery tokens out of the normal application and its data loaders. */
export function recoveryCallback(hash: string): boolean {
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  return (
    fragment.get("type") === "recovery" ||
    fragment.get("error_code") === "otp_expired"
  );
}
export function routeRecoveryCallback(): boolean {
  if (!recoveryCallback(window.location.hash)) return false;
  window.location.replace(`${appPath("/obnova-hesla")}${window.location.hash}`);
  return true;
}
export const recoveryRequestNotice =
  "Pokud pro tento e-mail existuje účet, přijde ti odkaz pro nastavení nového hesla. Zkontroluj také spam.";
export function passwordProblem(
  password: string,
  confirmation: string,
): string {
  if (password.length < 8) return "Heslo musí mít alespoň 8 znaků.";
  if (password !== confirmation) return "Hesla se neshodují.";
  return "";
}
