import { useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/auth.store";
import type { StreakData } from "@/features/user/hooks/useStreakData";

const keyFor = (userId: number | undefined) => `plato-streak-seen:${userId ?? "anon"}`;

/**
 * Os dias treinados que a pessoa ainda não viu acesos: o do treino de hoje, na primeira
 * volta à lista. Guarda o que já foi visto no aparelho, por conta. Na primeira vez de
 * todas não há com o que comparar, e nada anima.
 */
export const useNewStreakDays = (streak: StreakData) => {
    const userId = useAuthStore((s) => s.user?.id);
    const trained = streak.weekDays.filter((d) => d.status === "trained").map((d) => d.date);

    const [newDays] = useState<Set<string>>(() => {
        const raw = localStorage.getItem(keyFor(userId));
        if (raw === null) return new Set();
        const seen = new Set<string>(JSON.parse(raw) as string[]);
        return new Set(trained.filter((date) => !seen.has(date)));
    });

    const trainedKey = trained.join(",");
    useEffect(() => {
        localStorage.setItem(keyFor(userId), JSON.stringify(trainedKey ? trainedKey.split(",") : []));
    }, [userId, trainedKey]);

    return newDays;
};
