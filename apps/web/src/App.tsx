import { useCheckSession } from "@/core/hooks/useCheckSession.ts";
import { useAppUpdate } from "@/core/hooks/useAppUpdate.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/core/api/queryClient.ts";
import ForgotPasswordPage from "@/features/auth/pages/ForgotPasswordPage.tsx";
import ResetPasswordPage from "@/features/auth/pages/ResetPasswordPage.tsx";
import LegalPage from "@/core/pages/LegalPage.tsx";
import { PRIVACY, TERMS } from "@/core/pages/legal-content.ts";
import { Route, Switch } from "wouter";
import { Toaster } from "@/components/ui/sonner.tsx";
import LoginPage from "@/features/auth/pages/LoginPage.tsx";
import AuthGuard from "@/core/guards/auth.guard.tsx";
import { path } from "@/core/constants/path.ts";
import SignupPage from "@/features/auth/pages/SignupPage.tsx";
import WorkoutListPage from "@/features/workouts/pages/WorkoutListPage.tsx";
import WorkoutEditorPage from "@/features/workouts/pages/WorkoutEditorPage.tsx";
import ProgramListPage from "@/features/workouts/pages/ProgramListPage.tsx";
import ProgramEditorPage from "@/features/workouts/pages/ProgramEditorPage.tsx";
import Layout from "@/core/layout/Layout.tsx";
import ActiveWorkoutPage from "@/features/workouts/pages/ActiveWorkoutPage.tsx";
import WorkoutCompletePage from "@/features/workouts/pages/WorkoutCompletePage.tsx";
import WorkoutSummaryPage from "@/features/workouts/pages/WorkoutSummaryPage.tsx";
import HistoryPage from "@/features/workouts/pages/HistoryPage.tsx";
import ExerciseAnalyticsPage from "@/features/workouts/pages/ExerciseAnalyticsPage.tsx";
import UserProfilePage from "@/features/user/pages/UserProfilePage.tsx";
import ErrorBoundary from "@/core/components/ErrorBoundary";
import NotFoundPage from "@/core/pages/NotFoundPage.tsx";
import SharedPlanPage from "@/features/sharing/pages/SharedPlanPage.tsx";
import SuggestedProgramsPage from "@/features/sharing/pages/SuggestedProgramsPage.tsx";
import EmailUnsubscribePage from "@/features/notifications/pages/EmailUnsubscribePage.tsx";
import AdminDashboardPage from "@/features/admin/pages/AdminDashboardPage.tsx";
import JamJoinPage from "@/features/jam/pages/JamJoinPage.tsx";
import JamQrPage from "@/features/jam/pages/JamQrPage.tsx";

export function App() {
    useCheckSession();
    useAppUpdate();

    return (
        <div className="min-h-dvh w-screen">
            <QueryClientProvider client={queryClient}>
                <Switch>
                    <Route path={path.LOGIN} component={LoginPage}/>
                    <Route path={path.SIGNUP} component={SignupPage}/>
                    <Route path={path.FORGOT_PASSWORD} component={ForgotPasswordPage}/>
                    <Route path={path.RESET_PASSWORD} component={ResetPasswordPage}/>
                    <Route path={path.TERMS}><LegalPage document={TERMS}/></Route>
                    <Route path={path.PRIVACY}><LegalPage document={PRIVACY}/></Route>
                    <Route path={`${path.SHARED}/:token`}>
                        <ErrorBoundary><SharedPlanPage /></ErrorBoundary>
                    </Route>
                    {/* Pública: o QR é lido por quem pode ainda não ter conta. */}
                    <Route path={`${path.JAM}/:token`}>
                        <ErrorBoundary><JamJoinPage /></ErrorBoundary>
                    </Route>
                    <Route path={path.SUGGESTED}>
                        <ErrorBoundary><SuggestedProgramsPage /></ErrorBoundary>
                    </Route>
                    <Route path={`${path.EMAIL_UNSUBSCRIBE}/:token`}>
                        <ErrorBoundary><EmailUnsubscribePage /></ErrorBoundary>
                    </Route>
                    <Route path={`${path.WORKOUT_COMPLETE}/:id`} component={WorkoutCompletePage}/>

                    <Layout>
                        <AuthGuard>
                            {/* Switch interno: garante matching exclusivo e habilita o
                                fallback sem path no fim, que é o 404. */}
                            <Switch>
                                <Route path={path.WORKOUTS}>
                                    <ErrorBoundary><WorkoutListPage /></ErrorBoundary>
                                </Route>

                                <Route path={path.WORKOUT_EDITOR}>
                                    <ErrorBoundary><WorkoutEditorPage /></ErrorBoundary>
                                </Route>
                                <Route path={`${path.WORKOUT_EDITOR}/:id`}>
                                    <ErrorBoundary><WorkoutEditorPage /></ErrorBoundary>
                                </Route>

                                <Route path={path.PROGRAMS}>
                                    <ErrorBoundary><ProgramListPage /></ErrorBoundary>
                                </Route>
                                <Route path={`${path.PROGRAM_EDITOR}/:id`}>
                                    <ErrorBoundary><ProgramEditorPage /></ErrorBoundary>
                                </Route>

                                <Route path={path.ACTIVE_WORKOUT}>
                                    <ErrorBoundary><ActiveWorkoutPage /></ErrorBoundary>
                                </Route>
                                <Route path={`${path.ACTIVE_WORKOUT}/:id`}>
                                    <ErrorBoundary><ActiveWorkoutPage /></ErrorBoundary>
                                </Route>

                                <Route path={`${path.JAM}/:id/qr`}>
                                    <ErrorBoundary><JamQrPage /></ErrorBoundary>
                                </Route>

                                <Route path={`${path.WORKOUT_SUMMARY}/:id`}>
                                    <ErrorBoundary><WorkoutSummaryPage /></ErrorBoundary>
                                </Route>

                                <Route path={path.HISTORY}>
                                    <ErrorBoundary><HistoryPage /></ErrorBoundary>
                                </Route>

                                {/* Function-as-child: esta página recebe `params` por
                                    prop, então não dá para trocar por children solto. */}
                                <Route path={`${path.EXERCISE_ANALYTICS}/:id`}>
                                    {(params) => (
                                        <ErrorBoundary><ExerciseAnalyticsPage params={params} /></ErrorBoundary>
                                    )}
                                </Route>

                                <Route path={path.USER_PROFILE}>
                                    <ErrorBoundary><UserProfilePage /></ErrorBoundary>
                                </Route>

                                <Route path={path.ADMIN}>
                                    <ErrorBoundary><AdminDashboardPage /></ErrorBoundary>
                                </Route>

                                <Route component={NotFoundPage}/>
                            </Switch>
                        </AuthGuard>
                    </Layout>
                </Switch>

                {/* Abaixo do título da tela: no topo, "Treino adicionado." cobria o "Treinos". */}
                <Toaster position="top-center" mobileOffset={{ top: "calc(env(safe-area-inset-top) + 64px)" }} offset={{ top: "calc(env(safe-area-inset-top) + 64px)" }}/>
            </QueryClientProvider>
        </div>
    );
}

export default App;