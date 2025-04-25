/* eslint-disable react-hooks/exhaustive-deps */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { Job, JobStatus } from "@/types";
import axios from "axios";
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
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  // Simulated function to check for new jobs
  const checkForNewJobs = () => {
    console.log("Checking for recent jobs...");
    //creation an axios call
    axios
      .get("http://localhost:3000/getRecentPositions")
      .then((response) => {
        const newJobs = response.data;
        console.log("response" + newJobs);

        // Check for new jobs by comparing with existing jobs with id field
        const existingJobs = jobs.map((job) => job.id);
        const newJobIdentifiers = newJobs.map((job) => job.id);
        const uniqueNewJobs = newJobs.filter(
          (job) => !existingJobs.includes(job.id)
        );

        console.log(uniqueNewJobs.length);

        if (uniqueNewJobs.length > 0) {
          setJobs((prevJobs) => [...prevJobs, ...uniqueNewJobs]);
          setHasNewJobs(true);
          playNotificationSound();
          toast({
            title: `${uniqueNewJobs.length} New Job/s Listing`,
            description: `${uniqueNewJobs.length} Added`,
            // description: `${newJobs[0].position} at ${newJobs[0].company}`,
            duration: 5000,
          });
        }
      })
      .catch((error) => {
        console.error("Error fetching new jobs:", error);
      });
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

    //make an axios call to update the status in the backend
    axios
      .post("http://localhost:3000/updateJobStatus", { jobId, status })
      .then((response) => {
        console.log("Job status updated successfully:", response.data);
      })
      .catch((error) => {
        console.error("Error updating job status:", error);
      });
    toast({
      title: "Job Status Updated",
      description: `Job status has been updated to ${status}`,
      duration: 5000,
    });
  };

  const resetToDefaults = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    setJobs(DEFAULT_JOBS);
    setStatusFilter("To Review");
    setTextFilter("");
    toast({
      title: "Reset Complete",
      description: "All job data has been reset to defaults",
      duration: 5000,
    });
    console.log("Checking for All jobs...");
    //creation an axios call
    axios
      .get("http://localhost:3000/getAllPositions")
      .then((response) => {
        const newJobs = response.data;
        console.log("response" + newJobs);

        const existingJobs = jobs.map(
          (job) => `${job.position}-${job.company}`
        );
        const newJobIdentifiers = newJobs.map(
          (job) => `${job.position}-${job.company}`
        );
        const uniqueNewJobs = newJobs.filter(
          (job) => !existingJobs.includes(`${job.position}-${job.company}`)
        );

        setJobs((prevJobs) => [...prevJobs, ...uniqueNewJobs]);
        setHasNewJobs(true);
        playNotificationSound();
        toast({
          title: `${uniqueNewJobs.length} New Job/s Listing`,
          description: `${newJobs[0].position} at ${newJobs[0].company}`,
          duration: 5000,
        });
      })
      .catch((error) => {
        console.error("Error fetching new jobs:", error);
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
