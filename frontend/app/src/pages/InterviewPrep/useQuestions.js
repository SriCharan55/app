import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import axiosInstance from "../../utils/axiosInstance";
import { API_PATHS } from "../../utils/apiPaths";

const retry = (count, error) => count < 1 && (!error.response || error.response.status >= 500);

export function useQuestions(userId, sessionId, filter, search) {
  const client = useQueryClient();
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const root = ["session", userId, sessionId];
  const pagesKey = [...root, "questions"];
  const progressKey = [...root, "progress"];
  const readKey = [...root, "read"];
  const url = API_PATHS.SESSION.GET_ONE(sessionId);
  const pages = useInfiniteQuery({
    queryKey: [...pagesKey, filter, term],
    initialPageParam: null,
    queryFn: async ({ pageParam, signal }) => {
      const params = { limit: 20, cursor: pageParam, filter: filter.toLowerCase(), search: term };
      return (await axiosInstance.get(url + "/questions", { params, signal })).data;
    },
    getNextPageParam: page => page.pagination.nextCursor ?? undefined,
    staleTime: 300000,
    gcTime: term ? 300000 : 900000,
    retry,
  });
  const progress = useQuery({
    queryKey: progressKey,
    queryFn: async ({ signal }) => (await axiosInstance.get(url + "/progress", { signal })).data,
    staleTime: 60000,
    retry,
  });

  // Update only this row so a failed write cannot undo another question's change.
  function patchRead(id, practiced, delta) {
    client.setQueriesData({ queryKey: pagesKey }, data => data && ({
      ...data,
      pages: data.pages.map(page => ({
        ...page,
        questions: page.questions.map(q => q._id === id ? { ...q, practiced } : q),
      })),
    }));
    client.setQueryData(progressKey, stats => {
      if (!stats) return;
      const readQuestions = stats.readQuestions + delta;
      return { ...stats, readQuestions, unreadQuestions: stats.totalQuestions - readQuestions,
        progressPercentage: Math.round(100 * readQuestions / stats.totalQuestions) };
    });
  }

  const pending = useMutationState({
    filters: { mutationKey: readKey, status: "pending" },
    select: mutation => mutation.state.variables.id,
  });
  const read = useMutation({
    mutationKey: readKey,
    mutationFn: ({ id, practiced }) => axiosInstance.post(API_PATHS.QUESTION.PRACTICE(id), { practiced }),
    onMutate: async ({ id, practiced }) => {
      await client.cancelQueries({ queryKey: root });
      patchRead(id, practiced, practiced ? 1 : -1);
    },
    onError: (_, { id, practiced }) => {
      patchRead(id, !practiced, practiced ? -1 : 1);
      toast.error("Could not save reading progress. Please try again.");
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey: readKey }) !== 1) return;
      client.invalidateQueries({ queryKey: progressKey });
      // Only these lists change membership when a question is marked read.
      for (const name of ["Read", "Unread"]) {
        client.invalidateQueries({ queryKey: [...pagesKey, name] });
      }
    },
  });

  const refresh = () => client.invalidateQueries({ queryKey: root });
  const pin = useMutation({
    mutationFn: id => axiosInstance.post(API_PATHS.QUESTION.PIN(id)),
    onSuccess: refresh,
    onError: () => toast.error("Could not update pin. Please try again."),
  });
  const generate = useMutation({
    mutationFn: async ({ role, experience, topicsToFocus }) => {
      const { data: questions } = await axiosInstance.post(API_PATHS.AI.GENERATE_QUESTIONS,
        { role, experience, topicsToFocus, numberOfQuestions: 10, fresh: true });
      return axiosInstance.post(API_PATHS.QUESTION.ADD_TO_SESSION, { sessionId, questions });
    },
    onSuccess: () => {
      toast.success("New questions added");
      return refresh();
    },
    onError: error => toast.error(error.response?.data?.message || "Could not add questions."),
  });
  const session = pages.data?.pages[0].session ??
    client.getQueriesData({ queryKey: pagesKey }).find(([, data]) => data)?.[1].pages[0].session;

  return { pages, progress, session, pending, read, pin, generate, term };
}
