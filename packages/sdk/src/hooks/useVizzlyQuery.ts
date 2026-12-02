import { useState, useCallback, useRef } from "react";
import type { ChartSpec } from "@vizzly-sa/shared";
import { useVizzlyConfig } from "../context";

export function useVizzlyQuery() {
  const { embedToken, controlPlaneUrl, projectId, onTokenExpired } = useVizzlyConfig();
  const [data, setData] = useState<ChartSpec | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // P3 FIX: Track the in-flight request so we can cancel the previous one
  const abortRef = useRef<AbortController | null>(null);

  const executeNLQuery = useCallback(async (question: string, dateRange?: { from: string; to: string }) => {
    // P3 FIX: Cancel any in-flight request before starting a new one
    if (abortRef.current) {
      abortRef.current.abort();
    }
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
        body: JSON.stringify({ question, projectId, dateRange }),
        signal: controller.signal, // P3 FIX: Pass the abort signal
      });
    };

    try {
      let res = await makeRequest(embedToken);

      // S19 FIX: If unauthorized (token expired), try to refresh
      if (res.status === 401 && onTokenExpired) {
        const newToken = await onTokenExpired();
        res = await makeRequest(newToken);
      }

      // P3 FIX: Safe error parsing — don't crash if response isn't JSON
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
    } catch (err: any) {
      // P3 FIX: Ignore AbortError — it means a newer request is in flight
      if (err.name === "AbortError") return;
      setError(err.message);
      setData(null);
    } finally {
      // Only clear loading if this is still the active request
      if (abortRef.current === controller) {
        setLoading(false);
        abortRef.current = null;
      }
    }
  }, [embedToken, controlPlaneUrl, projectId, onTokenExpired]);

  return { data, loading, error, executeNLQuery };
}