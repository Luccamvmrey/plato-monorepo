import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

/**
 * Fluxos prontos que o cliente mostra como atalhos (no Claude, no menu "+"). Cada prompt
 * só devolve o roteiro: quem busca os dados é a LLM, chamando as tools.
 *
 * Argumentos de prompt são sempre string no protocolo, por isso `session_id` não é number.
 * `onboarding` entra junto com `update_athlete_profile` (passo 3 do plano).
 */

const userMessage = (text: string) => ({
    messages: [{ role: "user" as const, content: { type: "text" as const, text: text.trim() } }],
});

export function registerCoachPrompts(server: McpServer) {
    server.registerPrompt(
        "weekly_review",
        {
            title: "Revisão da semana",
            description: "Review the last 7 days of training against the active program and recent history, ending with up to 3 concrete actions.",
        },
        () =>
            userMessage(`
Do my weekly training review.

1. get_active_program, then list_sessions with "from" set to 7 days ago, and list_sessions for the 4 weeks before that to compare frequency.
2. analyze_workout_volume for the active program's workouts: check single points of failure against what I actually did this week.
3. For the 3-5 main lifts I trained this week, get_exercise_history and judge progression with Plato's rules (double progression, RPE veto, deload after 3 stalled sessions at RPE >= 9).
4. Reply with: sessions done vs. planned, what went well, what stalled or was skipped, and at most 3 concrete actions for next week (exercise, load, reps). Do not change anything in Plato.
`),
    );

    server.registerPrompt(
        "session_debrief",
        {
            title: "Debrief do treino",
            description: "Debrief of a completed session compared with the previous session of the same workout. Defaults to the latest completed session.",
            argsSchema: z.object({
                session_id: z.string().optional().describe("Session ID. Leave empty for the latest completed session."),
            }),
        },
        ({ session_id }) => {
            const target = session_id
                ? `session ${session_id}`
                : "my latest completed session (list_sessions with limit 3, pick the newest with completedAt)";

            return userMessage(`
Debrief ${target}.

1. analyze_session on it.
2. list_sessions filtered by the same workout_id to find the previous completed session of that workout, and analyze_session on it too.
3. Compare exercise by exercise: load, reps and RPE. Flag PRs, regressions and sets marked excludedFromRecords.
4. Reply with a score out of 10, what went well, what to watch, and what to aim for next time on each exercise. Keep it short and do not change anything in Plato.
`);
        },
    );

    server.registerPrompt(
        "plan_program",
        {
            title: "Montar programa",
            description: "Design a new training program from the user's history and goals. Proposes first; creates only after explicit approval.",
            argsSchema: z.object({
                goal: z.string().optional().describe("What the program should achieve, in the user's words (e.g. 'mais foco em costas, 4x por semana')."),
            }),
        },
        ({ goal }) =>
            userMessage(`
Help me plan a new training program.${goal ? `\n\nWhat I want: ${goal}` : ""}

1. Read my situation: get_profile, get_stats, get_active_program, list_workouts and analyze_workout_volume.
2. If you don't know my available days per week, session length, equipment or limitations, ask me before proposing.
3. Propose the program: workouts in cycle order, each with exercises (from list_exercises), sets x reps, and the planned sets per target muscle. Explain why it fits me.
4. Wait for my OK. Only then create the workouts (create_workout), the program (create_program), and ask whether to activate it.
`),
    );
}
