import type { PropsWithChildren } from "react";
import NavBar from "@/core/components/NavBar.tsx";
import { useKeepFocusedFieldVisible } from "@/core/hooks/useKeepFocusedFieldVisible.ts";
import { useKeyboardOpen } from "@/core/hooks/useKeyboardOpen.ts";
import { cn } from "@/lib/utils.ts";
import { useNotificationLifecycle } from "@/features/notifications/hooks/useNotificationLifecycle.ts";
import { useRestAlert } from "@/features/notifications/hooks/useRestAlert.ts";
import { useSessionDraftSync } from "@/features/workouts/hooks/useSessionDraftSync.ts";
import { useSessionFocusMode } from "@/features/workouts/hooks/useSessionFocusMode.ts";

const Layout = ({ children }: PropsWithChildren) => {
    const isKeyboardOpen = useKeyboardOpen();
    // Durante o treino a NavBar sai: eram 92px fixos numa tela que já empilha
    // descanso e Finalizar. A saída da sessão passa a ser o "<" do cabeçalho.
    const isFocusMode = useSessionFocusMode();
    const reservesNavBar = !isKeyboardOpen && !isFocusMode;
    useKeepFocusedFieldVisible();
    useNotificationLifecycle();
    useRestAlert();
    useSessionDraftSync();

    return (
        <main className={cn("min-h-dvh flex flex-1 flex-col", reservesNavBar && "pb-navbar")}>
            {/* The NavBar is hidden while the keyboard is up, so the space it
                reserves has to be given back — otherwise the padding alone keeps
                the content pushed above the fold. pb-navbar carrega o
                env(safe-area-inset-bottom) e a cápsula da sessão, quando há. */}
            {/* Coluna de celular também em tablet e desktop: sem teto, a 1280px cada campo
                da série tinha 600px enquanto as barras flutuantes paravam em 480px. */}
            <div className="flex-1 w-full max-w-[560px] mx-auto p-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
                {children}
            </div>
            {!isFocusMode && <NavBar />}
        </main>
    );
};

export default Layout;
