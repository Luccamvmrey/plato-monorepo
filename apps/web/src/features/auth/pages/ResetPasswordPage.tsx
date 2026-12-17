import type { FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button.tsx";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { InlineErrorBanner } from "@/core/components/InlineErrorBanner";
import { path } from "@/core/constants/path.ts";
import AuthFormLayout from "@/features/auth/components/AuthFormLayout.tsx";
import { useResetPasswordLogic } from "@/features/auth/hooks/useResetPasswordLogic.ts";

const FORM_ID = "reset-password-form";

const ResetPasswordPage = () => {
    const { submit, passwordError, hasToken, isCheckingToken, isExpired, showPassword, toggleShowPassword, isLoading, wasReset, error } = useResetPasswordLogic();

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        submit(formData.get("password") as string, formData.get("confirmation") as string);
    };

    const showForm = hasToken && !wasReset && !isExpired && !isCheckingToken;

    const description = wasReset
        ? "Senha alterada. Por segurança, encerramos as outras sessões da sua conta."
        : isExpired
            ? "Este link já foi usado ou expirou. Peça um novo: ele vale por 1 hora."
            : hasToken
            ? "Escolha uma nova senha com pelo menos 8 caracteres."
            : "Este link está incompleto. Peça um novo para continuar.";

    return (
        <div className="min-h-dvh w-screen flex flex-col bg-background overflow-y-auto px-4 py-8">
            <div className="m-auto w-full flex justify-center">
                <AuthFormLayout
                    title="Nova senha"
                    description={description}
                    footer={
                        <>
                            {showForm && (
                                <Button type="submit" form={FORM_ID} className="w-full h-12 font-medium" disabled={isLoading}>
                                    {isLoading && <Spinner data-icon="inline-start" />}
                                    {isLoading ? "Salvando..." : "Salvar nova senha"}
                                </Button>
                            )}
                            {(!hasToken || isExpired || error) && (
                                <Button variant="link" asChild className="w-full">
                                    <Link href={path.FORGOT_PASSWORD}>Pedir novo link</Link>
                                </Button>
                            )}
                            <Button variant={wasReset ? "default" : "link"} asChild className="w-full">
                                <Link href={path.LOGIN}>Ir para o login</Link>
                            </Button>
                        </>
                    }
                >
                    {showForm && (
                        <>
                            <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
                                <FieldGroup>
                                    <Field>
                                        <FieldLabel htmlFor="password">Nova senha</FieldLabel>
                                        <div className="relative">
                                        <Input
                                            id="password"
                                            type={showPassword ? "text" : "password"}
                                            name="password"
                                            autoComplete="new-password"
                                            enterKeyHint="next"
                                            aria-invalid={!!passwordError}
                                            className="h-11 rounded-md pr-11"
                                        />
                                        {/* Com "as senhas não são iguais", ver o que foi digitado é o
                                            único jeito de saber qual das duas está errada. */}
                                        <button
                                            type="button"
                                            onClick={toggleShowPassword}
                                            aria-label={showPassword ? "Ocultar senhas" : "Mostrar senhas"}
                                            aria-pressed={showPassword}
                                            className="absolute right-0 top-0 size-11 flex items-center justify-center text-muted-foreground"
                                        >
                                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                        </div>
                                    </Field>
                                    <Field>
                                        <FieldLabel htmlFor="confirmation">Confirme a nova senha</FieldLabel>
                                        <Input
                                            id="confirmation"
                                            type={showPassword ? "text" : "password"}
                                            name="confirmation"
                                            autoComplete="new-password"
                                            enterKeyHint="go"
                                            aria-invalid={!!passwordError}
                                            aria-describedby={passwordError ? "password-error" : undefined}
                                            className="h-11 rounded-md"
                                        />
                                        {passwordError && (
                                            <p id="password-error" role="alert" className="text-destructive text-[12px] mt-1">
                                                {passwordError}
                                            </p>
                                        )}
                                    </Field>
                                </FieldGroup>
                            </form>
                            {error && <InlineErrorBanner message={error} />}
                        </>
                    )}
                </AuthFormLayout>
            </div>
        </div>
    );
};

export default ResetPasswordPage;
