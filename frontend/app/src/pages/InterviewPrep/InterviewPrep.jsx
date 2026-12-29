import React, { useEffect, useState } from 'react'
import { useParams } from "react-router-dom";
import moment from "moment";
import { AnimatePresence, motion } from "framer-motion";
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

  const [sessionData, setSessionData] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const items = sessionData?.questions || [];
  const completed = items.filter(q => q.practiced).length;
  const visible = items.filter(q =>
    q.question.toLowerCase().includes(search.trim().toLowerCase()) &&
    (filter === "All" || (filter === "Pinned" ? q.isPinned : filter === "Read" ? q.practiced : !q.practiced))
  );
  const updateQuestion = async (url, body) => {
    try {
      const {data} = await axiosInstance.post(url, body);
      setSessionData(current => ({ ...current, questions: current.questions.map(q =>
        q._id === data.question._id ? { ...q, ...body } : q) }));
    } catch {
      toast.error("Unable to save. Please try again.");
      return false;
    }
    return true;
  };
  const [errorMsg, setErrorMsg] = useState("");

  const [openLeanMoreDrawer, setOpenLeanMoreDrawer] = useState(false);
  const [explanation, setExplanation] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isUpdateLoader, setIsUpdateLoader] = useState(false);
  // Fetch session data by session id
  const fetchSessionDetailsById = async () => {
    try {
      const response = await axiosInstance.get(
        API_PATHS.SESSION.GET_ONE(sessionId)
      );

      if (response.data && response.data.session) {
        setSessionData(response.data.session);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Request failed. Please try again.");
    }

  };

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

  // Pin Question
  const toggleQuestionPinStatus = async (questionId) => {
    try {
      const response = await axiosInstance.post(
        API_PATHS.QUESTION.PIN(questionId)
      );



      if (response.data && response.data.question) {
        // toast.success('Question Pinned Successfully')
        fetchSessionDetailsById();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Request failed. Please try again.");
    }

  };

  // Add more questions to a session
  const uploadMoreQuestions = async () => {
    try {
      setIsUpdateLoader(true);
      // Call AI API to generate questions
      const aiResponse = await axiosInstance.post(
        API_PATHS.AI.GENERATE_QUESTIONS,
        {
          role: sessionData?.role,
          experience: sessionData?.experience,
          topicsToFocus: sessionData?.topicsToFocus,
          numberOfQuestions: 10, fresh: true,
        }
      );

      // Should be array like [{question, answer}, ...]
      const generatedQuestions = aiResponse.data;

      const response = await axiosInstance.post(
        API_PATHS.QUESTION.ADD_TO_SESSION,
        {
          sessionId,
          questions: generatedQuestions,
        }
      );

      if (response.data) {
        toast.success("Added More Q&A!!");
        fetchSessionDetailsById();
      }
    } catch (error) {
      if (error.response && error.response.data.message) {
        setErrorMsg(error.response.data.message);
      } else {
        setErrorMsg("Something went wrong. Please try again.");
      }
    } finally {
      setIsUpdateLoader(false);
    }
  };

  useEffect(() => {
    if (sessionId) {
      fetchSessionDetailsById();
    }

    return () => { };
  }, []);


  return (
    <DashboardLayout>
      <RoleInfoHeader
        role={sessionData?.role || ""}
        topicsToFocus={sessionData?.topicsToFocus || ""}
        experience={sessionData?.experience || "-"}
        questions={sessionData?.questions?.length || "-"}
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
            placeholder="Search questions" value={search} onChange={e => setSearch(e.target.value)} />
          {Object.keys(filterColors).map(label =>
            <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
              className={"px-3 h-9 rounded-full border cursor-pointer transition-colors " + filterColors[label]}>{label}</button>)}
          <span role="status" className="text-slate-600">{completed} of {items.length} read</span>
        </div>
        {sessionData && !visible.length && <p>No matching questions.</p>}
        <div className="grid grid-cols-12 gap-4 mt-4 mb-10">
          <div
            className={`col-span-12 ${openLeanMoreDrawer ? "md:col-span-7" : "md:col-span-8"
              }`}
          >
            <AnimatePresence>
              {visible.map((data, index) => (
                <motion.div
                  key={data._id || index}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{
                    duration: 0.4,
                    type: "spring",
                    stiffness: 100,
                    delay: index * 0.1,
                    damping: 15,
                  }}
                  layout
                  layoutId={`question-${data._id || index}`}
                >
                  <>
                    <QuestionCard
                      practiced={!!data.practiced}
                      onPractice={() => updateQuestion(API_PATHS.QUESTION.PRACTICE(data._id), {practiced: !data.practiced})}
                      question={data?.question}
                      answer={data?.answer}
                      onLearnMore={() => generateConceptExplanation(data.question)}
                      isPinned={data?.isPinned}
                      onTogglePin={() => toggleQuestionPinStatus(data._id)}
                    />


                    {!isLoading &&
                      filter === "All" && !search.trim() && visible.length === index + 1 && (
                        <div className="flex items-center justify-center mt-5">
                          <button
                            className="flex items-center gap-3 text-sm text-white font-medium bg-black px-5 py-2 rounded text-nowrap cursor-pointer"
                            disabled={isLoading || isUpdateLoader}
                            onClick={uploadMoreQuestions}
                          >
                            {isUpdateLoader ? (
                              <SpinnerLoader />
                            ) : (
                              <LuListCollapse className="text-lg" />
                            )}{" "}
                            Load More
                          </button>
                        </div>
                      )}

                  </>

                </motion.div>

              ))}
            </AnimatePresence>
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
    </DashboardLayout>
  )
}

export default InterviewPrep