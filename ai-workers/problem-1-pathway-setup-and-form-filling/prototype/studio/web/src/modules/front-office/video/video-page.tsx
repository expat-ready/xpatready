// FO-3v part 1b (brief lead-b-briefs/FO-3v.md DW7; AG-4-58 rules 2-4, §8; AG-4-59; AG-16-73; R1.112, QA-850): My account
// → Video inside PF-6's PlatformFrame. One field, "My meeting link", read from and saved to GET/PUT
// /api/front-office/me/video (FO-3v part 1): the caller's own record only, no key. The server's refusal (422, fields.
// myMeetingLink) is shown on the field in its own words; an empty field clears the link. "Use for my video bookings"
// lists only the sources the person has (part 1: My meeting link once saved; Zoom and Meet/Teams come later).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { PlatformFrame } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { looksLikeLink, SOURCE_WORDS, VideoView, WORDS } from "./contract";

function MyVideo() {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const key = ["fo", "video", token];
  const q = useQuery({ queryKey: key, enabled: !!token, retry: false, queryFn: async () => VideoView.parse(await staffApi("/front-office/me/video")) });
  const [draft, setDraft] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  if (q.isError) return <Notice tone="danger" title="Could not load your video settings" action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</Notice>;
  if (!q.data) return <p role="status" className="text-sm text-text-muted" data-loading>Loading your video settings…</p>;
  const v = q.data, value = draft ?? v.myMeetingLink ?? "";
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const link = value.trim();
    setProblem(null);
    if (!looksLikeLink(link)) { setError(WORDS.invalid); input.current?.focus(); return; }
    if (link === (v.myMeetingLink ?? "")) { setError(null); setDraft(null); toast.push({ tone: "info", text: WORDS.unchanged }); return; }
    setBusy(true);
    try {
      const saved = VideoView.parse(await staffApi("/front-office/me/video", { method: "PUT", json: { myMeetingLink: link || null } }));
      qc.setQueryData(key, saved); setDraft(null); setError(null);
      toast.push({ tone: "ok", text: saved.myMeetingLink ? WORDS.saved : WORDS.cleared });
    } catch (x) {
      const field = x instanceof StaffApiError ? x.field("myMeetingLink") : null;
      if (field) { setError(field); input.current?.focus(); }
      else setProblem(x instanceof StaffApiError ? x.message : "Something went wrong. Your link was not saved. Please try again.");
    } finally { setBusy(false); }
  };
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <form onSubmit={save} noValidate data-video-form>
        <Field label={WORDS.label} hint={WORDS.hint} error={error}>
          <Input ref={input} type="url" inputMode="url" autoComplete="url" spellCheck={false} value={value} maxLength={4096} placeholder="https://"
            onChange={(e) => { setDraft(e.target.value); if (error) setError(null); }} data-video-link />
        </Field>
        {problem ? <div className="mt-3"><Notice tone="danger" title="Not saved">{problem}</Notice></div> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="submit" busy={busy} data-video-save>Save</Button>
          {v.myMeetingLink ? <Button type="button" variant="outline" disabled={busy} onClick={() => { setDraft(""); setError(null); }} data-video-clear>Clear the link</Button> : null}
        </div>
      </form>
      <section aria-labelledby="video-use" data-video-use>
        <h2 id="video-use" className="mb-1 text-base font-semibold">{WORDS.use}</h2>
        {v.sources.length === 0 ? <p className="text-sm text-text-muted" data-video-none>{WORDS.noSource}</p>
          : <p className="text-sm" data-video-choice>{SOURCE_WORDS[v.sourceChoice ?? v.sources[0]]}</p>}
      </section>
    </div>
  );
}

export function VideoPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.title }]}>
      <h1 className="mb-1 text-xl font-semibold">{WORDS.title}</h1>
      <p className="mb-4 text-sm text-text-muted">{WORDS.intro}</p>
      <MyVideo />
    </PlatformFrame>
  );
}
