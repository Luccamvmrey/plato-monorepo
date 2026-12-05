/**
 * Comentários que a pessoa escreve nas séries (`SessionSet.userObservation`).
 *
 * O app copia a nota do exercício para cada série registrada depois dela, então o mesmo
 * texto aparece repetido, às vezes crescendo ("...descansei menos" → "...descansei menos.
 * Ele me olhou feio"). Para ler, interessa a última versão de cada comentário.
 */

/** Termos, sem acento, que indicam dor ou desconforto físico. */
const PAIN_PATTERN =
    /\b(?:dor(?:es)?\b|doi\b|doe(?:u|ndo)?\b|incomod|lesao|lesion|machuc|pontada|fisgada|choque|formiga|dormen|tendin|inflam|estir|distens|travou|travad)/g;

/** "não dói", "sem dor", "nenhuma dor": a menção nega a dor. */
const NEGATION = /\b(?:nao|sem|nenhuma?)\s+(?:\S+\s+)?$/;

const normalize = (text: string): string =>
    text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** True se o comentário fala de dor, desconforto ou lesão (sem ser para negá-la). */
export const mentionsPain = (text: string): boolean => {
    const normalized = normalize(text);
    for (const match of normalized.matchAll(PAIN_PATTERN)) {
        if (!NEGATION.test(normalized.slice(0, match.index))) return true;
    }
    return false;
};

/** Partes do corpo, sem acento, com o nome canônico. Sinônimos caem no mesmo nome. */
const BODY_PARTS: readonly [string, RegExp][] = [
    ["ombro", /\bombros?\b|\bmanguito|\bdeltoide/],
    ["cotovelo", /\bcotovelos?\b|\bepicondil/],
    ["punho", /\bpunhos?\b|\bpulsos?\b/],
    ["mao", /\bmaos?\b|\bdedos?\b/],
    ["joelho", /\bjoelhos?\b|\bpatela|\bmenisco/],
    ["lombar", /\blombar|\bcostas\b|\bcoluna\b/],
    ["pescoco", /\bpescoco\b|\bcervical|\btrapezio/],
    ["quadril", /\bquadris?\b|\bvirilha|\bgluteos?\b/],
    ["tornozelo", /\btornozelos?\b|\bcalcanhar|\baquiles/],
    ["peito", /\bpeito(?:ral)?\b/],
    ["posterior", /\bposterior(?:es)?\b|\bisquiotibia/],
    ["panturrilha", /\bpanturrilhas?\b/],
];

/** Partes do corpo citadas num texto, pelo nome canônico ("pulso" vira "punho"). */
export const bodyPartsIn = (text: string): string[] => {
    const normalized = normalize(text);
    return BODY_PARTS.filter(([, pattern]) => pattern.test(normalized)).map(([name]) => name);
};

/**
 * Comentários distintos, na ordem em que apareceram. Um comentário que é prefixo de
 * outro (a mesma nota, depois aumentada) dá lugar à versão maior.
 */
export const dedupeObservations = (observations: readonly (string | null | undefined)[]): string[] => {
    const result: string[] = [];

    for (const raw of observations) {
        const text = raw?.trim();
        if (!text) continue;

        const grownFrom = result.findIndex((kept) => text.startsWith(kept));
        if (grownFrom !== -1) {
            result[grownFrom] = text;
            continue;
        }
        if (result.some((kept) => kept.startsWith(text))) continue;

        result.push(text);
    }

    return result;
};
