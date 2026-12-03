export function deriveTestDatabaseUrl(devUrl: string): string {
  const url = new URL(devUrl);
  const name = url.pathname.replace(/^\//, "") || "postgres";
  url.pathname = "/" + (name.endsWith("_test") ? name : name + "_test");
  return url.toString();
}
