import { useEffect } from "react";
import { Dumbbell, History, UserRound } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import NavBarSlot from "@/core/components/NavBarSlot.tsx";
import { path } from "@/core/constants/path.ts";
import { useKeyboardOpen } from "@/core/hooks/useKeyboardOpen.ts";
import { useWorkoutSession } from "@/features/workouts/hooks/useWorkoutSession.ts";
import { ActiveSessionPill } from "@/features/workouts/components/active-workout/components/ActiveSessionPill.tsx";
import { cn } from "@/lib/utils.ts";

/**
 * Barra flutuante: uma pílula solta das bordas, com o conteúdo passando por baixo do vidro.
 *
 * A aba "Sessão" saiu: sem treino aberto ela levava a uma tela vazia. Com treino aberto, o
 * atalho vira a cápsula do meio, acima da pílula, que também substitui o banner do topo.
 */
const NavBar = () => {
    const { findActiveSessionQuery } = useWorkoutSession();
    const session = findActiveSessionQuery.data?.activeSession;
    const isKeyboardOpen = useKeyboardOpen();

    // Barras fixas que sobem acima da NavBar (.bottom-navbar) precisam saber se a
    // cápsula está ocupando espaço. Variável no <html> em vez de prop: são quatro telas.
    useEffect(() => {
        const root = document.documentElement;
        root.toggleAttribute("data-session-live", !!session);
        return () => root.removeAttribute("data-session-live");
    }, [session]);

    return (
        <div
            className={cn(
                "fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none",
                "pb-[calc(var(--safe-bottom)+12px)]",
                // Com o teclado aberto a barra roubaria a área que a pessoa está tocando.
                isKeyboardOpen && "hidden"
            )}
        >
            <AnimatePresence>
                {session && <ActiveSessionPill session={session} />}
            </AnimatePresence>

            <nav aria-label="Navegação principal" className="glass-bar pointer-events-auto h-16 w-full max-w-[360px] rounded-full p-1.5 flex items-center justify-between">
                <NavBarSlot link={path.WORKOUTS} slotIcon={Dumbbell} label="Treinos" />
                <NavBarSlot link={path.HISTORY} slotIcon={History} label="Histórico" tourTarget="nav-history" />
                <NavBarSlot link={path.USER_PROFILE} slotIcon={UserRound} label="Perfil" tourTarget="nav-profile" />
            </nav>
        </div>
    );
};

export default NavBar;
