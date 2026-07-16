export function ManagerAttendanceOnBehalfTab() {
  return (
    <div className="flex flex-col items-center justify-center p-8 py-20 text-center">
      <div className="w-24 h-24 rounded-[2rem] flex items-center justify-center mb-6 bg-primary/10 text-primary">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
          <circle cx="9" cy="7" r="4"></circle>
          <polyline points="16 11 18 13 22 9"></polyline>
        </svg>
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-foreground mb-3">
        On Behalf of Employee
      </h2>
      <p className="max-w-lg text-muted-foreground text-sm leading-relaxed">
        This feature allows Managers to submit Regularization Requests on behalf of their team members.
        <br /><br />
        Employee Selection and Attendance Calendar will be available here.
      </p>
    </div>
  );
}
