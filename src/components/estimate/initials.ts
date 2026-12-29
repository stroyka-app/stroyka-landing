/**
 * "Whitfield Carpentry & Remodeling" is WC, "Mike's Painting" MP. A name without a letter or a digit is
 * shown by its first sign, an emoji for example.
 */
export function initials(name: string): string {
  const words = name.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu);
  if (!words) return [...name.trim()][0] ?? "";
  return words
    .slice(0, 2)
    .map((word) => [...word][0].toUpperCase())
    .join("");
}
