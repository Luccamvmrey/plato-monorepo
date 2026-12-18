import { AnimatedCheck } from "@/core/components/AnimatedCheck.tsx";
import { useState } from "react";
import { Settings, CircleHelp, Download, LogOut, Trash2 } from "lucide-react";
import { useUserSettings } from "../hooks/useUserSettings";
import { TrackingModeSetting } from "./TrackingModeSetting";
import { BetaProgramSetting } from "./BetaProgramSetting";
import { NotificationSetting } from "@/features/notifications/components/NotificationSetting.tsx";
import { SharedLinksSetting } from "@/features/sharing/components/SharedLinksSetting.tsx";
import { AdminDashboardLink } from "@/features/admin/components/AdminDashboardLink.tsx";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { InlineErrorBanner } from "@/core/components/InlineErrorBanner";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { path } from "@/core/constants/path.ts";
import { useAuthStore } from "@/features/auth/auth.store.ts";
import { requestTourReplay } from "@/features/tour/tour-storage.ts";

const APPEARANCE_OPTIONS = [
    { value: "system", label: "Automático" },
    { value: "light", label: "Claro" },
    { value: "dark", label: "Escuro" },
] as const;

export const GovernanceSettings = () => {
    const {
        theme,
        setTheme,
        handleExportData,
        handleDeleteAccount,
        handleLogout,
        isExporting,
        isDeleting,
        exportSuccess,
        exportError,
        deleteError,
    } = useUserSettings();
    const userId = useAuthStore((state) => state.user?.id);
    const [, navigate] = useLocation();
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [confirmText, setConfirmText] = useState("");

    const handleReplayTour = () => {
        requestTourReplay(userId);
        navigate(path.WORKOUTS);
    };

    const onDeleteConfirm = async () => {
        await handleDeleteAccount();
        if (!deleteError) {
            setDeleteDialogOpen(false);
            setConfirmText("");
        }
    };

    return (
        <>
            <div className="mx-4 mb-4 rounded-xl bg-muted/40 overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
                    <Settings className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <p className="text-[13px] font-medium text-foreground">Configurações</p>
                </div>

                <TrackingModeSetting />

                <NotificationSetting />

                <SharedLinksSetting />

                <BetaProgramSetting />

                <AdminDashboardLink />

                {/* Aparência: segue o sistema por padrão (HIG, dark-mode › Best practices).
                    Claro e escuro continuam para quem quer fixar. */}
                <div className="flex flex-col gap-2 px-4 py-3 border-b border-border">
                    <p id="appearance-label" className="text-[13px] font-medium text-foreground">Aparência</p>
                    <div role="radiogroup" aria-labelledby="appearance-label" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                        {APPEARANCE_OPTIONS.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                role="radio"
                                aria-checked={theme === option.value}
                                onClick={() => setTheme(option.value)}
                                className={cn(
                                    "h-10 rounded-md text-[13px] font-medium transition-colors",
                                    theme === option.value ? "bg-card text-foreground" : "text-muted-foreground"
                                )}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleReplayTour}
                    className="flex items-center gap-3 w-full px-4 py-3 border-b border-border
                               hover:bg-muted/40 transition-colors text-left"
                >
                    <div className="flex-1">
                        <p className="text-[13px] font-medium text-foreground">Rever o tour do app</p>
                        <p className="text-[12px] text-muted-foreground">
                            Na tela inicial e no próximo treino
                        </p>
                    </div>
                    <CircleHelp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                </button>

                {/* Portabilidade de dados */}
                <button
                    onClick={handleExportData}
                    disabled={isExporting}
                    className="flex items-center gap-3 w-full px-4 py-3 border-b border-border
                               hover:bg-muted/40 transition-colors text-left disabled:opacity-50"
                >
                    <div className="flex-1">
                        <p className="text-[13px] font-medium text-foreground">Portabilidade de dados</p>
                        <p className="text-[12px] text-muted-foreground">
                            Exportar todo seu histórico em JSON
                        </p>
                    </div>
                    <div className={cn(
                        "w-4 h-4 flex-shrink-0 transition-colors",
                        exportSuccess ? "text-success" : "text-muted-foreground"
                    )}>
                        {exportSuccess ? <AnimatedCheck className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                    </div>
                </button>

                {exportError && (
                    <div className="px-4 pb-3">
                        <InlineErrorBanner message={exportError} />
                    </div>
                )}

                {/* Encerrar sessão */}
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 w-full px-4 py-3 border-b border-border
                               hover:bg-muted/40 transition-colors text-left"
                >
                    <LogOut className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <p className="text-[13px] font-medium text-foreground">Encerrar sessão</p>
                </button>

                {/* Excluir conta */}
                <button
                    onClick={() => setDeleteDialogOpen(true)}
                    className="flex items-center gap-3 w-full px-4 py-3
                               hover:bg-destructive/5 transition-colors text-left"
                >
                    <Trash2 className="w-4 h-4 text-destructive flex-shrink-0" />
                    <p className="text-[13px] font-medium text-destructive">
                        Excluir conta permanentemente
                    </p>
                </button>
            </div>

            <AlertDialog open={deleteDialogOpen} onOpenChange={(open) => {
                setDeleteDialogOpen(open);
                if (!open) setConfirmText("");
            }}>
                <AlertDialogContent className="rounded-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-[17px] font-medium tracking-[-0.02em]">
                            Excluir conta permanentemente?
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-[13px] text-muted-foreground">
                            Todos os seus treinos, histórico e recordes serão apagados e não poderão
                            ser recuperados. Para confirmar, digite <strong>EXCLUIR</strong> abaixo.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <Input
                        value={confirmText}
                        onChange={e => setConfirmText(e.target.value)}
                        placeholder="EXCLUIR"
                        className="h-11 rounded-md font-mono text-[13px]"
                    />

                    {deleteError && <InlineErrorBanner message={deleteError} />}

                    <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-lg">Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={confirmText !== "EXCLUIR" || isDeleting}
                            onClick={onDeleteConfirm}
                            className="rounded-lg bg-destructive text-destructive-foreground
                                       disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            {isDeleting ? "Excluindo..." : "Excluir conta"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
};
