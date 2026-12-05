import { McpServer } from "@modelcontextprotocol/server";
import { registerAuthTools } from "./tools/auth.js";
import { registerProfileTools } from "./tools/profile.js";
import { registerExerciseTools } from "./tools/exercises.js";
import { registerWorkoutTools } from "./tools/workouts.js";
import { registerProgramTools } from "./tools/programs.js";
import { registerSessionTools } from "./tools/sessions.js";
import { registerRecordTools } from "./tools/records.js";
import { registerBodyWeightTools } from "./tools/body-weight.js";
import { registerAnalysisTools } from "./tools/analysis.js";
import { registerCoachTools } from "./tools/coach.js";
import { registerProgressionTools } from "./tools/progression.js";
import { registerExerciseResource } from "./resources/exercises.js";
import { isAdminUser, registerCatalogAdminTools } from "./tools/catalog-admin.js";
import { registerCoachPrompts } from "./prompts/coach.js";
import { COACH_INSTRUCTIONS } from "./coach/instructions.js";

export function buildServer(userId: number): McpServer {
    const server = new McpServer(
        { name: "plato", version: "1.0.0" },
        { instructions: COACH_INSTRUCTIONS },
    );

    // O usuário vem do token OAuth validado no transporte; a sessão MCP nasce autenticada.
    const requireAuth = (): number => userId;

    registerAuthTools(server, requireAuth);
    registerProfileTools(server, requireAuth);
    registerExerciseTools(server, requireAuth);
    registerWorkoutTools(server, requireAuth);
    registerProgramTools(server, requireAuth);
    registerSessionTools(server, requireAuth);
    registerRecordTools(server, requireAuth);
    registerBodyWeightTools(server, requireAuth);
    registerAnalysisTools(server, requireAuth);
    registerCoachTools(server, requireAuth);
    registerProgressionTools(server, requireAuth);
    registerExerciseResource(server);
    registerCoachPrompts(server);

    // O catálogo é global: quem não é admin nem vê a ferramenta de escrita.
    if (isAdminUser(userId)) registerCatalogAdminTools(server, requireAuth);

    return server;
}

export function isInitializeRequest(body: unknown): boolean {
    if (typeof body !== "object" || body === null) return false;
    return (body as Record<string, unknown>).method === "initialize";
}
