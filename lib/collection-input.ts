export const defaultCollections = ["Favorites", "Weekend ideas", "Rainy-day list", "Gifts & birthdays"];

export function customCollectionName(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || /[\x00-\x1f\x7f]/.test(value)) return null;
  const name = value.trim().normalize("NFC");
  if (!name || name.length > 40 || defaultCollections.some((item) => item.toLowerCase() === name.toLowerCase())) {
    return null;
  }
  return name;
}

export function customCollectionId(value: string) {
  return value.match(/^custom:([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/)?.[1];
}
