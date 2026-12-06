import { MessageCircleQuestion } from "lucide-react";
import { LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";
import { AskInstructorForm, type AskInstructorFormProps } from "./ask-instructor-form";

const t = getMessages().messaging.ask;

/**
 * "Ask the instructor" by viewer: visitors get a sign-in link that returns
 * here; parents get the question form; other roles see nothing (the
 * database also refuses conversations not started by a parent).
 */
export function AskInstructorCta({
  viewerRole,
  returnTo,
  ...form
}: AskInstructorFormProps & { viewerRole: string | null; returnTo: string }) {
  if (viewerRole === null) {
    return (
      <LinkButton
        href={`/login?next=${encodeURIComponent(returnTo)}`}
        variant="outline"
        startIcon={<MessageCircleQuestion className="size-4" />}
      >
        {t.signIn}
      </LinkButton>
    );
  }
  if (viewerRole !== "parent") return null;
  return <AskInstructorForm {...form} />;
}
