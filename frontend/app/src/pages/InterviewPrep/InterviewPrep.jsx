import React, { useContext, useEffect, useRef, useState } from 'react'
import { useParams } from "react-router-dom";
import moment from "moment";
import { UserContext } from "../../context/userContext";
import { useQuestions } from "./useQuestions";
import { Placeholders, QuestionList } from "./QuestionList";
import { LuCircleAlert, LuListCollapse } from "react-icons/lu";
import SpinnerLoader from "../../components/Loader/SpinnerLoader";
import { toast } from "react-hot-toast";
import DashboardLayout from '../../components/layouts/DashboardLayout';
import RoleInfoHeader from './components/RoleInfoHeader';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPaths';
import QuestionCard from '../../components/Cards/QuestionCard';
import Drawer from '../../components/Drawer';
import SkeletonLoader from '../../components/Loader/SkeletonLoader';
import AIResponsePreview from './components/AIResponsePreview';


const filterColors = {
  All: "bg-orange-50 border-orange-200 text-orange-900 hover:bg-orange-100 aria-pressed:bg-orange-300 aria-pressed:border-orange-400 aria-pressed:text-orange-950",
  Pinned: "bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100 aria-pressed:bg-indigo-700 aria-pressed:border-indigo-700 aria-pressed:text-white",
  Read: "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100 aria-pressed:bg-emerald-700 aria-pressed:border-emerald-700 aria-pressed:text-white",
  Unread: "bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100 aria-pressed:bg-sky-700 aria-pressed:border-sky-700 aria-pressed:text-white",
};

const InterviewPrep = () => {
  const { sessionId } = useParams();

  const { user } = useContext(UserContext);
  return (
    <DashboardLayout>
      {user && <Session key={user._id + sessionId} userId={user._id} sessionId={sessionId} />}
    </DashboardLayout>
  );
};

function Session({ userId, sessionId }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [expanded, setExpanded] = useState(new Set());
  const { pages, progress, session: sessionData, pending, read, pin, generate, term } =
    useQuestions(userId, sessionId, filter, search);
  const { hasNextPage, fetchNextPage, isFetching, isError } = pages;
  const sentinel = useRef(null);
  const waiting = term !== search.trim() || pages.isPending;
  const canLoad = hasNextPage && !isFetching && !isError && !waiting && !pending.length && !pin.isPending;
  useEffect(() => {
    if (!canLoad || !sentinel.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) fetchNextPage({ cancelRefetch: false });
    }, { rootMargin: "0px 0px 320px 0px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [canLoad, fetchNextPage, filter, term]);

  const seen = new Set();
  const items = [];
  for (const page of pages.data?.pages ?? []) {
    for (const q of page.questions) {
      if (seen.has(q._id)) continue;
      seen.add(q._id);
      if (filter === "Read" && !q.practiced) continue;
      if (filter === "Unread" && q.practiced) continue;
      items.push(q);
    }
  }
  const busy = pin.isPending || generate.isPending;
  const renderCard = q => (
    <QuestionCard key={q._id} question={q.question} answer={q.answer}
      isExpanded={expanded.has(q._id)}
      setIsExpanded={open => setExpanded(previous => {
        const next = new Set(previous);
        if (open) next.add(q._id);
        else next.delete(q._id);
        return next;
      })}
      read={!!q.practiced} saving={busy || pending.includes(q._id)}
      onPractice={() => read.mutate({ id: q._id, practiced: !q.practiced })}
      isPinned={q.isPinned} pinning={busy || pending.length > 0}
      onTogglePin={() => pin.mutate(q._id)}
      onLearnMore={() => generateConceptExplanation(q.question)}
    />
  );

  const [errorMsg, setErrorMsg] = useState("");

  const [openLeanMoreDrawer, setOpenLeanMoreDrawer] = useState(false);
  const [explanation, setExplanation] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  // Generate Concept Explanation
  const generateConceptExplanation = async (question) => {


    try {
      setIsLoading(true);
      setErrorMsg("");
      setExplanation(null);
      setOpenLeanMoreDrawer(true);
      const response = await axiosInstance.post(
        API_PATHS.AI.GENERATE_EXPLANATION,
        { question }
      );

      if (response.data) {
        setExplanation(response.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Request failed. Please try again.");
      setErrorMsg("Failed to generate explanation. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <RoleInfoHeader
        role={sessionData?.role || ""}
        topicsToFocus={sessionData?.topicsToFocus || ""}
        experience={sessionData?.experience || "-"}
        questions={progress.data?.totalQuestions ?? "-"}
        description={sessionData?.description || ""}
        lastUpdated={
          sessionData?.updatedAt
            ? moment(sessionData.updatedAt).format("Do MMM YYYY")
            : ""
        }
      />

  <div className="container mx-auto max-w-7xl pt-4 pb-4 px-4 md:px-0">
        <h2 className="text-lg font-semibold color-black">Interview Q & A</h2>
        <div className="my-4 flex flex-wrap items-center gap-2 text-sm">
          <input className="bg-white border border-slate-300 placeholder:text-slate-500 focus:outline-orange-500 rounded-lg px-3 h-9 w-full sm:w-52" type="search" aria-label="Search questions"
            maxLength={200} placeholder="Search questions" value={search} onChange={e => setSearch(e.target.value)} />
          {Object.keys(filterColors).map(label =>
            <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
              className={"px-3 h-9 rounded-full border cursor-pointer transition-colors " + filterColors[label]}>{label}</button>)}
          {progress.data && <span role="status" className="text-slate-600">
            {progress.data.readQuestions} of {progress.data.totalQuestions} read
          </span>}
          {progress.isError && <button className="underline" onClick={() => progress.refetch()}>Retry progress</button>}
        </div>
        <div className="grid grid-cols-12 gap-4 mt-4 mb-10">
          <div className={`col-span-12 min-w-0 ${openLeanMoreDrawer ? "md:col-span-7" : "md:col-span-8"}`}>
            {waiting ? <Placeholders /> : (
              <>
                <QuestionList items={items} renderCard={renderCard} />
                {isError ? (
                  <div role="alert">Could not load questions.{" "}
                    <button className="underline" onClick={() => pages.isFetchNextPageError
                      ? fetchNextPage() : pages.refetch()}>Retry</button>
                  </div>
                ) : hasNextPage ? (
                  <div ref={sentinel} className="min-h-px">
                    {pages.isFetchingNextPage && <Placeholders count={1} />}
                  </div>
                ) : (
                  <>
                    {!items.length && <p>No matching questions.</p>}
                    {filter === "All" && !term && sessionData && (
                      <div className="flex justify-center mt-5">
                        <button className="flex items-center gap-3 text-sm text-white font-medium bg-black px-5 py-2 rounded cursor-pointer disabled:opacity-60"
                          disabled={busy || isFetching || isLoading || pending.length > 0}
                          onClick={() => generate.mutate(sessionData)}>
                          {generate.isPending ? <SpinnerLoader /> : <LuListCollapse className="text-lg" />}
                          Generate More Questions
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <div>
          <Drawer
            isOpen={openLeanMoreDrawer}
            onClose={() => setOpenLeanMoreDrawer(false)}
            title={!isLoading && explanation?.title}
          >
            {errorMsg && (
              <p className="flex gap-2 text-sm text-amber-600 font-medium">
                <LuCircleAlert className="mt-1" /> {errorMsg}
              </p>
            )}

            {isLoading && <SkeletonLoader />}

            {!isLoading && explanation && (
              <AIResponsePreview content={explanation?.explanation} />
            )}
          </Drawer>
        </div>

      </div>
    </>
  )
}

export default InterviewPrep
