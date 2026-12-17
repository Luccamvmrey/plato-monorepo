import { Field, FieldGroup, FieldLabel } from "@/components/ui/field.tsx";
import { type FormEvent, useState } from "react";
import { Input } from "@/components/ui/input.tsx";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { getPasswordStrength } from "@/core/utils/validation.ts";
import { Link } from "wouter";
import { path } from "@/core/constants/path.ts";

type SignupFormProps = {
    formId: string;
    onSubmit: (e: FormEvent<HTMLFormElement>) => void;
    errors?: { name?: string; email?: string; password?: string; terms?: string };
    onBlur?: (field: 'name' | 'email' | 'password', value: string) => void;
    draft?: { name: string; email: string };
    onDraftChange?: (field: 'name' | 'email', value: string) => void;
};

const SignupForm = ({ formId, onSubmit, errors, onBlur, draft, onDraftChange }: SignupFormProps) => {
    const [showPassword, setShowPassword] = useState(false);
    const [password, setPassword] = useState("");

    const strength = getPasswordStrength(password);

    return (
        <form id={formId} onSubmit={onSubmit} noValidate>
            <FieldGroup>
                <Field>
                    <FieldLabel htmlFor="username">Nome de Usuário</FieldLabel>
                    <Input
                        id="username"
                        type="text"
                        name="username"
                        placeholder="Seu nome de usuário"
                        autoComplete="username"
                        enterKeyHint="next"
                        aria-invalid={!!errors?.name}
                        aria-describedby={errors?.name ? "username-error" : undefined}
                        className={cn("h-11 rounded-md", errors?.name && "border-destructive")}
                        defaultValue={draft?.name}
                        onChange={(e) => onDraftChange?.('name', e.target.value)}
                        onBlur={(e) => onBlur?.('name', e.target.value)}
                    />
                    {errors?.name && (
                        <p id="username-error" role="alert" className="text-destructive text-[12px] mt-1">
                            {errors.name}
                        </p>
                    )}
                </Field>

                <Field>
                    <FieldLabel htmlFor="email">E-mail</FieldLabel>
                    <Input
                        id="email"
                        type="email"
                        name="email"
                        placeholder="Seu e-mail"
                        autoComplete="email"
                        inputMode="email"
                        enterKeyHint="next"
                        aria-invalid={!!errors?.email}
                        aria-describedby={errors?.email ? "email-error" : undefined}
                        className={cn("h-11 rounded-md", errors?.email && "border-destructive")}
                        defaultValue={draft?.email}
                        onChange={(e) => onDraftChange?.('email', e.target.value)}
                        onBlur={(e) => onBlur?.('email', e.target.value)}
                    />
                    {errors?.email && (
                        <p id="email-error" role="alert" className="text-destructive text-[12px] mt-1">
                            {errors.email}
                        </p>
                    )}
                </Field>

                <Field>
                    <FieldLabel htmlFor="password">Senha</FieldLabel>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            name="password"
                            placeholder="Sua senha"
                            autoComplete="new-password"
                            enterKeyHint="go"
                            aria-invalid={!!errors?.password}
                            aria-describedby={errors?.password ? "password-error" : undefined}
                            className={cn("h-11 rounded-md pr-10", errors?.password && "border-destructive")}
                            onChange={(e) => setPassword(e.target.value)}
                            onBlur={(e) => onBlur?.('password', e.target.value)}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(v => !v)}
                            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                            aria-pressed={showPassword}
                            className="absolute right-1 top-1/2 -translate-y-1/2 size-9 flex items-center justify-center
                                       rounded-md text-muted-foreground hover:text-foreground transition-colors"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                    {password && strength && (
                        <div className="mt-2 space-y-1">
                            <div className="flex gap-1">
                                {[0, 1, 2].map(i => (
                                    <div
                                        key={i}
                                        className={cn(
                                            "h-1 flex-1 rounded-full transition-colors duration-200",
                                            i < { weak: 1, medium: 2, strong: 3 }[strength]
                                                ? { weak: "bg-destructive", medium: "bg-amber-400", strong: "bg-success" }[strength]
                                                : "bg-muted"
                                        )}
                                    />
                                ))}
                            </div>
                            <p
                                aria-live="polite"
                                className={cn("text-[11px]",
                                    strength === 'weak' && "text-destructive",
                                    strength === 'medium' && "text-amber-600",
                                    strength === 'strong' && "text-success"
                                )}
                            >
                                <span className="sr-only">Força da senha: </span>
                                {{ weak: 'Fraca', medium: 'Média', strong: 'Forte' }[strength]}
                            </p>
                        </div>
                    )}
                    {errors?.password && (
                        <p id="password-error" role="alert" className="text-destructive text-[12px] mt-1">
                            {errors.password}
                        </p>
                    )}
                </Field>

                <Field>
                    <label className="flex items-start gap-3 min-h-11 text-[13px] text-muted-foreground">
                        <input
                            type="checkbox"
                            name="acceptedTerms"
                            aria-invalid={!!errors?.terms}
                            aria-describedby={errors?.terms ? "terms-error" : undefined}
                            className="mt-0.5 size-5 shrink-0 accent-primary"
                        />
                        <span>
                            Tenho 18 anos ou mais e aceito os{" "}
                            <Link href={path.TERMS} className="underline text-foreground">Termos de Uso</Link>
                            {" "}e a{" "}
                            <Link href={path.PRIVACY} className="underline text-foreground">Política de Privacidade</Link>.
                        </span>
                    </label>
                    {errors?.terms && (
                        <p id="terms-error" role="alert" className="text-destructive text-[12px] mt-1">
                            {errors.terms}
                        </p>
                    )}
                </Field>
            </FieldGroup>
        </form>
    );
};

export default SignupForm;
