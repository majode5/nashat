"use client";

import { CircleCheck, CircleDashed, ImagePlus, Plus, Send, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { FormAlert } from "@/components/shared";
import {
  Button,
  Card,
  CardBody,
  Checkbox,
  FormField,
  Input,
  Select,
  Textarea,
  fieldBaseClasses,
  type SelectOption,
} from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, idleFormState } from "@/lib/forms";
import { cn } from "@/utils/cn";
import { DAYS_OF_WEEK, formatDayOfWeek, type DayOfWeek } from "@/utils/format";
import { agorotToShekels } from "@/utils/money";
import { saveCourseAction } from "../actions/course-editor.actions";
import {
  courseCapabilities,
  countSessions,
  publicationIssues,
  type PublicationIssue,
} from "../domain/publication";
import { MAX_WEEKLY_SLOTS, scheduleDays } from "../domain/schedule";
import type { OwnCourse } from "../types";

const t = getMessages();
const e = t.dashboard.editor;

interface SlotRow {
  key: number;
  day: DayOfWeek;
  start: string;
  end: string;
}

interface Snapshot {
  title: string;
  description: string;
  category: string;
  city: string;
  minAge: string;
  maxAge: string;
  price: string;
  startDate: string;
  endDate: string;
  sessionsCount: string;
  capacity: string;
}

const numberOrNull = (value: string) =>
  value.trim() === "" || Number.isNaN(Number(value)) ? null : Number(value);

function readSnapshot(form: HTMLFormElement): Snapshot {
  const data = new FormData(form);
  const get = (name: keyof Snapshot) => String(data.get(name) ?? "");
  return {
    title: get("title"),
    description: get("description"),
    category: get("category"),
    city: get("city"),
    minAge: get("minAge"),
    maxAge: get("maxAge"),
    price: get("price"),
    startDate: get("startDate"),
    endDate: get("endDate"),
    sessionsCount: get("sessionsCount"),
    capacity: get("capacity"),
  };
}

function initialSnapshot(course: OwnCourse | null): Snapshot {
  const text = (value: string | number | null | undefined) =>
    value === null || value === undefined ? "" : String(value);
  return {
    title: text(course?.title),
    description: text(course?.description),
    category: text(course?.categorySlug),
    city: text(course?.citySlug),
    minAge: text(course?.minAge),
    maxAge: text(course?.maxAge),
    price: course?.priceAgorot ? String(agorotToShekels(course.priceAgorot)) : "",
    startDate: text(course?.startDate),
    endDate: text(course?.endDate),
    sessionsCount: text(course?.sessionsCount),
    capacity: text(course?.capacity),
  };
}

export interface CourseEditorProps {
  /** null for a new course. */
  course: OwnCourse | null;
  categories: readonly SelectOption[];
  cities: readonly SelectOption[];
  /** courses.require_admin_approval — decides the submit button wording. */
  requireApproval: boolean;
  /** Today's date (Asia/Jerusalem), computed on the server. */
  today: string;
  /** Whether the instructor's subscription includes the booking & payments add-on. */
  bookingAddonActive: boolean;
}

/**
 * Create / edit a course. Drafts can be saved incomplete; the checklist
 * shows what is still missing before the course can be submitted. The
 * server re-validates everything (Zod, service rules, database).
 */
