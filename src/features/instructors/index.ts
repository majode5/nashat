/** Public API of the instructors feature (client-safe). */
export {
  buildContactOptions,
  formatIsraeliPhone,
  toInternationalDigits,
  type ContactKind,
  type ContactOption,
  type PublicContactDetails,
} from "./domain/contact-options";
export type { InstructorProfile, InstructorStatus, OwnInstructorProfile } from "./types";
export { ContactLinks, type ContactLinksProps } from "./components/contact-links";
export { InstructorSummary, type InstructorSummaryProps } from "./components/instructor-summary";
export { InstructorProfileForm, type InstructorProfileFormProps } from "./components/instructor-profile-form";
