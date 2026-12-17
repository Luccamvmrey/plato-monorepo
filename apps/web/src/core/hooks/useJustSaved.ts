import { useState } from "react";

type SavedKind = "workout" | "program";
const KEY = "plato-just-saved";

/** O editor marca o que acabou de salvar; a lista lê uma vez ao abrir e apaga. */
export const markJustSaved = (kind: SavedKind, id: number) => {
    sessionStorage.setItem(KEY, JSON.stringify({ kind, id }));
};

const takeJustSaved = (kind: SavedKind): number | null => {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    try {
        const saved = JSON.parse(raw) as { kind: SavedKind; id: number };
        if (saved.kind !== kind) return null;
        sessionStorage.removeItem(KEY);
        return saved.id;
    } catch {
        sessionStorage.removeItem(KEY);
        return null;
    }
};

/** O id que a lista deve destacar, lido uma vez ao montar. */
export const useJustSaved = (kind: SavedKind) => {
    const [id] = useState(() => takeJustSaved(kind));
    return id;
};
