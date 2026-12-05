import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

/**
 * Fluxos prontos que o cliente mostra como atalhos (no Claude, no menu "+"). Cada prompt
 * só devolve o roteiro: quem busca os dados é a LLM, chamando as tools.
 *
 * Argumentos de prompt são sempre string no protocolo, por isso `session_id` não é number.
 */

const userMessage = (text: string) => ({
    messages: [{ role: "user" as const, content: { type: "text" as const, text: text.trim() } }],
});

export function registerCoachPrompts(server: McpServer) {
    server.registerPrompt(
        "onboarding",
        {
            title: "Conhecer o atleta",
            description: "Short interview to fill in (or review) the athlete profile and coach notes, so future advice fits the user.",
        },
        () =>
            userMessage(`
I want you to get to know me as my coach.

1. get_athlete_context to see what is already saved, and list_sessions (limit 10) to see how I've actually been training.
2. Ask me only what is missing or looks outdated, a few questions at a time: goal, experience, days per week, session length (shortest worth it and longest I have), equipment available, limitations or injuries. Use my training history to suggest answers I can just confirm. If there are recent pain mentions, ask about them.
3. Save the profile with update_athlete_profile and set onboarding_status COMPLETE (or SKIPPED if I'd rather not answer). Save injuries and relevant context as separate notes with add_coach_note (ask before saving anything sensitive).
4. Finish with a 3-line summary of how you will coach me.
`),
    );

    server.registerPrompt(
        "weekly_review",
        {
            title: "Revisão da semana",
            description: "Review the last 7 days of training against the active program and recent history, ending with up to 3 concrete actions.",
        },
        () =>
            userMessage(`
Do my weekly training review.

1. get_athlete_context, then get_training_status: sessions this week vs. my usual and my target days, and sets per muscle vs. my usual average and the plan. Point out muscles that got nothing, especially single points of failure.
2. list_sessions with "from" set to 7 days ago to see what I actually did.
3. detect_stalls: for each stalled or regressing exercise, check its evidence, say why it likely stalled (RPE, frequency, volume from step 1) and what to do: follow the app's prescription, deload, or swap the exercise (get_exercise_alternatives). Look at adherence too: exercises I keep skipping, weigh-ins.
4. If there are recent pain mentions, search_observations (pain_only) to see whether it is recurring.
5. preview_next_session to see what the app will prescribe next.
6. Reply with: sessions done vs. planned, what went well, what stalled or was skipped, and at most 3 concrete actions for next week (exercise, load, reps), consistent with the app's prescription unless you explain why not.
7. Act on the actions as my autonomy level allows (coachAutonomy): leave a coach message on the next session with what matters most, and change exercises only if allowed. Tell me exactly what you changed.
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

1. analyze_session on it: it already compares each exercise with the previous session of the same workout (vsPrevious) and brings my comments and skipped exercises.
2. Flag PRs, regressions, skipped exercises, pain in my comments and sets marked excluded.
3. preview_next_session with that workout_id for what the app will prescribe next time.
4. Reply with a score out of 10, what went well, what to watch, and what to aim for next time on each exercise (use the app's prescription). Keep it short.
5. If something should change for next time, leave a coach message on that workout (leave_coach_message). Change the plan only if my autonomy level allows it, and tell me what you changed.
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

1. Read my situation: get_athlete_context, get_stats, list_workouts and analyze_workout_volume.
2. If the profile lacks days per week, session length, equipment or limitations, ask me before proposing (and save the answers with update_athlete_profile). Respect my coach notes, especially injuries.
3. Propose the program: workouts in cycle order, each with exercises (from list_exercises), sets x reps, and the planned sets per target muscle. Explain why it fits me.
4. Wait for my OK. Only then create the workouts (create_workout), the program (create_program), and ask whether to activate it.
`),
    );
}
