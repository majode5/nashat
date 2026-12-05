import { getMessages } from "@/i18n";

export const MAIN_CONTENT_ID = "main-content";

/** Keyboard users can jump straight to the main content. */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only rounded-md bg-primary-700 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50"
    >
      {getMessages().layout.skipToContent}
    </a>
  );
}
