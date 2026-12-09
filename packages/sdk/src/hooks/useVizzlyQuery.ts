import { useState, useCallback, useRef } from "react";
import type { ChartSpec } from "@vizzly-sa/shared";
import { useVizzlyConfig } from "../context";

interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
}

export function useVizzlyQuery() {
  const { embedToken, controlPlaneUrl, projectId, onTokenExpired } = useVizzlyConfig();
  const [data, setData] = useState<ChartSpec | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // V4 FIX: Track conversation history (no hard limit, user controls via "Start new conversation")
  const [history, setHistory] = useState<ConversationTurn[]>([]);
  
  const abortRef = useRef<AbortController | null>(null);

  const executeNLQuery = useCallback(async (question: string, dateRange?: { from: string; to: string }) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const makeRequest = async (token: string) => {
      return fetch(`${controlPlaneUrl}/v1/query/nl`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "x-project-id": projectId,
        },
        body: JSON.stringify({ 
          question, 
          projectId, 
          dateRange,
          conversationHistory: history, // V4 FIX: Send history
        }),
        signal: controller.signal,
      });
    };

    try {
      let res = await makeRequest(embedToken);

      if (res.status === 401 && onTokenExpired) {
        const newToken = await onTokenExpired();
        res = await makeRequest(newToken);
      }

      if (!res.ok) {
        let errMessage = "Query failed. Please try again.";
        try {
          const errBody = await res.json();
          if (errBody.code === "limit_exceeded") throw new Error("LIMIT_EXCEEDED");
          errMessage = errBody.message || errMessage;
        } catch (parseErr: any) {
          if (parseErr.message === "LIMIT_EXCEEDED") throw parseErr;
          errMessage = `Server error (${res.status}). Please try again.`;
        }
        throw new Error(errMessage);
      }

      const json = await res.json();
      setData(json);

      // V4 FIX: Append to history. No truncation — user decides when to reset.
      setHistory(prev => [
        ...prev,
        { role: "user" as const, content: question },
        { role: "assistant" as const, content: json.meta.explanation || "Chart rendered successfully" },
      ]);
    } catch (err: any) {
      if (err.name === "AbortError") return;
      setError(err.message);
      setData(null);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
        abortRef.current = null;
      }
    }
  }, [embedToken, controlPlaneUrl, projectId, onTokenExpired, history]);

  // V4 FIX: Expose a way to clear history
  const clearHistory = useCallback(() => {
    setHistory([]);
    setData(null);
    setError(null);
  }, []);

  return { data, loading, error, executeNLQuery, clearHistory, history };
}