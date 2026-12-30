import { useId } from "react";
import { useLanguage } from "@/lib/language";
import { input } from "@/lib/staff-client";
import { absoluteTime, charlotteChoices, charlotteDraft, charlotteInput } from "@/lib/charlotte-time";

export default function CharlotteDateTimeField({ label, value, onChange }: {
  label: string; value: string; onChange: (value: string) => void;
}) {
  const { t } = useLanguage();
  const id = useId();
  const local = charlotteInput(value);
  const choices = charlotteChoices(local);
  // Preserve existing seconds/fractions/offset unless the manager edits them.
  const selected = absoluteTime(value)
    ? choices.find(option => Math.floor(Date.parse(option) / 1000) === Math.floor(Date.parse(value) / 1000)) ?? ""
    : "";
  const nonexistent = !!local && choices.length === 0;

  return <div className="min-w-0 space-y-1">
    <label htmlFor={id} className="block">{t(label)}</label>
    <input id={id} className={input} type="datetime-local" required step="1" value={local}
      aria-invalid={nonexistent || (choices.length === 2 && !selected)}
      aria-describedby={nonexistent || choices.length === 2 ? id + "-hint" : undefined}
      onChange={e => onChange(charlotteDraft(e.target.value))} />
    {nonexistent && <p id={id + "-hint"} className="text-sm text-red-800">{t("This time does not exist in Charlotte. Choose a different time.")}</p>}
    {choices.length === 2 && <div className="space-y-1">
      <label htmlFor={id + "-offset"} id={id + "-hint"} className="text-sm">{t("This hour occurs twice. Choose the correct time.")}</label>
      <select id={id + "-offset"} required className={input} value={selected} onChange={e => onChange(e.target.value || local)}>
        <option value="">{t("Choose time offset")}</option>
        {choices.map(option => <option key={option} value={option}>{option.endsWith("-04:00") ? t("First occurrence (EDT, UTC−04:00)") : t("Second occurrence (EST, UTC−05:00)")}</option>)}
      </select>
    </div>}
  </div>;
}
