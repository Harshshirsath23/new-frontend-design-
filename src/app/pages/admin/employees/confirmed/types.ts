export type ConfirmationTabStatus = "Pending" | "Completed";

export type TimelineStepStatus = "completed" | "current" | "pending";

export interface ConfirmationTimelineStep {
  label: string;
  date: string;
  status: TimelineStepStatus;
  actor?: string;
}

export interface ConfirmedEmployee {
  id: string;
  employeeId: string;
  name: string;
  initials: string;
  avatarColor: string;
  joiningDate: string;
  recommendedOn: string;
  confirmationOn: string;
  currentlyWith: string;
  submittedOn: string;
  designation: string;
  department: string;
  location: string;
  reportingManager: string;
  totalExperience: string;
  confirmationInitiatedOn: string;
  confirmationDueDate: string;
  tabStatus: ConfirmationTabStatus;
  feedback: string;
  remarks: string;
  timeline: ConfirmationTimelineStep[];
}
