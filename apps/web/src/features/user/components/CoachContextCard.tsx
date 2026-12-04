import { useCoachContext } from "../hooks/useCoachContext";

/**
 * O que a IA conectada pelo MCP sabe sobre a pessoa. Só leitura: perfil e notas são
 * escritos pela IA, e a forma de corrigir é pedir a ela. Mostrar aqui é o que impede
 * o coach de guardar coisas que a pessoa nunca vê.
 */
export const CoachContextCard = () => {
    const { profileRows, notes, hasContent } = useCoachContext();

    if (!hasContent) return null;

    return (
        <section className="mx-4 mb-4 bg-card border border-border rounded-xl">
            <div className="px-4 pt-4 pb-2">
                <h2 className="text-[15px] font-medium tracking-[-0.02em]">O que o coach sabe</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">
                    Guardado pela IA conectada ao Plato. Para mudar algo, peça a ela.
                </p>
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
