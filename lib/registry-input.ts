export const registryDescriptionLength = 240;
export const registryQuantityLimit = 99;

export function registryDescription(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return null;
  const description = value.trim();
  return Array.from(description).length <= registryDescriptionLength ? description : null;
}

export function registryItemOptions(quantityInput: FormDataEntryValue | null, priorityInput: FormDataEntryValue | null) {
  if (typeof quantityInput !== "string" || !/^[1-9][0-9]?$/.test(quantityInput)) return null;
  const quantity = Number(quantityInput);
  if (quantity > registryQuantityLimit || (priorityInput !== "standard" && priorityInput !== "high")) return null;
  return { quantity, priority: priorityInput };
}
