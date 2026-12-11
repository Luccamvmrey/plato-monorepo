import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";

export type ExerciseAction = {
    key: string;
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    /** Liga/desliga, como a barra e a nota: aceso enquanto está ligado. */
    active?: boolean;
    disabled?: boolean;
};

type ExerciseActionBarProps = {
    actions: ExerciseAction[];
};

/**
 * As ações do exercício à vista, numa linha de ícones no pé do card. Antes ficavam num
 * ⋯ que ninguém abria. Ícone sem texto se aprende uma vez; o rótulo vai no aria-label e
 * no title, e o estado ligado (barra, nota, aquecimento) aparece aceso.
 */
const ExerciseActionBar = ({ actions }: ExerciseActionBarProps) => {
    if (actions.length === 0) return null;

    return (
        <div className="flex items-center justify-center gap-3">
            {actions.map(({ key, label, icon: Icon, onClick, active, disabled }) => (
                <button
                    key={key}
                    type="button"
                    onClick={onClick}
                    disabled={disabled}
                    aria-pressed={active}
                    aria-label={label}
                    title={label}
                    className={cn(
                        "size-10 rounded-full flex items-center justify-center transition-colors disabled:opacity-40",
                        active ? "bg-primary/15 text-primary" : "bg-muted/60 text-muted-foreground"
                    )}
                >
                    <Icon className="size-[18px]" aria-hidden />
                </button>
            ))}
        </div>
    );
};

export default ExerciseActionBar;
