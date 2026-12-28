import React, { useState } from "react";
import { LuChevronDown, LuPin, LuPinOff, LuSparkles } from "react-icons/lu";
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

    return (
        <div className="mb-6">
            <div className="group overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                {/* Header */}
                <div
                    className="flex flex-col sm:flex-row items-start justify-between gap-4 px-5 py-4 select-none hover:bg-gray-50/60 cursor-pointer"
                    onClick={toggleExpand}
                >
                    <div className="flex items-start gap-3.5">
                        <span className="text-base font-semibold leading-5 text-gray-400">Q</span>
                        <h3 className="text-[16px] md:text-[18px] font-semibold text-gray-900">
                            {question}
                        </h3>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Hover actions: fade in without shifting layout */}
                        <div className="flex items-center gap-2 ">
                            <button
                                type="button" aria-label={isPinned ? "Unpin question" : "Pin question"}
                                onClick={(e) => { e.stopPropagation(); onTogglePin(); }}
                                className="flex items-center gap-2 rounded-md border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800 hover:border-indigo-200"
                            >
                                {isPinned ? <LuPinOff className="text-xs" /> : <LuPin className="text-xs" />}
                            </button>

                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setIsExpanded(true); onLearnMore(); }} aria-label="Learn more"
                                className="inline-flex items-center gap-1.5 rounded-md border border-cyan-100 bg-cyan-50 px-3 py-1 text-[13px] font-medium text-cyan-800 hover:border-cyan-200"
                            >
                                <LuSparkles size={16} className="shrink-0" />
                                <span className="hidden md:block leading-none">Learn More</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggleExpand(); }}
                            className="text-gray-400 hover:text-gray-600 -mr-1"
                            aria-label="Toggle answer" aria-expanded={isExpanded}
                        >
                            <LuChevronDown
                                size={20}
                                className={`transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
                            />
                        </button>
                    </div>
                </div>

                <label className="inline-flex items-center gap-2 px-5 pb-3 text-sm">
                    <input type="checkbox" checked={pendingPractice ?? practiced} disabled={pendingPractice !== null}
                      onChange={async () => {
                        setPendingPractice(!practiced);
                        await onPractice();
                        setPendingPractice(null);
                      }} /> Practiced
                </label>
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
