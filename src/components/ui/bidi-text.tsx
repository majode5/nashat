import { splitNumberRuns } from "@/utils/bidi";

/**
 * User-written text in a right-to-left page with number runs (phone numbers,
 * times, prices) isolated as left-to-right so their digit groups keep the
 * typed order.
 */
export function BidiText({ text }: { text: string }) {
  return splitNumberRuns(text).map((segment, index) =>
    segment.ltr ? (
      <bdi key={index} dir="ltr">
        {segment.text}
      </bdi>
    ) : (
      segment.text
    ),
  );
}
