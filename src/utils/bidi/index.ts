/**
 * Number runs inside right-to-left text. A phone number such as
 * "050-123 4567" written in an Arabic sentence is shown by the browser's bidi
 * algorithm as "4567 050-123" (the space between digit groups takes the
 * paragraph's direction). Isolating each run as left-to-right keeps the
 * groups in the order they were typed.
 */
export interface TextSegment {
  text: string;
  /** True for a run of digits (with + - . ( ) / and spaces between them). */
  ltr: boolean;
}

// Starts with + or a digit, ends with a digit; joins digit groups separated by
// spaces or common phone/number punctuation. Arabic-Indic digits included.
const NUMBER_RUN = /\+?[\d٠-٩۰-۹](?:[\d٠-٩۰-۹]|[\s\-./()](?=[\s\-./()]*[\d٠-٩۰-۹]))*/g;

export function splitNumberRuns(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(NUMBER_RUN)) {
    const start = match.index;
    if (start > last) segments.push({ text: text.slice(last, start), ltr: false });
    segments.push({ text: match[0], ltr: true });
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), ltr: false });
  return segments;
}
