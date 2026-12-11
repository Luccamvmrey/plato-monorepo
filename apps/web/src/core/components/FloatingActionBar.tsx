import type { PropsWithChildren } from "react";
import { cn } from "@/lib/utils.ts";

type FloatingActionBarProps = PropsWithChildren<{
    /** Acima da NavBar flutuante. Sem ela (sessão em foco), encosta no home indicator. */
    aboveNav?: boolean;
    hidden?: boolean;
    className?: string;
}>;

/**
 * Rodapé de ação que flutua: o mesmo vidro da NavBar, solto das bordas. Substitui a faixa
 * de ponta a ponta com borda no topo, que cortava a tela ao meio. Quem usa continua
 * reservando espaço (pb-24 ou pb-navbar) para o fim da lista não ficar por baixo.
 */
export const FloatingActionBar = ({ aboveNav, hidden, className, children }: FloatingActionBarProps) => (
    <div
        className={cn(
            "fixed inset-x-0 z-40 px-3 pointer-events-none",
            aboveNav ? "bottom-navbar pb-2" : "bottom-0 pb-[calc(var(--safe-bottom)+10px)]",
            hidden && "hidden"
        )}
    >
        <div className={cn("glass-bar pointer-events-auto mx-auto max-w-[480px] rounded-4xl p-2", className)}>
            {children}
        </div>
    </div>
);