export function CourseEditor({
  course,
  categories,
  cities,
  requireApproval,
  today,
  bookingAddonActive,
}: CourseEditorProps) {
  const [state, formAction, pending] = useActionState(saveCourseAction, idleFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sessionsRef = useRef<HTMLInputElement>(null);
  const nextKey = useRef(course?.schedule.length ?? 0);
  const [snapshot, setSnapshot] = useState(() => initialSnapshot(course));
  const [slots, setSlots] = useState<SlotRow[]>(() =>
    (course?.schedule ?? []).map((slot, index) => ({ ...slot, key: index })),
  );
  // A picked (not yet saved) cover, remembered with the form state it was picked in.
  const [picked, setPicked] = useState<{ url: string; state: typeof state } | null>(null);
  const [submitter, setSubmitter] = useState<"save" | "submit">("save");
  const [edited, setEdited] = useState<{ state: typeof state; names: Set<string> }>({
    state,
    names: new Set(),
  });
  const markEdited = (name: string) =>
    setEdited((current) => {
      const names = current.state === state ? current.names : new Set<string>();
      if (names.has(name)) return current.state === state ? current : { state, names };
      return { state, names: new Set(names).add(name) };
    });
  // Once a later save succeeds, the stored cover (course.coverUrl) replaces the local preview.
  const preview = picked && !(state.status === "success" && picked.state !== state) ? picked.url : null;

  const capabilities = courseCapabilities(course?.status ?? "draft");
  const listed = course !== null && ["published", "full", "pending_approval"].includes(course.status);

  // The saved file must not be uploaded again with the next save.
  useEffect(() => {
    if (state.status === "success" && fileRef.current) fileRef.current.value = "";
  }, [state]);

  const suggestedSessions = useMemo(
    () =>
      snapshot.startDate && snapshot.endDate
        ? countSessions(snapshot.startDate, snapshot.endDate, scheduleDays(slots))
        : 0,
    [snapshot.startDate, snapshot.endDate, slots],
  );

  const issues: PublicationIssue[] = publicationIssues(
    {
      title: snapshot.title.trim().length >= 3 ? snapshot.title : null,
      description: snapshot.description.trim().length >= 20 ? snapshot.description : null,
      categorySlug: snapshot.category || null,
      citySlug: snapshot.city || null,
      minAge: numberOrNull(snapshot.minAge),
      maxAge: numberOrNull(snapshot.maxAge),
      priceAgorot: (numberOrNull(snapshot.price) ?? 0) > 0 ? 1 : null,
      startDate: snapshot.startDate || null,
      endDate: snapshot.endDate || null,
      sessionsCount:
        numberOrNull(snapshot.sessionsCount) ?? (suggestedSessions > 0 ? suggestedSessions : null),
      capacity: numberOrNull(snapshot.capacity),
      hasCover: Boolean(preview || course?.coverUrl),
      slotCount: slots.length,
    },
    today,
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const intent = button?.getAttribute("value") === "submit" ? "submit" : "save";
    setSubmitter(intent);
    const data = new FormData(event.currentTarget);
    data.set("intent", intent);
    // Dispatching manually (instead of the form action) keeps everything the
    // instructor typed: React would otherwise reset the form after the action.
    startTransition(() => formAction(data));
  };

  const refresh = () => formRef.current && setSnapshot(readSnapshot(formRef.current));
  const updateSlot = (key: number, patch: Partial<SlotRow>) => {
    markEdited("schedule");
    setSlots((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };
  const addSlot = () => {
    markEdited("schedule");
    setSlots((rows) => {
      const last = rows.at(-1);
      return [
        ...rows,
        {
          key: nextKey.current++,
          day: last ? (((last.day + 2) % 7) as DayOfWeek) : 0,
          start: last?.start ?? "16:00",
          end: last?.end ?? "17:00",
        },
      ];
    });
  };

  const dayOptions = DAYS_OF_WEEK.map((day) => ({ value: String(day), label: formatDayOfWeek(day) }));
  const value = (name: keyof Snapshot) => initialSnapshot(course)[name];
  // Errors belong to the last attempt: once a field is edited, its error is hidden.
  const error = (name: string) =>
    edited.state === state && edited.names.has(name) ? undefined : fieldError(state, name);
  const readOnly = !capabilities.edit;

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={onSubmit}
      onInput={(event) => {
        const name = (event.target as HTMLInputElement).name;
        if (name) markEdited(name);
        refresh();
      }}
      onChange={refresh}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start"
      noValidate
    >
      <input type="hidden" name="courseId" value={course?.id ?? ""} />
      <input
        type="hidden"
        name="schedule"
        value={JSON.stringify(slots.map(({ day, start, end }) => ({ day, start, end })))}
      />

      <fieldset disabled={readOnly || pending} className="grid min-w-0 gap-6">
        <FormAlert state={state} />

        <Card>
          <CardBody className="grid gap-4">
            <h2 className="text-lg font-semibold">{e.sections.basics}</h2>
            <FormField
              label={e.fields.title}
              name="title"
              hint={e.fields.titleHint}
              error={error("title")}
              required
            >
              {(control) => <Input {...control} maxLength={140} defaultValue={value("title")} />}
            </FormField>
            <FormField
              label={e.fields.summary}
              name="summary"
              hint={e.fields.summaryHint}
              error={error("summary")}
            >
              {(control) => <Input {...control} maxLength={280} defaultValue={course?.summary ?? ""} />}
            </FormField>
            <FormField
              label={e.fields.description}
              name="description"
              hint={e.fields.descriptionHint}
              error={error("description")}
              required
            >
              {(control) => (
                <Textarea {...control} rows={7} maxLength={8000} defaultValue={value("description")} />
              )}
            </FormField>
            <FormField label={e.fields.category} name="category" error={error("category")} required>
              {(control) => (
                <Select
                  {...control}
                  options={categories}
                  placeholder={e.fields.chooseOption}
                  defaultValue={value("category")}
                />
              )}
            </FormField>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="grid gap-4">
            <h2 className="text-lg font-semibold">{e.sections.place}</h2>
            <FormField label={e.fields.city} name="city" error={error("city")} required>
              {(control) => (
                <Select
                  {...control}
                  options={cities}
                  placeholder={e.fields.chooseOption}
                  defaultValue={value("city")}
                />
              )}
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label={e.fields.venueName}
                name="venueName"
                hint={e.fields.venueNameHint}
                error={error("venueName")}
              >
                {(control) => <Input {...control} maxLength={140} defaultValue={course?.venueName ?? ""} />}
              </FormField>
              <FormField label={e.fields.venueAddress} name="venueAddress" error={error("venueAddress")}>
                {(control) => (
                  <Input {...control} maxLength={240} defaultValue={course?.venueAddress ?? ""} />
                )}
              </FormField>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="grid gap-4">
            <h2 className="text-lg font-semibold">{e.sections.audience}</h2>
            <div className="grid grid-cols-2 gap-4">
              <FormField label={e.fields.minAge} name="minAge" error={error("minAge")} required>
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={18}
                    defaultValue={value("minAge")}
                  />
                )}
              </FormField>
              <FormField label={e.fields.maxAge} name="maxAge" error={error("maxAge")} required>
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={18}
                    defaultValue={value("maxAge")}
                  />
                )}
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label={e.fields.price}
                name="price"
                hint={e.fields.priceHint}
                error={error("price")}
                required
              >
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step="0.01"
                    dir="ltr"
                    defaultValue={value("price")}
                  />
                )}
              </FormField>
              <FormField label={e.fields.capacity} name="capacity" error={error("capacity")} required>
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    inputMode="numeric"
                    min={Math.max(1, course?.reservedSeats ?? 0)}
                    max={500}
                    defaultValue={value("capacity")}
                  />
                )}
              </FormField>
            </div>
          </CardBody>
        </Card>

        <BookingSettings course={course} addonActive={bookingAddonActive} error={error} />

        <Card>
          <CardBody className="grid gap-4">
            <h2 className="text-lg font-semibold">{e.sections.schedule}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={e.fields.startDate} name="startDate" error={error("startDate")} required>
                {(control) => <Input {...control} type="date" defaultValue={value("startDate")} />}
              </FormField>
              <FormField label={e.fields.endDate} name="endDate" error={error("endDate")} required>
                {(control) => <Input {...control} type="date" defaultValue={value("endDate")} />}
              </FormField>
            </div>

            <ScheduleRows
              slots={slots}
              dayOptions={dayOptions}
              error={error("schedule")}
              onChange={updateSlot}
              onRemove={(key) => setSlots((rows) => rows.filter((row) => row.key !== key))}
              onAdd={addSlot}
            />

            <div className="grid gap-1.5">
              <FormField
                label={e.fields.sessionsCount}
                name="sessionsCount"
                error={error("sessionsCount")}
                required
              >
                {(control) => (
                  <Input
                    {...control}
                    ref={sessionsRef}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={1000}
                    className="max-w-40"
                    defaultValue={value("sessionsCount")}
                  />
                )}
              </FormField>
              {suggestedSessions > 0 && String(suggestedSessions) !== snapshot.sessionsCount && (
                <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
                  {e.fields.sessionsSuggestion(suggestedSessions)}
                  <button
                    type="button"
                    className="font-medium text-primary-700 underline-offset-4 hover:underline"
                    onClick={() => {
                      if (sessionsRef.current) sessionsRef.current.value = String(suggestedSessions);
                      markEdited("sessionsCount");
                      refresh();
                    }}
                  >
                    {e.fields.useSuggestion}
                  </button>
                </p>
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="grid gap-4">
            <h2 className="text-lg font-semibold">{e.sections.cover}</h2>
            <CoverField
              currentUrl={preview ?? course?.coverUrl ?? null}
              isPreview={preview !== null}
              error={error("cover")}
              inputRef={fileRef}
              onPick={(file) => {
                markEdited("cover");
                if (picked) URL.revokeObjectURL(picked.url);
                setPicked(file ? { url: URL.createObjectURL(file), state } : null);
              }}
            />
          </CardBody>
        </Card>
      </fieldset>

      <aside className="grid gap-4 lg:sticky lg:top-24">
        <Checklist issues={issues} />
        {!readOnly && (
          <Card>
            <CardBody className="grid gap-3">
              <Button
                type="submit"
                variant="outline"
                name="intent"
                value="save"
                isLoading={pending && submitter === "save"}
                disabled={pending}
              >
                {e.saveDraft}
              </Button>
              {capabilities.submit && (
                <>
                  <Button
                    type="submit"
                    startIcon={<Send />}
                    name="intent"
                    value="submit"
                    isLoading={pending && submitter === "submit"}
                    disabled={pending}
                  >
                    {requireApproval ? e.saveAndSubmit : e.saveAndPublish}
                  </Button>
                  <p className="text-xs text-ink-muted">{requireApproval ? e.approvalNote : e.directNote}</p>
                </>
              )}
              {listed && <p className="text-xs text-ink-muted">{e.liveNote}</p>}
            </CardBody>
          </Card>
        )}
      </aside>
    </form>
  );
}

