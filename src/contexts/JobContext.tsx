/* eslint-disable react-hooks/exhaustive-deps */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { Job, JobStatus } from "@/types";
import { DEFAULT_JOBS, LOCAL_STORAGE_KEY } from "@/constants";
import { v4 as uuidv4 } from "uuid";
import { toast } from "@/components/ui/use-toast";

interface JobContextType {
  jobs: Job[];
  filteredJobs: Job[];
  statusFilter: string;
  textFilter: string;
  hasNewJobs: boolean;
  setStatusFilter: (status: string) => void;
  setTextFilter: (text: string) => void;
  updateJobStatus: (jobId: string, status: JobStatus) => void;
  resetToDefaults: () => void;
  downloadJobsAsJson: () => void;
  clearNotification: () => void;
}

const JobContext = createContext<JobContextType | undefined>(undefined);

export const JobProvider = ({ children }: { children: ReactNode }) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("To Review");
  const [textFilter, setTextFilter] = useState<string>("");
  const [filteredJobs, setFilteredJobs] = useState<Job[]>([]);
  const [hasNewJobs, setHasNewJobs] = useState<boolean>(false);

  // Initialize jobs from localStorage or default
  useEffect(() => {
    const storedJobs = localStorage.getItem(LOCAL_STORAGE_KEY);

    if (storedJobs) {
      setJobs(JSON.parse(storedJobs));
    } else {
      setJobs(DEFAULT_JOBS);
    }
  }, []);

  // Save jobs to localStorage when changed
  useEffect(() => {
    if (jobs.length > 0) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(jobs));
    }
  }, [jobs]);

  // Filter jobs when filters or jobs change
  useEffect(() => {
    let result = jobs;

    // Apply status filter
    if (statusFilter !== "All") {
      result = result.filter((job) => job.status === statusFilter);
    }

    // Apply text filter
    if (textFilter) {
      const searchText = textFilter.toLowerCase();
      result = result.filter(
        (job) =>
          job.position.toLowerCase().includes(searchText) ||
          job.company.toLowerCase().includes(searchText) ||
          job.location.toLowerCase().includes(searchText)
      );
    }

    // Sort by post date (newest first)
    result = [...result].sort(
      (a, b) => new Date(b.postDate).getTime() - new Date(a.postDate).getTime()
    );

    setFilteredJobs(result);
  }, [jobs, statusFilter, textFilter]);

  // Mock polling for new jobs
  useEffect(() => {
    // Initial check for new jobs
    checkForNewJobs();

    // Set up polling every 2 minutes
    const interval = setInterval(() => {
      checkForNewJobs();
    }, 2 * 10 * 1000);

    return () => clearInterval(interval);
  }, []);

  // Simulated function to check for new jobs
  const checkForNewJobs = () => {
    // In a real app, this would make an API call
    // For now we'll simulate by randomly deciding if there's a new job
    const shouldAddNewJob = Math.random() > 0; // 30% chance of new job

    if (shouldAddNewJob) {
      const newJobTemplates = DEFAULT_JOBS.slice(0, 3);
      const existingUrls = jobs.map((job) => job.jobUrl);

      // Create a "new" job by modifying a template
      const newJob: Job = {
        ...newJobTemplates[Math.floor(Math.random() * newJobTemplates.length)],
        id: uuidv4(),
        position: `New ${Math.floor(Math.random() * 1000)} - ${
          newJobTemplates[0].position
        }`,
        jobUrl: `https://example.com/job${Date.now()}`, // Ensure unique URL
        postDate: new Date().toISOString().split("T")[0],
        searchDate: new Date().toLocaleString(),
        parsedDateAgo: new Date().toLocaleString(),
        dateAgoString: "just now",
      };

      // Only add if this URL doesn't exist
      if (!existingUrls.includes(newJob.jobUrl)) {
        setJobs((prevJobs) => [newJob, ...prevJobs]);
        setHasNewJobs(true);

        // Play a notification sound
        playNotificationSound();

        // Show toast notification
        toast({
          title: "New Job Listing",
          description: `${newJob.position} at ${newJob.company}`,
          duration: 5000,
        });
      }
    }
  };

  const playNotificationSound = () => {
    try {
      const audio = new Audio("/notification.mp3");
      audio.volume = 0.3;
      audio.play().catch((e) => console.log("Audio play failed:", e));
    } catch (error) {
      console.log("Failed to play notification sound");
    }
  };

  const updateJobStatus = (jobId: string, status: JobStatus) => {
    setJobs((prevJobs) =>
      prevJobs.map((job) => (job.id === jobId ? { ...job, status } : job))
    );
    clearNotification();
  };

  const resetToDefaults = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    setJobs(DEFAULT_JOBS);
    setStatusFilter("To Review");
    setTextFilter("");
    toast({
      title: "Reset Complete",
      description: "All job data has been reset to defaults",
    });
  };

  const downloadJobsAsJson = () => {
    const jsonString = JSON.stringify(jobs, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "nova_jobs.json";
    document.body.appendChild(a);
    a.click();

    // Clean up
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Download Complete",
      description: "Your jobs data has been downloaded as JSON",
    });
  };

  const clearNotification = () => {
    setHasNewJobs(false);
  };

  const value = {
    jobs,
    filteredJobs,
    statusFilter,
    textFilter,
    hasNewJobs,
    setStatusFilter,
    setTextFilter,
    updateJobStatus,
    resetToDefaults,
    downloadJobsAsJson,
    clearNotification,
  };

  return <JobContext.Provider value={value}>{children}</JobContext.Provider>;
};

export const useJobs = () => {
  const context = useContext(JobContext);
  if (context === undefined) {
    throw new Error("useJobs must be used within a JobProvider");
  }
  return context;
};
