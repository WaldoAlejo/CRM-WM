import type { NavItem } from "./nav-items";

export interface NavSearchResult {
  item: NavItem;
  // Grupo al que pertenece la opción (ej. "Catálogo"), si está dentro de uno.
  group?: string;
}

// Sin tildes ni mayúsculas: "catalogo" encuentra "Catálogo".
function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Busca opciones del menú por nombre, por el nombre de su grupo o por sus
 * palabras relacionadas. Con varias palabras, deben coincidir todas. Las que
 * coinciden por nombre van primero; el resto conserva el orden del menú.
 */
export function searchNav(items: NavItem[], query: string): NavSearchResult[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const options = items.flatMap((item): NavSearchResult[] =>
    item.children ? item.children.map((child) => ({ item: child, group: item.label })) : [{ item }]
  );
  const byName: NavSearchResult[] = [];
  const byRelated: NavSearchResult[] = [];

  for (const option of options) {
    const name = normalize(option.item.label);
    // En las relacionadas solo cuenta el inicio de cada palabra: como no se
    // ven en pantalla, una coincidencia a mitad de palabra parecería un error.
    const related = normalize([option.group ?? "", ...(option.item.keywords ?? [])].join(" ")).split(/\s+/);
    if (terms.every((term) => name.includes(term))) byName.push(option);
    else if (terms.every((term) => name.includes(term) || related.some((word) => word.startsWith(term)))) byRelated.push(option);
  }
  return [...byName, ...byRelated];
}
