export const ACCOUNT_DEFAULT_NEXT = "/family";

export function accountNext(value: unknown) {
  if (typeof value !== "string" || value.length > 200 || !value.startsWith("/") || value.startsWith("//") || /[\\\x00-\x20\x7f]/.test(value)) {
    return ACCOUNT_DEFAULT_NEXT;
  }

  const source = new URL(value, "https://account.invalid");
  if (source.hash || source.username || source.password || source.origin !== "https://account.invalid") {
    return ACCOUNT_DEFAULT_NEXT;
  }
  const slug = /^[a-z0-9-]{1,100}$/;
  if (source.pathname === "/family") {
    for (const key of ["save", "plan"]) {
      const selected = source.searchParams.get(key);
      if (selected && slug.test(selected)) return source.pathname + "?" + key + "=" + selected;
    }
    return source.pathname;
  }
  if (source.pathname === "/registries") {
    const listing = source.searchParams.get("listing");
    return listing && slug.test(listing) ? source.pathname + "?listing=" + listing : source.pathname;
  }
  if (source.pathname === "/" || source.pathname === "/studio") return source.pathname;
  return ACCOUNT_DEFAULT_NEXT;
}

export function adultEmail(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return null;
  const email = value.trim();
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  if (email.toLowerCase().endsWith("@reimagined-demo.invalid")) return null;
  return email;
}

export function accountPassword(value: FormDataEntryValue | null, enrollment = true) {
  if (typeof value !== "string" || !value || new TextEncoder().encode(value).length > 72) return null;
  if (enrollment && Array.from(value).length < 12) return null;
  return value;
}

export function accountOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !local) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}
