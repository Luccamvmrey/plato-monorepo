import { type LucideIcon } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { cn } from "@/lib/utils.ts";
import type { PropsWithChildren } from "react";

type NavBarSlotProps = {
    link: string;
    slotIcon: LucideIcon;
    label: string;
    /** Marca a aba para o tour de primeira abertura. */
    tourTarget?: string;
};

export const NavBarSlot = ({ link, slotIcon, label, tourTarget }: NavBarSlotProps) => {
    const [, navigate] = useLocation();
    const Icon = slotIcon;
    const [isActive] = useRoute(`${link}/:id?`)

    return (
        // A aba ativa ganha uma pílula interna, como nas barras flutuantes do iOS 26: o
        // azul sozinho num ícone de 20px se perdia contra o vidro.
        <button
            type="button"
            data-tour={tourTarget}
            aria-current={isActive ? "page" : undefined}
            className={cn(
                "flex-1 h-full flex flex-col items-center justify-center gap-0.5 rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                isActive ? "bg-primary/[0.14] text-primary" : "text-muted-foreground"
            )}
            onClick={() => navigate(link)}
        >
            <Icon className="size-5" strokeWidth={isActive ? 2.25 : 1.75} />
            <span className={cn("text-[11px]", isActive && "font-medium")}>
                {label}
            </span>
        </button>
    );
};

export const HeaderSlot = ({ children }: PropsWithChildren) => {
    return (
        <div className="flex items-center gap-2">
            {children}
        </div>
    );
};

export default NavBarSlot;
