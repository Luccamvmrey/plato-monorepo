import { ChevronRight } from "lucide-react";
import type { EnrichedExerciseRecord } from "@/features/workouts/workout.types.ts";

type UpNextRowProps = {
    pending: EnrichedExerciseRecord[];
    onOpen: () => void;
};

/**
 * A fila inteira numa linha: o próximo exercício pelo nome e quantos vêm depois. A lista
 * de pendentes ocupava meia tela com alças, quadradinhos e selos, para uma informação que
 * só importa ao fim do exercício atual. Reordenar e adicionar ficam na sheet.
 */
const UpNextRow = ({ pending, onOpen }: UpNextRowProps) => {
    const [next, ...rest] = pending;

    return (
        <button
            type="button"
            onClick={onOpen}
            className="w-full surface flex items-center gap-2 h-12 px-4 text-left"
        >
            <span className="text-[13px] text-muted-foreground shrink-0">A seguir</span>
            <span className="flex-1 min-w-0 text-[14px] font-medium truncate">
                {next ? next.exercise.name : "Nenhum exercício na fila"}
            </span>
            {rest.length > 0 && (
                <span className="text-[13px] text-muted-foreground tabular-nums shrink-0">+{rest.length}</span>
            )}
            <ChevronRight className="size-4 text-muted-foreground shrink-0" aria-hidden />
        </button>
    );
};

export default UpNextRow;
