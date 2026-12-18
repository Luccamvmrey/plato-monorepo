export type TourId = "home" | "session";

export interface TourStep {
    /** Valor de `data-tour` no elemento apontado. Sem ele, a caixa fica no meio da tela. */
    target?: string;
    title: string;
    text: string;
}

/**
 * Textos do tour. Passo cujo elemento não está na tela é pulado: a lista cobre a conta
 * vazia e a que já chegou com treino por um link, o modo completo e o simples.
 */
export const TOURS: Record<TourId, TourStep[]> = {
    home: [
        {
            title: "Bem-vindo ao Plato",
            text: "Monte seus treinos, registre cada série e acompanhe a carga subir. Veja onde fica cada coisa.",
        },
        {
            target: "start-options",
            title: "Seu primeiro treino",
            text: "Escolha um programa pronto ou monte o seu. Dá para editar tudo depois.",
        },
        {
            target: "workout-card",
            title: "Seus treinos",
            text: "Toque no nome para ver os exercícios e em Iniciar para registrar as séries.",
        },
        {
            target: "rotation",
            title: "Rotação",
            text: "Coloque os treinos em ordem e o Plato mostra qual é o próximo.",
        },
        {
            target: "nav-history",
            title: "Histórico",
            text: "Todo treino concluído fica aqui. Toque num exercício para ver a evolução dele.",
        },
        {
            target: "nav-profile",
            title: "Perfil",
            text: "Sequência, peso corporal, lembretes e configurações. Dá para rever este tour por lá.",
        },
    ],
    session: [
        {
            target: "set-fields",
            title: "Carga e repetições",
            text: "Anote o que você fez. Na primeira vez, use um peso com que ainda faria mais 2 repetições. Depois o Plato sugere a carga.",
        },
        {
            target: "set-rpe",
            title: "RPE é o seu esforço",
            text: "10 é o limite. 8 quer dizer que sobrariam 2 repetições.",
        },
        {
            target: "set-confirm",
            title: "Confirme a série",
            text: "Ela fica registrada e o descanso começa a contar sozinho.",
        },
        {
            target: "set-tiles",
            title: "Marque cada série",
            text: "Terminou a série, toque no bloco. Tocou sem querer? Toque de novo para desfazer.",
        },
        {
            target: "exercise-actions",
            title: "Mudou o plano?",
            text: "Registre o aquecimento, troque o exercício se o aparelho estiver ocupado ou pule.",
        },
        {
            target: "finish-workout",
            title: "Terminou",
            text: "Finalize por aqui. Se sair do app no meio, o treino continua aberto.",
        },
    ],
};
