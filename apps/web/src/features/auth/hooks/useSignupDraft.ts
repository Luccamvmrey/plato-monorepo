import { useState } from "react";

const DRAFT_KEY = "plato-signup-draft";

type SignupDraft = { name: string; email: string };

const readDraft = (): SignupDraft => {
    try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        if (!raw) return { name: "", email: "" };
        const parsed: Partial<SignupDraft> = JSON.parse(raw);
        return { name: parsed.name ?? "", email: parsed.email ?? "" };
    } catch {
        return { name: "", email: "" };
    }
};

/**
 * Nome e e-mail digitados no cadastro sobrevivem a uma ida aos Termos e voltar: antes,
 * o link navegava na mesma aba e a pessoa voltava para um formulário vazio. Só na
 * sessionStorage (some ao fechar a aba) e nunca a senha.
 */
export const useSignupDraft = () => {
    const [draft] = useState(readDraft);

    const save = (field: keyof SignupDraft, value: string) => {
        const next = { ...readDraft(), [field]: value };
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    };

    const clear = () => sessionStorage.removeItem(DRAFT_KEY);

    return { draft, save, clear };
};
