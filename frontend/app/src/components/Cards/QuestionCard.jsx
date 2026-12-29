import React, { useState } from "react";
import { LuChevronDown, LuCircle, LuCircleCheck, LuPin, LuPinOff, LuSparkles } from "react-icons/lu";
import AIResponsePreview from "../../pages/InterviewPrep/components/AIResponsePreview";

const QuestionCard = ({
    question,
    answer, practiced, note, onPractice, onSave,
    onLearnMore,
    isPinned,
    onTogglePin,
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [pendingPractice, setPendingPractice] = useState(null);
    const [saving, setSaving] = useState(false);
    const [draft, setDraft] = useState(note);
    const toggleExpand = () => {
        setIsExpanded((prev) => !prev);
    };

    const read = pendingPractice ?? practiced;
    const StatusIcon = read ? LuCircleCheck : LuCircle;
    const PinIcon = isPinned ? LuPinOff : LuPin;
    const pinLabel = isPinned ? "Unpin question" : "Pin question";

    return (
        <div className="mb-4">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-4 py-3 hover:bg-gray-50/60">
                    <h3 className="min-w-0 flex-1">
                        <button type="button" aria-expanded={isExpanded} onClick={toggleExpand}
                            className="flex w-full items-start gap-3 text-left text-base font-medium text-gray-900 cursor-pointer">
                            <span aria-hidden="true" className="text-gray-400">Q</span>
                            <span className="min-w-0 [overflow-wrap:anywhere]">{question}</span>
                        </button>
                    </h3>
                    <div className="flex shrink-0 items-center justify-end gap-2 whitespace-nowrap text-xs font-medium [&>button]:cursor-pointer [&>button]:transition-colors">
                        <button type="button" title={pinLabel} aria-label={pinLabel} onClick={onTogglePin}
                            className="grid place-items-center w-9 h-8 sm:h-7 rounded-md border border-indigo-100 bg-indigo-50 text-indigo-800 hover:bg-indigo-100">
                            <PinIcon size={14} />
                        </button>
                        <button type="button" aria-label="Learn More"
                            onClick={() => { setIsExpanded(true); onLearnMore(); }}
                            className="inline-flex items-center gap-1.5 rounded-md border border-cyan-100 bg-cyan-50 px-2 h-8 sm:h-7 text-cyan-800 hover:bg-cyan-100">
                            <LuSparkles size={15} />
                            <span className="max-[360px]:hidden">Learn More</span>
                        </button>
                        <button type="button" disabled={pendingPractice !== null}
                            title={read ? "Mark as unread" : "Mark as read"}
                            onClick={async () => {
                                setPendingPractice(!practiced);
                                try { await onPractice(); } finally { setPendingPractice(null); }
                            }}
                            className={"inline-flex items-center justify-center gap-1.5 rounded-md border w-20 h-8 sm:h-7 disabled:opacity-60 " +
                                (read ? "border-green-100 bg-green-50 text-green-800 hover:bg-green-100"
                                      : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100")}>
                            <StatusIcon size={15} />
                            {read ? "Read" : "Unread"}
                        </button>
                        <button type="button" onClick={toggleExpand} aria-label="Toggle answer" aria-expanded={isExpanded}
                            className="grid place-items-center h-8 w-7 text-gray-500 hover:text-gray-800">
                            <LuChevronDown size={19} className={isExpanded ? "rotate-180" : ""} />
                        </button>
                    </div>
                </div>
                <div
                    className="overflow-hidden bg-gray-50/60"
                    hidden={!isExpanded}
                >
                    <div  className="px-5 pb-5 pt-0">
                        <div className="rounded-lg border text-gray-700 bg-gray-50  p-4 shadow-inner">
                            {isExpanded && <AIResponsePreview content={answer} />}
                            <textarea aria-label="Personal notes" placeholder="Your notes" maxLength={5000}
                              className="block bg-white p-3 border rounded w-full my-3" value={draft} onChange={e => setDraft(e.target.value)} />
                            <button disabled={saving || draft === note} onClick={async () => {
                                setSaving(true);
                                await onSave(draft);
                                setSaving(false);
                            }} className="underline disabled:text-gray-500">{saving ? "Saving…" : draft === note && note ? "Notes saved" : "Save notes"}</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
};

export default QuestionCard;
