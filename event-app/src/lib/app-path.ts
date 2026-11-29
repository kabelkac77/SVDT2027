/** Paths for both local root hosting and the isolated test folder. */
export function appPath(path: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH || ""}${path}`;
}
