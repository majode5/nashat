/**
 * Direct contact links an instructor chose to publish. Only real, working
 * links are produced (tel:, WhatsApp, mailto:, https:) — nothing is shown when
 * the instructor keeps contact details private.
 */
export type ContactKind = "phone" | "whatsapp" | "email" | "website";

export interface ContactOption {
  kind: ContactKind;
  href: string;
  /** Human-readable value (rendered left-to-right). */
  display: string;
}

export interface PublicContactDetails {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
}

/** "+972501234567" → "050-123-4567"; other formats are returned unchanged. */
export function formatIsraeliPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  const local = digits.startsWith("972") ? `0${digits.slice(3)}` : digits;
  if (/^05\d{8}$/.test(local)) return `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
  if (/^0[2-9]\d{7}$/.test(local)) return `${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}`;
  return value;
}

/** International digits for tel:/wa.me ("0501234567" → "972501234567"). */
export function toInternationalDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("0") ? `972${digits.slice(1)}` : digits;
}

export function buildContactOptions(details: PublicContactDetails): ContactOption[] {
  const options: ContactOption[] = [];
  if (details.whatsapp) {
    options.push({
      kind: "whatsapp",
      href: `https://wa.me/${toInternationalDigits(details.whatsapp)}`,
      display: formatIsraeliPhone(details.whatsapp),
    });
  }
  if (details.phone) {
    options.push({
      kind: "phone",
      href: `tel:+${toInternationalDigits(details.phone)}`,
      display: formatIsraeliPhone(details.phone),
    });
  }
  if (details.email) {
    options.push({ kind: "email", href: `mailto:${details.email}`, display: details.email });
  }
  if (details.website && /^https:\/\//i.test(details.website)) {
    options.push({
      kind: "website",
      href: details.website,
      display: details.website.replace(/^https:\/\//i, "").replace(/\/$/, ""),
    });
  }
  return options;
}
