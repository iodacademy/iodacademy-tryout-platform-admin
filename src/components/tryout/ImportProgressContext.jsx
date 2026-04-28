"use client";

import { createContext, useContext, useState, useCallback, useRef } from "react";

const ImportProgressContext = createContext(null);

export function ImportProgressProvider({ children }) {
  const [jobs, setJobs] = useState([]);
  // isPanelExpanded controls the maximize/minimize of the floating panel
  const [isPanelExpanded, setIsPanelExpanded] = useState(true);
  const jobIdCounter = useRef(0);

  const addJob = useCallback((name) => {
    const id = `import_job_${Date.now()}_${jobIdCounter.current++}`;
    const newJob = {
      id,
      name,
      status: "running", // running | success | error
      progress: 0,
      total: 0,
      message: "Memulai proses...",
      createdAt: Date.now(),
    };
    setJobs((prev) => [...prev, newJob]);
    // Auto-expand when a new job is added
    setIsPanelExpanded(true);
    return id;
  }, []);

  const updateJob = useCallback((jobId, updates) => {
    setJobs((prev) =>
      prev.map((job) => (job.id === jobId ? { ...job, ...updates } : job))
    );
  }, []);

  const removeJob = useCallback((jobId) => {
    setJobs((prev) => prev.filter((job) => job.id !== jobId));
  }, []);

  const clearCompletedJobs = useCallback(() => {
    setJobs((prev) => prev.filter((job) => job.status === "running"));
  }, []);

  const hasActiveJobs = jobs.some((j) => j.status === "running");

  return (
    <ImportProgressContext.Provider
      value={{
        jobs,
        isPanelExpanded,
        setIsPanelExpanded,
        addJob,
        updateJob,
        removeJob,
        clearCompletedJobs,
        hasActiveJobs,
      }}
    >
      {children}
    </ImportProgressContext.Provider>
  );
}

export function useImportProgress() {
  const ctx = useContext(ImportProgressContext);
  if (!ctx) throw new Error("useImportProgress must be used within ImportProgressProvider");
  return ctx;
}
