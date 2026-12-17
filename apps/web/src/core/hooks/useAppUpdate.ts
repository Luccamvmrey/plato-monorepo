import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { path } from "@/core/constants/path";
import { startAppUpdates } from "@/core/update/app-update";

/**
 * Telas com algo que só existe na memória (série digitada e não confirmada, editor
 * de programa): nelas o app nunca recarrega sozinho, só oferece.
 */
const UNSAFE_PREFIXES = [path.ACTIVE_WORKOUT, path.WORKOUT_EDITOR, path.PROGRAM_EDITOR];

/**
 * Quando há versão nova pronta: recarrega sozinho no momento em que o app vai para o
 * fundo (a pessoa não vê), a menos que esteja numa tela com dado não salvo. Se ela
 * continuar na tela, um aviso oferece atualizar na hora.
 */
export const useAppUpdate = () => {
    const [location] = useLocation();
    const locationRef = useRef(location);
    useEffect(() => {
        locationRef.current = location;
    }, [location]);

    useEffect(() => {
        let isReady = false;
        const isSafe = () => !UNSAFE_PREFIXES.some((prefix) => locationRef.current.startsWith(prefix));
        const reload = () => window.location.reload();

        const onHidden = () => {
            if (document.visibilityState === "hidden" && isReady && isSafe()) reload();
        };
        document.addEventListener("visibilitychange", onHidden);

        const stop = startAppUpdates({
            onReady: () => {
                isReady = true;
                toast("Nova versão do Plato", {
                    id: "app-update",
                    description: "Atualize quando quiser. O que você registrou fica salvo.",
                    duration: Infinity,
                    action: { label: "Atualizar", onClick: reload },
                });
            },
        });

        return () => {
            stop();
            document.removeEventListener("visibilitychange", onHidden);
        };
    }, []);
};
