import type { ConfirmedEmployee } from "./types";

export const CONFIRMED_EMPLOYEES_MOCK: ConfirmedEmployee[] = [
  {
    id: "ce-1",
    employeeId: "EMP001",
    name: "Priya Sharma",
    initials: "PS",
    avatarColor: "#5B3A8C",
    joiningDate: "15 Jan 2025",
    recommendedOn: "10 Jul 2025",
    confirmationOn: "16 Jul 2025",
    currentlyWith: "HR Admin",
    submittedOn: "12 Jul 2025",
    designation: "Software Engineer",
    department: "Information Technology",
    location: "Pune",
    reportingManager: "Rajesh Kumar",
    totalExperience: "3 Years 6 Months",
    confirmationInitiatedOn: "01 Jul 2025",
    confirmationDueDate: "15 Jul 2025",
    tabStatus: "Completed",
    feedback:
      "Priya has consistently delivered quality work during probation. Strong ownership on sprint deliverables and good collaboration with the QA team. Recommended for confirmation without extension.",
    remarks:
      "Confirmation approved by HR after manager recommendation. Confirmation letter to be issued in the next payroll cycle.",
    timeline: [
      { label: "Join Date", date: "15 Jan 2025", status: "completed" },
      { label: "Confirmation Initiated", date: "01 Jul 2025", status: "completed", actor: "HR Admin" },
      { label: "Confirmation Due Date", date: "15 Jul 2025", status: "completed" },
      { label: "Confirmed", date: "16 Jul 2025", status: "completed", actor: "admin" },
    ],
  },
  {
    id: "ce-2",
    employeeId: "EMP014",
    name: "Amit Patel",
    initials: "AP",
    avatarColor: "#1F6B5A",
    joiningDate: "03 Feb 2025",
    recommendedOn: "28 Jun 2025",
    confirmationOn: "08 Jul 2025",
    currentlyWith: "Talent Ops",
    submittedOn: "02 Jul 2025",
    designation: "HR Executive",
    department: "Human Resources",
    location: "Bangalore",
    reportingManager: "Sneha Reddy",
    totalExperience: "2 Years 1 Month",
    confirmationInitiatedOn: "20 Jun 2025",
    confirmationDueDate: "03 Jul 2025",
    tabStatus: "Completed",
    feedback:
      "Amit handled onboarding and employee queries with professionalism. Reliable attendance and positive stakeholder feedback throughout the probation period.",
    remarks:
      "Confirmed as per probation policy. No pending documentation. Update employment status to Confirmed in the employee master.",
    timeline: [
      { label: "Join Date", date: "03 Feb 2025", status: "completed" },
      { label: "Confirmation Initiated", date: "20 Jun 2025", status: "completed", actor: "Talent Ops" },
      { label: "Confirmation Due Date", date: "03 Jul 2025", status: "completed" },
      { label: "Confirmed", date: "08 Jul 2025", status: "completed", actor: "admin" },
    ],
  },
];

export function getConfirmedEmployeeById(id: string): ConfirmedEmployee | undefined {
  return CONFIRMED_EMPLOYEES_MOCK.find((item) => item.id === id);
}
