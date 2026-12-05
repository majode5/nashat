import { Globe, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import type { ContactKind, ContactOption } from "../domain/contact-options";

const icons: Record<ContactKind, LucideIcon> = {
  whatsapp: MessageCircle,
  phone: Phone,
  email: Mail,
  website: Globe,
};

const styles: Record<ContactKind, string> = {
  whatsapp: "border-transparent bg-[#1f7a4d] text-white hover:bg-[#19663f]",
  phone: "border-primary-700 bg-primary-700 text-white hover:bg-primary-800",
  email: "border-line-strong bg-surface text-ink hover:bg-neutral-50",
  website: "border-line-strong bg-surface text-ink hover:bg-neutral-50",
};

export interface ContactLinksProps {
  options: readonly ContactOption[];
  className?: string;
}

/** Working contact links (WhatsApp, call, e-mail, website). */
export function ContactLinks({ options, className }: ContactLinksProps) {
  const t = getMessages().instructor;
  const labels: Record<ContactKind, string> = {
    whatsapp: t.whatsapp,
    phone: t.phone,
    email: t.email,
    website: t.website,
  };

  return (
    <ul className={cn("grid grid-cols-[minmax(0,1fr)] gap-2", className)}>
      {options.map((option) => {
        const Icon = icons[option.kind];
        const external = option.kind === "whatsapp" || option.kind === "website";
        return (
          <li key={option.kind}>
            <a
              href={option.href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={cn(
                "flex min-h-11 items-center justify-between gap-3 rounded-lg border px-4 py-2 font-medium transition-colors",
                styles[option.kind],
              )}
            >
              <span className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                <Icon className="size-5" aria-hidden />
                {labels[option.kind]}
              </span>
              <span dir="ltr" className="min-w-0 truncate text-sm opacity-90">
                {option.display}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
