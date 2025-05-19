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
import {
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
} from "firebase/firestore/lite";
import { db } from "@/integrations/firebase/client";

interface JobContextType {
  jobs: Job[];
  filteredJobs: Job[];
  statusFilter: string;
  textFilter: string;
  hasNewJobs: boolean;
  lastUpdated: string;
  loading: boolean;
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
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  // Initialize jobs from localStorage or default
  useEffect(() => {
    const storedJobs = localStorage.getItem(LOCAL_STORAGE_KEY);
    const storedJobsCount = storedJobs ? JSON.parse(storedJobs).length : 0;
    if (storedJobs) {
      setJobs(JSON.parse(storedJobs));
    } else {
      setJobs(DEFAULT_JOBS);
    }
    fetchJobsFromFirestore(storedJobsCount);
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

  useEffect(() => {
    // Set up polling every 2 minutes
    const interval = setInterval(() => {
      fetchJobsFromFirestore();
    }, 2 * 60 * 1000);

    return () => clearInterval(interval);
  }, [jobs]);

  const fetchJobsFromFirestore = async (initialCount = 0) => {
    setLoading(true);
    const jobsInitialCount = initialCount === 0 ? jobs.length : initialCount;
    try {
      const querySnapshot = await getDocs(collection(db, "jobs"));
      const jobsData = querySnapshot.docs.map((doc) => {
        const data = doc.data();
        const postDate = new Date(data.parsedDateAgo);
        const currentDate = new Date();
        const timeDiffInMinutes = Math.floor(
          (currentDate.getTime() - postDate.getTime()) / 60000
        );

        return {
          id: doc.id,
          searchDate: data.searchDate,
          postDate: data.postDate,
          position: data.position,
          company: data.company,
          location: data.location,
          jobUrl: data.jobUrl,
          easyApply: data.easyApply,
          parsedDateAgo: data.parsedDateAgo,
          dateAgoString:
            timeDiffInMinutes >= 60
              ? `${Math.floor(timeDiffInMinutes / 60)} hours ago`
              : `${timeDiffInMinutes} minutes ago`,
          status: data.status,
          companyLogo: data.companyLogo,
          timeDiffInMinutes: timeDiffInMinutes.toString(),
        } as Job;
      });
      const jobsNewCount = jobsData.length;
      if (jobsNewCount > jobsInitialCount) {
        //sort complete jobs by timeDiffInMinutes
        jobsData.sort(
          (a, b) =>
            new Date(a.timeDiffInMinutes).getTime() -
            new Date(b.timeDiffInMinutes).getTime()
        );
        setJobs(jobsData);
        setHasNewJobs(true);
        playNotificationSound();
        toast({
          title: `New Job/s Listing`,
          description: `${jobsNewCount - jobsInitialCount} Added`,
          duration: 5000,
        });
      }
      setLastUpdated(
        new Date().toLocaleString("es-AR", {
          timeZone: "America/Argentina/Buenos_Aires",
        })
      );
      setLoading(false);
    } catch (error) {
      console.error("Error fetching jobs from Firestore:", error);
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

  const updateJobStatus = async (jobId: string, status: JobStatus) => {
    setJobs((prevJobs) =>
      prevJobs.map((job) => (job.id === jobId ? { ...job, status } : job))
    );
    // Update the job status in Firestore
    await updateFirebaseJob(jobId, status);

    clearNotification();
    toast({
      title: "Job Status Updated",
      description: `Job status has been updated to ${status}`,
      duration: 5000,
    });
  };

  const updateFirebaseJob = async (id: string, status: string) => {
    const jobRef = doc(db, "jobs", id);
    const jobDoc = await getDoc(jobRef);
    if (jobDoc.exists()) {
      console.log("Updating existing job...");
      const jobData = jobDoc.data();
      jobData.status = status;
      jobData.changeStatusDate = new Date().toLocaleString();
      await writeBatch(db).update(jobRef, jobData).commit();
      console.log("Job updated successfully on Firestore");
    } else {
      console.log("Job not found in Firestore");
    }
  };

  const resetToDefaults = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    setStatusFilter("To Review");
    setTextFilter("");
    toast({
      title: "Refresh Complete",
      description: "All job data has been refreshed from database",
      duration: 5000,
    });
    fetchJobsFromFirestore();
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
    lastUpdated,
    loading,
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
