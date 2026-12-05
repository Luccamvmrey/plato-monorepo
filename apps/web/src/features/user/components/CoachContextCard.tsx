import { InlineErrorBanner } from "@/core/components/InlineErrorBanner";
import { cn } from "@/lib/utils";
import { useCoachContext } from "../hooks/useCoachContext";
import { COACH_AUTONOMY_OPTIONS } from "../coach-labels";

/**
 * O que a IA conectada pelo MCP sabe sobre a pessoa e quanto ela pode mudar sozinha.
 * Perfil e notas são só leitura (quem escreve é a IA, e a forma de corrigir é pedir a
 * ela). A autonomia é o contrário: só a pessoa muda, aqui, e a IA apenas lê.
 */
export const CoachContextCard = () => {
    const { isLoaded, profileRows, notes, autonomy, autonomyDescription, setAutonomy, hasAutonomyError } = useCoachContext();

    if (!isLoaded) return null;

    return (
        <section className="mx-4 mb-4 bg-card border border-border rounded-xl">
            <div className="px-4 pt-4 pb-2">
                <h2 className="text-[15px] font-medium tracking-[-0.02em]">Coach</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">
                    A IA conectada ao Plato. O perfil e as anotações são dela: para mudar algo, peça a ela.
                </p>
            </div>

            <div className="flex flex-col gap-2 px-4 py-3 border-t border-border">
                <p id="coach-autonomy-label" className="text-[14px] font-medium">O que ela pode fazer sozinha</p>

                <div role="radiogroup" aria-labelledby="coach-autonomy-label" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                    {COACH_AUTONOMY_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={autonomy === option.value}
                            onClick={() => setAutonomy(option.value)}
                            className={cn(
                                "h-10 rounded-md text-[14px] font-medium transition-colors",
                                autonomy === option.value ? "bg-card text-foreground" : "text-muted-foreground"
                            )}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {autonomyDescription && <p className="text-[13px] text-muted-foreground">{autonomyDescription}</p>}

                {hasAutonomyError && <InlineErrorBanner message="Não foi possível salvar. Tente novamente." />}
            </div>

            {profileRows.length > 0 && (
                <dl className="px-4 pb-1">
                    {profileRows.map((row) => (
                        <div key={row.label} className="flex items-baseline gap-3 py-3 border-t border-border">
                            <dt className="text-[13px] text-muted-foreground w-32 shrink-0">{row.label}</dt>
                            <dd className="text-[14px] flex-1 min-w-0">{row.value}</dd>
                        </div>
                    ))}
                </dl>
            )}

            {notes.length > 0 && (
                <div className="px-4 pb-1">
                    <p className="text-[13px] font-medium text-muted-foreground pt-3 pb-1 border-t border-border">
                        {notes.length === 1 ? "1 anotação" : `${notes.length} anotações`}
                    </p>
                    <ul>
                        {notes.map((note) => (
                            <li key={note.id} className="py-3 border-t border-border first:border-t-0">
                                <p className="text-[13px] text-muted-foreground">
                                    {note.category}
                                    {note.exerciseName && ` · ${note.exerciseName}`}
                                </p>
                                <p className="text-[14px] mt-0.5">{note.content}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
};