function ScheduleRows({
  slots,
  dayOptions,
  error,
  onChange,
  onRemove,
  onAdd,
}: {
  slots: readonly SlotRow[];
  dayOptions: readonly SelectOption[];
  error?: string;
  onChange: (key: number, patch: Partial<SlotRow>) => void;
  onRemove: (key: number) => void;
  onAdd: () => void;
}) {
  const id = useId();
  return (
    <fieldset className="grid gap-2" aria-describedby={error ? `${id}-error` : `${id}-hint`}>
      <legend className="text-sm font-medium">
        {e.fields.schedule}{" "}
        <span className="text-danger" aria-hidden>
          *
        </span>
      </legend>
      <p id={`${id}-hint`} className="text-sm text-ink-muted">
        {e.fields.scheduleHint}
      </p>
      <ul className="grid gap-2">
        {slots.map((slot, index) => (
          <li
            key={slot.key}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 rounded-lg border border-line p-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:border-0 sm:p-0"
          >
            <label className="col-span-3 grid gap-1 text-xs text-ink-muted sm:col-span-1">
              {e.fields.day}
              <select
                className={cn(fieldBaseClasses, "h-11 px-2")}
                value={slot.day}
                onChange={(event) => onChange(slot.key, { day: Number(event.target.value) as DayOfWeek })}
              >
                {dayOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs text-ink-muted">
              {e.fields.startTime}
              <input
                type="time"
                className={cn(fieldBaseClasses, "h-11 px-2")}
                value={slot.start}
                onChange={(event) => onChange(slot.key, { start: event.target.value })}
                required
              />
            </label>
            <label className="grid gap-1 text-xs text-ink-muted">
              {e.fields.endTime}
              <input
                type="time"
                className={cn(fieldBaseClasses, "h-11 px-2")}
                value={slot.end}
                onChange={(event) => onChange(slot.key, { end: event.target.value })}
                required
              />
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${e.fields.removeSlot} ${index + 1}`}
              onClick={() => onRemove(slot.key)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          startIcon={<Plus />}
          onClick={onAdd}
          disabled={slots.length >= MAX_WEEKLY_SLOTS}
        >
          {e.fields.addSlot}
        </Button>
      </div>
    </fieldset>
  );
}

function CoverField({
  currentUrl,
  isPreview,
  error,
  inputRef,
  onPick,
}: {
  currentUrl: string | null;
  isPreview: boolean;
  error?: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onPick: (file: File | null) => void;
}) {
  const [fileName, setFileName] = useState<string | null>(null);
  return (
    <FormField label={e.fields.cover} name="cover" hint={e.fields.coverHint} error={error} required>
      {({ invalid, ...control }) => (
        <div className="grid gap-3">
          <div className="relative aspect-[16/9] w-full max-w-md overflow-hidden rounded-lg border border-line bg-neutral-50">
            {currentUrl ? (
              <Image
                src={currentUrl}
                alt={e.fields.coverCurrent}
                fill
                sizes="(min-width: 640px) 28rem, 100vw"
                className="object-cover"
                unoptimized
              />
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-ink-muted">
                <ImagePlus className="size-8" aria-hidden />
                {e.fields.coverNone}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              {...control}
              aria-invalid={invalid || undefined}
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="peer sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setFileName(file?.name ?? null);
                onPick(file);
              }}
            />
            <label
              htmlFor={control.id}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-primary-50 px-3 text-sm font-medium text-primary-800 peer-focus-visible:ring-3 peer-focus-visible:ring-primary-100 hover:bg-primary-100"
            >
              <ImagePlus className="size-4" aria-hidden />
              {currentUrl ? e.fields.coverChange : e.fields.coverPick}
            </label>
            {isPreview && fileName && (
              <span className="max-w-full truncate text-sm text-ink-muted" dir="auto">
                {fileName}
              </span>
            )}
          </div>
        </div>
      )}
    </FormField>
  );
}

function Checklist({ issues }: { issues: readonly PublicationIssue[] }) {
  const labels = e.checklist.issues;
  return (
    <Card>
      <CardBody className="grid gap-3">
        <h2 className="font-semibold">{e.checklist.title}</h2>
        {issues.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-success">
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            {e.checklist.ready}
          </p>
        ) : (
          <>
            <p className="text-sm text-ink-muted">{e.checklist.missing}</p>
            <ul className="grid gap-1.5 text-sm">
              {issues.map((issue) => (
                <li key={issue} className="flex items-center gap-2">
                  <CircleDashed className="size-4 shrink-0 text-warning" aria-hidden />
                  {labels[issue]}
                </li>
              ))}
            </ul>
          </>
        )}
      </CardBody>
    </Card>
  );
}

/**
 * Online booking settings. Without the booking add-on the fields are replaced
 * by an explanation (current values travel along unchanged as hidden inputs).
 */
function BookingSettings({
  course,
  addonActive,
  error,
}: {
  course: OwnCourse | null;
  addonActive: boolean;
  error: (name: string) => string | undefined;
}) {
  const b = t.bookings.editor;
  const deposit = course?.depositAgorot ? String(agorotToShekels(course.depositAgorot)) : "";
  const [enabled, setEnabled] = useState(course?.bookingEnabled ?? false);

  if (!addonActive && !course?.bookingEnabled) {
    return (
      <Card>
        <CardBody className="grid gap-2">
          <h2 className="text-lg font-semibold">{b.section}</h2>
          <p className="text-sm text-ink-muted">
            {b.addonRequired}{" "}
            <Link href="/dashboard/subscription" className="font-medium text-primary-700 underline">
              {b.addonLink}
            </Link>
          </p>
          {course?.allowCashPayment && <input type="hidden" name="allowCash" value="on" />}
          {deposit && <input type="hidden" name="deposit" value={deposit} />}
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardBody className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{b.section}</h2>
          {course && course.reservedSeats > 0 && (
            <Link
              href={`/dashboard/bookings?course=${course.id}`}
              className="text-sm font-medium text-primary-700 underline-offset-4 hover:underline"
            >
              {b.bookingsLink}
            </Link>
          )}
        </div>
        {!addonActive && <p className="text-sm text-warning">{b.addonRequired}</p>}
        <Checkbox
          name="bookingEnabled"
          label={b.enabled}
          description={b.enabledHint}
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        {error("bookingEnabled") && (
          <p role="alert" className="text-sm font-medium text-danger">
            {error("bookingEnabled")}
          </p>
        )}
        {/* Hidden (not removed) while booking is off: the values are kept and still saved. */}
        <div className="grid gap-4" hidden={!enabled}>
          <Checkbox
            name="allowCash"
            label={b.allowCash}
            description={b.allowCashHint}
            defaultChecked={course?.allowCashPayment ?? false}
          />
          <FormField label={b.deposit} name="deposit" hint={b.depositHint} error={error("deposit")}>
            {(control) => (
              <Input
                {...control}
                type="number"
                inputMode="decimal"
                min={1}
                step="0.01"
                dir="ltr"
                className="max-w-40"
                defaultValue={deposit}
              />
            )}
          </FormField>
        </div>
      </CardBody>
    </Card>
  );
}
