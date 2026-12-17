import { useAuth } from "@/features/auth/hooks/useAuth.ts";
import { useReturnPath } from "@/features/auth/hooks/useReturnPath.ts";
import { shareTokenFromReturnPath } from "@plato/shared";
import { useLocation } from "wouter";
import { path } from "@/core/constants/path.ts";
import type { RegisterRequest } from "@/features/auth/auth.types.ts";
import { useState } from "react";
import { isValidEmail } from "@/core/utils/validation.ts";
import { type AxiosError } from "axios";
import { useQuery } from "@tanstack/react-query";
import { SharingService } from "@/features/sharing/sharing.service.ts";
import { useSignupDraft } from "@/features/auth/hooks/useSignupDraft.ts";

type SignupErrors = { name?: string; email?: string; password?: string; terms?: string };

export const useSignupLogic = () => {
    const { registerMutation } = useAuth();
    const [, navigate] = useLocation();
    const { returnPath, withReturn } = useReturnPath();
    const [errors, setErrors] = useState<SignupErrors>({});
    const signupDraft = useSignupDraft();

    // Quem chega por um link compartilhado precisa ver, aqui, o que vai ganhar ao criar a
    // conta. Mesma chave da página do link: em geral já está em cache.
    const sharedPlanToken = shareTokenFromReturnPath(returnPath) ?? undefined;
    const sharedPlanQuery = useQuery({
        queryKey: ["shared-plan", sharedPlanToken],
        queryFn: () => SharingService.getPublic(sharedPlanToken ?? ""),
        enabled: !!sharedPlanToken,
        retry: false,
    });
    const sharedPlan = sharedPlanQuery.data;
    const description = sharedPlan
        ? `Crie sua conta para adicionar ${sharedPlan.kind === "PROGRAM" ? "o programa" : "o treino"} “${sharedPlan.name}” aos seus.`
        : "Crie uma conta para treinar conosco.";

    const FORM_ID = "signup-form";

    const handleBlur = (field: 'name' | 'email' | 'password', value: string) => {
        setErrors(prev => {
            const next = { ...prev };
            if (field === 'name') {
                if (!value) {
                    next.name = "Nome é obrigatório.";
                } else {
                    delete next.name;
                }
            }
            if (field === 'email') {
                if (!value) {
                    next.email = "E-mail é obrigatório.";
                } else if (!isValidEmail(value)) {
                    next.email = "E-mail inválido.";
                } else {
                    delete next.email;
                }
            }
            if (field === 'password') {
                if (value.length > 0 && value.length < 8) {
                    next.password = "A senha deve ter pelo menos 8 caracteres.";
                } else {
                    delete next.password;
                }
            }
            return next;
        });
    };

    const signup = (data: RegisterRequest) => {
        const newErrors: SignupErrors = {};
        if (!data.name) {
            newErrors.name = "Nome é obrigatório.";
        }
        if (!data.email) {
            newErrors.email = "E-mail é obrigatório.";
        } else if (!isValidEmail(data.email)) {
            newErrors.email = "E-mail inválido.";
        }
        if (!data.password || data.password.length < 8) {
            newErrors.password = "A senha deve ter pelo menos 8 caracteres.";
        }
        if (!data.acceptedTerms) {
            newErrors.terms = "Aceite os termos para criar sua conta.";
        }
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }
        registerMutation.mutate({ ...data, sharedPlanToken }, { onSuccess: signupDraft.clear });
    }

    const handleGoBack = () => {
        navigate(withReturn(path.LOGIN));
    }

    const emailTakenError = registerMutation.isError && (registerMutation.error as AxiosError)?.response?.status === 409
        ? "E-mail já cadastrado."
        : undefined;

    const combinedErrors = { ...errors, ...(emailTakenError ? { email: emailTakenError } : {}) };

    return {
        FORM_ID,
        signup,
        isLoading: registerMutation.isPending,
        signupError: registerMutation.isError && !emailTakenError
            ? "Falha ao criar conta. Verifique os dados e tente novamente."
            : null,
        handleGoBack,
        errors: combinedErrors,
        handleBlur,
        description,
        draft: signupDraft.draft,
        saveDraft: signupDraft.save,
    }
}
