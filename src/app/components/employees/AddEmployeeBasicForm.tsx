/**
 * Employee Basic Information Form - Modern Enterprise HRMS
 * Complete form rebuild with React Hook Form + Zod + Tailwind + Shadcn UI
 * ENHANCED: With Facilities, Statutory Info, Payment Mode, and Async Dropdowns
 */

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import {
  ChevronRight, ArrowLeft, Save, Briefcase, Clock,
  Calendar, User, Shield, Upload, X, AlertCircle,
  Building2, Loader2,
  HelpCircle, LayoutDashboard, FileCheck, Mail, Phone,
  Monitor, CreditCard, Home
} from 'lucide-react';
import { toast } from 'sonner';
import { EmployeeFormProvider } from './employee-details/EmployeeFormContext';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import { Checkbox } from '@/app/components/ui/checkbox';
import { Textarea } from '@/app/components/ui/textarea';
import { Badge } from '@/app/components/ui/badge';
import { MasterSelect } from '@/app/components/ui/MasterSelect';
import { FormSection } from '@/app/components/ui/FormSection';
import { SearchableSelect } from '@/app/components/ui/SearchableSelect';
import { fetchManagers, type Manager } from '@/api/managersClient';
import { createEmployee, type AddEmployeePayload } from '@/api/addEmployeeApi';
import {
  extractHrmsFieldErrors,
  getHrmsApiErrorData,
  resolveHrmsApiErrorMessage,
} from '@/api/apiErrorUtils';
import { probationInputToDays } from '@/app/api/employeeEmploymentDetails';
// ═══════════════════════════════════════════════════════════
// VALIDATION SCHEMA
// ═══════════════════════════════════════════════════════════

const validateAadhaar = (value: string) => /^\d{12}$/.test(value.replace(/\s/g, ''));
const validatePAN = (value: string) => /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(value);
const validatePhone = (value: string) => {
  const cleanValue = value.replace(/\D/g, '');
  return cleanValue.length >= 10 && cleanValue.length <= 15;
};

const formSchema = z.object({
  // BASIC INFORMATION
  salutation: z.string().min(1, 'Required'),
  employeeNumberSeries: z.string().min(1, 'Required'),
  employeeId: z.string().min(1, 'Required'),
  firstName: z.string().min(2, 'At least 2 characters'),
  middleName: z.string().optional(),
  lastName: z.string().min(2, 'At least 2 characters'),
  dateOfBirth: z.string().min(1, 'Required'),
  gender: z.string().min(1, 'Required'),
  maritalStatus: z.string().min(1, 'Required'),
  aadhaarNumber: z.string().refine(validateAadhaar, 'Must be 12 digits'),
  panNumber: z.string().refine(validatePAN, 'Invalid PAN format'),
  bloodGroup: z.string().min(1, 'Required'),
  nationality: z.string().min(1, 'Required'),
  personalEmail: z.string().email('Invalid email'),
  personalMobileNumber: z.string().refine(validatePhone, 'Invalid phone number'),
  emergencyContactName: z.string().min(2, 'At least 2 characters'),
  emergencyContactNumber: z.string().refine(validatePhone, 'Invalid phone number'),
  currentAddress: z.string().min(5, 'At least 5 characters'),
  permanentAddress: z.string().optional(),
  sameAsCurrent: z.boolean(),
  fathersName: z.string().optional(),
  mothersName: z.string().optional(),
  spouseName: z.string().optional(),
  religion: z.string().optional(),
  languagesKnown: z.array(z.string()).optional(),

  // JOB DETAILS
  reportingManagerId: z.string().min(1, 'Required'),
  referredById: z.string().optional(),
  employeeStatus: z.string().min(1, 'Required'),
  dateOfJoining: z.string().optional(),
  workLocationId: z.string().min(1, 'Required'),
  employeeCategory: z.string().min(1, 'Required'),
  employeeType: z.string().optional(),
  probationPeriod: z.coerce.number().optional(),
  probationPeriodUnit: z.enum(['days', 'months']),
  confirmationDate: z.string().optional(),
  officialEmail: z.string().email('Invalid email'),
  officialMobileNumber: z.string().refine(validatePhone, 'Invalid phone number'),
  departmentId: z.string().optional(),
  designationId: z.string().optional(),
  branchId: z.string().optional(),

  // New Job Details Dropdowns
  supportToClientListId: z.string().optional(),
  gradeId: z.string().optional(),
  costCenterId: z.string().optional(),
  divisionId: z.string().optional(),
  onSiteDirectorId: z.string().optional(),
  batchId: z.string().optional(),

  // Facilities
  facilities: z.object({
    food: z.string().optional(),
    wfhEligibility: z.string().optional(),
    cab: z.string().optional(),
    pickupDrop: z.string().optional(),
    route: z.string().optional(),
  }).optional(),

  // Statutory Info
  isPfCovered: z.boolean().optional(),
  pfNumber: z.string().optional(),
  uanNumber: z.string().optional(),
  isEsiCovered: z.boolean().optional(),
  esiNumber: z.string().optional(),
  isLwfCovered: z.boolean().optional(),
  linNumber: z.string().optional(),
  isEarlierMemberOfPensionOnHigherWages: z.boolean().optional(),

  // Payment Mode
  paymentType: z.string().optional(),

  // ATTENDANCE SETTINGS
  attendanceSchemeId: z.string().min(1, 'Required'),
  shiftAssignmentId: z.string().optional(),
  attendanceTrackingType: z.enum(['biometrics', 'mobile_gps', 'web_login', 'hybrid']),
  deviceId: z.string().optional(),

  // MISC
  allowEmployeeToFillInfo: z.boolean(),
  passportNumber: z.string().optional(),
  passportExpiryDate: z.string().optional(),
  employeeTags: z.array(z.string()).optional(),
  hrNotes: z.string().max(1000, 'Max 1000 characters').optional(),
  internalNotes: z.string().max(1000, 'Max 1000 characters').optional(),

  // EDUCATION
  educationDetails: z.array(z.object({
    educationLevel: z.string(),
    qualification: z.string(),
    specialization: z.string(),
    institutionName: z.string(),
    boardUniversity: z.string(),
    startDate: z.string(),
    endDate: z.string(),
    grade: z.string(),
    modeOfStudy: z.string(),
    country: z.string(),
    certificateUrl: z.string().optional(),
  })).optional(),

  // BACKGROUND CHECK
  backgroundCheck: z.object({
    verificationStatus: z.string().optional(),
    completedOn: z.string().optional(),
    agencyName: z.string().optional(),
    remarks: z.string().optional(),
    reportUrl: z.string().optional(),
    verifiedBy: z.string().optional(),
    referenceNumber: z.string().optional(),
  }).optional(),
}).refine(
  (data) => {
    if (!data.dateOfBirth || !data.dateOfJoining) return true;
    return new Date(data.dateOfJoining) >= new Date(data.dateOfBirth);
  },
  { message: 'DOJ cannot be before DOB', path: ['dateOfJoining'] }
).refine(
  (data) => !data.sameAsCurrent || (data.permanentAddress === data.currentAddress || !data.permanentAddress),
  { message: 'Required if different from current', path: ['permanentAddress'] }
);

type FormData = z.infer<typeof formSchema>;

// ═══════════════════════════════════════════════════════════
// OPTIONS DATA
// ═══════════════════════════════════════════════════════════

const TRACKING_OPTIONS = [
  { value: 'biometrics', label: 'Biometrics' },
  { value: 'mobile_gps', label: 'Mobile GPS' },
  { value: 'web_login', label: 'Web Login' },
  { value: 'hybrid', label: 'Hybrid' },
];

// ═══════════════════════════════════════════════════════════
// FORM UI COMPONENTS
// ═══════════════════════════════════════════════════════════

function SectionHeader({ title, icon: Icon, description }: { title: string; icon?: any; description?: string }) {
  return (
    <div className="flex flex-col gap-1 mb-6">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <Icon size={18} strokeWidth={2.5} />
          </div>
        )}
        <h2 className="text-lg font-bold text-foreground tracking-tight">{title}</h2>
      </div>
      {description && <p className="text-sm text-muted-foreground ml-11">{description}</p>}
      <div className="h-px w-full bg-gradient-to-r from-border via-border/50 to-transparent mt-2" />
    </div>
  );
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

function FormField({ label, required, error, hint, children, className }: FormFieldProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Label className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5 ml-0.5">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </Label>
      <div className="relative group">
        {children}
        {error && (
          <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-red-500 font-bold animate-in slide-in-from-top-1 duration-200">
            <AlertCircle size={12} strokeWidth={3} />
            {error}
          </div>
        )}
        {!error && hint && <p className="text-[10px] text-muted-foreground/80 font-medium mt-1 ml-0.5">{hint}</p>}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// PHOTO UPLOAD COMPONENT
// ═══════════════════════════════════════════════════════════

interface PhotoUploadProps { }

function PhotoUpload() {
  return null;
}

// ═══════════════════════════════════════════════════════════
// JOB DETAILS ASYNC DROPDOWNS COMPONENT
// ═══════════════════════════════════════════════════════════

interface JobDetailsAsyncDropdownsProps {
  watch: any;
  setValue: any;
  errors: any;
  managers: Manager[];
}

function JobDetailsAsyncDropdowns({
  watch,
  setValue,
  errors,
  managers,
}: JobDetailsAsyncDropdownsProps) {
  return (
    <>
      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 p-6 bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-900/10 dark:to-indigo-900/10 rounded-2xl border border-blue-100/50 dark:border-blue-800/50">
        <FormField label="Support to Client List" error={errors.supportToClientListId?.message}>
          <MasterSelect
            masterName="SupportToClientList"
            value={watch('supportToClientListId') || ''}
            onChange={(v) => setValue('supportToClientListId', v)}
          />
        </FormField>

        <FormField label="Grade" error={errors.gradeId?.message}>
          <MasterSelect
            masterName="Grade"
            value={watch('gradeId') || ''}
            onChange={(v) => setValue('gradeId', v)}
          />
        </FormField>

        <FormField label="Cost Center" error={errors.costCenterId?.message}>
          <MasterSelect
            masterName="CostCenter"
            value={watch('costCenterId') || ''}
            onChange={(v) => setValue('costCenterId', v)}
          />
        </FormField>

        <FormField label="Division" error={errors.divisionId?.message}>
          <MasterSelect
            masterName="Division"
            value={watch('divisionId') || ''}
            onChange={(v) => setValue('divisionId', v)}
          />
        </FormField>
      </div>

      <FormField label="On-site Director" error={errors.onSiteDirectorId?.message}>
        <SearchableSelect
          value={watch('onSiteDirectorId') || ''}
          onChange={(v) => setValue('onSiteDirectorId', v)}
          options={managers.map(m => ({
            value: m.id,
            label: m.display || `${m.name} - ${m.department || 'N/A'} - ${m.employeeCode}`
          }))}
        />
      </FormField>

      <FormField label="Batch" error={errors.batchId?.message}>
        <MasterSelect
          masterName="Batch"
          value={watch('batchId') || ''}
          onChange={(v) => setValue('batchId', v)}
        />
      </FormField>
    </>
  );
}

// ═══════════════════════════════════════════════════════════
// STATUTORY INFO CHECKBOX SECTION COMPONENT
// ═══════════════════════════════════════════════════════════

interface StatutoryCheckboxSectionProps {
  title: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  description?: string;
  children?: React.ReactNode;
}

function StatutoryCheckboxSection({
  title,
  checked,
  onCheckedChange,
  description,
  children,
}: StatutoryCheckboxSectionProps) {
  return (
    <div className="group">
      <button
        type="button"
        onClick={() => onCheckedChange(!checked)}
        className="w-full p-5 bg-white dark:bg-gray-900 rounded-2xl border border-border/50 hover:border-primary/30 hover:bg-primary/2 transition-all duration-200 text-left flex items-start gap-3 group-focus-within:ring-4 group-focus-within:ring-primary/10"
      >
        <Checkbox
          checked={checked}
          className="mt-0.5 w-5 h-5 rounded border-2 border-border text-primary data-[state=checked]:bg-primary"
          onCheckedChange={onCheckedChange}
        />
        <div className="flex-1">
          <p className="text-sm font-bold text-foreground">{title}</p>
          {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
        </div>
        <ChevronRight
          size={18}
          className={`text-muted-foreground transition-transform duration-300 ${checked ? 'rotate-90' : ''
            }`}
        />
      </button>

      {checked && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3 }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT STATE & HOOKS
// ═══════════════════════════════════════════════════════════

export default function AddEmployeeBasicForm() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);
  const [finalConfirmChecked, setFinalConfirmChecked] = useState(false);
  const [finalSubmitted, setFinalSubmitted] = useState(false);
  const [managers, setManagers] = useState<Manager[]>([]);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema as any),
    defaultValues: {
      salutation: '',
      employeeNumberSeries: '',
      employeeId: '',
      firstName: '',
      middleName: '',
      lastName: '',
      dateOfBirth: '',
      gender: '',
      maritalStatus: '',
      aadhaarNumber: '',
      panNumber: '',
      bloodGroup: '',
      nationality: '',
      personalEmail: '',
      personalMobileNumber: '',
      emergencyContactName: '',
      emergencyContactNumber: '',
      currentAddress: '',
      sameAsCurrent: true,
      employeeStatus: '',
      employeeCategory: '',
      employeeType: '',
      attendanceSchemeId: '',
      attendanceTrackingType: 'biometrics',
      allowEmployeeToFillInfo: false,
      probationPeriod: 0,
      probationPeriodUnit: 'months',
      educationDetails: [],
      backgroundCheck: {
        verificationStatus: '',
      },
      supportToClientListId: '',
      gradeId: '',
      costCenterId: '',
      divisionId: '',
      onSiteDirectorId: '',
      batchId: '',
      facilities: {
        food: '',
        wfhEligibility: '',
        cab: '',
        pickupDrop: '',
        route: '',
      },
      isPfCovered: false,
      pfNumber: '',
      uanNumber: '',
      isEsiCovered: false,
      esiNumber: '',
      isLwfCovered: false,
      linNumber: '',
      isEarlierMemberOfPensionOnHigherWages: false,
      paymentType: '',
    }
  });

  const { watch, setValue, formState: { errors } } = form;
  const sameAsCurrent = watch('sameAsCurrent');

  // Convert names to Title Case on blur (e.g. "ram yadav" or "RAM YADAV" -> "Ram Yadav")
  const capitalizeToken = (token: string) =>
    token
      .split(/(-|')/)
      .map((part) => (/[-']/.test(part) ? part : part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
      .join('');

  const toTitleCase = (s: string) => {
    if (!s || typeof s !== 'string') return s || '';
    return s
      .trim()
      .replace(/\s+/g, ' ')
      .split(' ')
      .map((w) => capitalizeToken(w))
      .join(' ');
  };

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);

    try {
      const payload: AddEmployeePayload = {
        // Basic
        employee_code: normalizeEmployeeCode(data.employeeId),
        employee_number_series: data.employeeNumberSeries || null,
        salutation: data.salutation || null,
        first_name: data.firstName,
        middle_name: data.middleName || null,
        last_name: data.lastName,
        date_of_birth: data.dateOfBirth,
        joining_date: data.dateOfJoining || null,
        gender: data.gender || null,
        marital_status: data.maritalStatus || null,
        blood_group: data.bloodGroup || null,
        official_email: data.officialEmail,
        personal_email: data.personalEmail || null,
        mobile_number: data.officialMobileNumber || data.personalMobileNumber,
        emergency_contact_name: data.emergencyContactName,
        emergency_contact_number: data.emergencyContactNumber,

        // Job Details
        reporting_manager: data.reportingManagerId || null,
        referred_by: data.referredById || null,
        employee_status: data.employeeStatus || 'ACTIVE',
        work_location: data.workLocationId || null,
        employee_category: data.employeeCategory || null,
        employment_type: data.employeeType || null,
        department: data.departmentId || null,
        designation: data.designationId || null,
        business_unit: data.branchId || null,

        support_to_client: data.supportToClientListId || null,
        grade: data.gradeId || null,
        cost_center: data.costCenterId || null,
        division: data.divisionId || null,
        on_site_director: data.onSiteDirectorId || null,
        batch: data.batchId || null,

        // Attendance
        attendance_tracking_mode: data.attendanceTrackingType || null,
        shift_schedule: data.shiftAssignmentId || null,

        // Statutory
        aadhaar_number: data.aadhaarNumber || null,
        pan_number: data.panNumber || null,
        pf_enabled: data.isPfCovered || false,
        pf_number: data.pfNumber || null,
        uan_number: data.uanNumber || null,
        esi_enabled: data.isEsiCovered || false,
        esi_number: data.esiNumber || null,
        lwf_enabled: data.isLwfCovered || false,
        lwf_number: data.linNumber || null,
        pension_on_higher_wages: data.isEarlierMemberOfPensionOnHigherWages || false,

        // Facilities
        facility_food: data.facilities?.food || null,
        facility_wfh: data.facilities?.wfhEligibility || null,
        facility_cab: data.facilities?.cab || null,
        facility_pickup_drop: data.facilities?.pickupDrop || null,
        facility_route: data.facilities?.route || null,

        // Payment
        payment_type: data.paymentType || null,

        // Background Check
        verification_status: data.backgroundCheck?.verificationStatus || null,
        agency_name: data.backgroundCheck?.agencyName || null,
        verified_by: data.backgroundCheck?.verifiedBy || null,
        reference_number: data.backgroundCheck?.referenceNumber || null,
        background_remarks: data.backgroundCheck?.remarks || null,

        allow_employee_to_fill_information: data.allowEmployeeToFillInfo || false,
        probation_period_days: probationInputToDays(
          data.probationPeriod,
          data.probationPeriodUnit,
        ),
        passport_number: data.passportNumber || null,
        is_draft: false,
        is_active: true,
        send_welcome_email: true,
      };

      const response = await createEmployee(payload);

      console.log('Employee Created:', response);
      setFinalSubmitted(true);
      if (response.welcome_email_status === 'sent') {
        toast.success('Employee created and welcome email sent!');
      } else if (response.welcome_email_status === 'skipped' || response.welcome_email_status === 'failed') {
        toast.success('Employee created successfully!');
        toast.warning('Welcome email was not delivered — check SMTP settings or share credentials manually.');
      } else {
        toast.success('Employee created successfully!');
      }

      setTimeout(() => navigate('/admin/employees'), 1500);
    } catch (error: unknown) {
      console.error('Create employee failed:', error);
      const apiFieldErrors = extractHrmsFieldErrors(
        getHrmsApiErrorData(error),
      );
      const identityFieldMap: Partial<Record<string, keyof FormData>> = {
        aadhaar_number: 'aadhaarNumber',
        pan_number: 'panNumber',
        passport_number: 'passportNumber',
      };
      for (const [apiField, message] of Object.entries(apiFieldErrors)) {
        const formField = identityFieldMap[apiField];
        if (formField) {
          form.setError(formField, { type: 'server', message });
        }
      }
      toast.error('Failed to create employee', {
        description: resolveHrmsApiErrorMessage(
          error,
          'Failed to submit form. Please check all fields.',
        ),
        duration: 10000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDraftSave = () => {
    setIsDrafting(true);
    setTimeout(() => {
      setIsDrafting(false);
      toast.success('Draft saved successfully!');
    }, 1000);
  };

  const handleCancel = () => navigate('/admin/letters-policies/generate-letter');

  const [activeSection, setActiveSection] = useState('basic-info');

  // Updated Navigation Items with new sections
  const navItems = [
    { id: 'basic-info', label: 'Basic Information', icon: User },
    { id: 'job-details', label: 'Job Details', icon: Briefcase },
    { id: 'attendance-settings', label: 'Attendance Settings', icon: Clock },
    { id: 'leave-config', label: 'Leave Configuration', icon: Calendar },
    { id: 'background-check', label: 'Background Check', icon: Shield },
    { id: 'asset-management', label: 'Asset Management', icon: Monitor },
    { id: 'facilities', label: 'Facilities', icon: Home },
    { id: 'statutory-info', label: 'Statutory Info', icon: FileCheck },
    { id: 'payment-mode', label: 'Payment Mode', icon: CreditCard },
    { id: 'account-access', label: 'Account Access', icon: LayoutDashboard },
  ];

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { threshold: 0.5, rootMargin: '-100px 0px -20% 0px' }
    );

    navItems.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [navItems]);

  // Fetch managers for the reporting manager dropdown
  useEffect(() => {
    const loadManagers = async () => {
      try {
        const managersData = await fetchManagers();
        setManagers(managersData);
      } catch (error) {
        console.error("Failed to load managers:", error);
        toast.error("Failed to load managers");
      }
    };

    loadManagers();
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <EmployeeFormProvider value={{ finalSubmitted }}>
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] pb-32">
        {/* Top Header */}
        <div className="sticky top-0 z-50 bg-white/90 dark:bg-gray-950/90 backdrop-blur-2xl border-b border-border/40 shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-all duration-300">
          <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleCancel}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-white dark:bg-gray-900 border border-border/50 hover:border-primary/50 hover:bg-primary/5 transition-all group"
              >
                <ArrowLeft size={18} className="text-muted-foreground group-hover:text-primary transition-colors" />
              </button>
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight">Add New Employee</h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 font-bold px-2 py-0 h-5 text-[10px] uppercase">Master Config Enabled</Badge>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleDraftSave}
                disabled={isDrafting}
                className="h-10 px-5 rounded-xl font-bold text-xs uppercase tracking-wider border-border/50 hover:bg-secondary"
              >
                {isDrafting ? <Loader2 size={14} className="animate-spin mr-2" /> : <Save size={14} className="mr-2" />}
                Save Draft
              </Button>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" className="w-4 h-4" checked={finalConfirmChecked} onChange={(e) => setFinalConfirmChecked(e.target.checked)} disabled={finalSubmitted} />
                  <span>I understand I cannot directly edit after final submission.</span>
                </label>

                <Button
                  type="submit"
                  disabled={isSubmitting || !finalConfirmChecked || finalSubmitted}
                  form="add-employee-form"
                  onClick={() => {
                    if (finalConfirmChecked && !finalSubmitted) setFinalSubmitted(true);
                  }}
                  className="h-10 px-6 rounded-xl font-black text-xs uppercase tracking-widest bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? <Loader2 size={16} className="animate-spin mr-2" /> : <ChevronRight size={16} className="mr-2" />}
                  {finalSubmitted ? 'Submitted' : 'Final Submit'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-[1600px] mx-auto px-6 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

            {/* LEFT SIDEBAR - STICKY */}
            <aside className="lg:col-span-3 sticky top-28 space-y-2 hidden lg:block">
              <div className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl rounded-[2rem] border border-border/40 p-4 shadow-sm">
                <p className="px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-2">Form Sections</p>
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => scrollToSection(item.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-xl transition-all duration-300 group ${isActive
                          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 font-black'
                          : 'hover:bg-primary/5 text-muted-foreground hover:text-primary font-bold'
                          }`}
                      >
                        <Icon size={18} strokeWidth={isActive ? 2.5 : 2} className={isActive ? 'animate-in zoom-in-50 duration-500' : 'group-hover:scale-110 transition-transform'} />
                        <span className="text-xs uppercase tracking-wider">{item.label}</span>
                        {isActive && <motion.div layoutId="active-indicator" className="ml-auto w-1.5 h-1.5 rounded-full bg-white" />}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="p-6 bg-gradient-to-br from-primary/10 to-indigo-500/10 rounded-[2rem] border border-primary/20">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg">
                    <HelpCircle size={20} />
                  </div>
                  <p className="text-xs font-black uppercase tracking-widest text-primary">Need Help?</p>
                </div>
                <p className="text-[11px] text-muted-foreground font-medium leading-relaxed">
                  If you are missing a master value, contact your system administrator to add it to the Masters Management console.
                </p>
              </div>
            </aside>

            {/* MAIN FORM CONTENT */}
            <form id="add-employee-form" onSubmit={form.handleSubmit(onSubmit as any)} className="lg:col-span-9 space-y-12">

              {/* 1. BASIC INFORMATION */}
              <FormSection id="basic-info">
                <SectionHeader
                  title="Basic Information "
                  icon={User}
                  description="Primary identity and personal contact details of the employee"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-4">
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-4 gap-6 items-start">
                    <FormField label="Salutation" required error={errors.salutation?.message}>
                      <MasterSelect
                        masterName="Salutation"
                        value={watch('salutation')}
                        onChange={(v) => setValue('salutation', v)}
                      />
                    </FormField>
                    <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField label="First Name" required error={errors.firstName?.message}>
                        {
                          (() => {
                            const reg = form.register('firstName');
                            return (
                              <Input
                                placeholder="E.g. John"
                                name={reg.name}
                                ref={reg.ref}
                                onChange={reg.onChange}
                                onBlur={(e: any) => {
                                  reg.onBlur && reg.onBlur(e);
                                  const val = e.target.value || '';
                                  const t = toTitleCase(val);
                                  if (t !== val) setValue('firstName', t, { shouldDirty: true, shouldValidate: true });
                                }}
                                className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all"
                              />
                            );
                          })()
                        }
                      </FormField>
                      <FormField label="Middle Name">
                        {
                          (() => {
                            const reg = form.register('middleName');
                            return (
                              <Input
                                placeholder="Optional"
                                name={reg.name}
                                ref={reg.ref}
                                onChange={reg.onChange}
                                onBlur={(e: any) => {
                                  reg.onBlur && reg.onBlur(e);
                                  const val = e.target.value || '';
                                  const t = toTitleCase(val);
                                  if (t !== val) setValue('middleName', t, { shouldDirty: true, shouldValidate: true });
                                }}
                                className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all"
                              />
                            );
                          })()
                        }
                      </FormField>
                      <FormField label="Last Name" required error={errors.lastName?.message}>
                        {
                          (() => {
                            const reg = form.register('lastName');
                            return (
                              <Input
                                placeholder="E.g. Doe"
                                name={reg.name}
                                ref={reg.ref}
                                onChange={reg.onChange}
                                onBlur={(e: any) => {
                                  reg.onBlur && reg.onBlur(e);
                                  const val = e.target.value || '';
                                  const t = toTitleCase(val);
                                  if (t !== val) setValue('lastName', t, { shouldDirty: true, shouldValidate: true });
                                }}
                                className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all"
                              />
                            );
                          })()
                        }
                      </FormField>
                    </div>
                  </div>

                  <FormField label="Date of Birth" required error={errors.dateOfBirth?.message}>
                    <Input type="date" {...form.register('dateOfBirth')} rightIcon={<Calendar size={16} />} className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                  </FormField>
                  <FormField label="Gender" required error={errors.gender?.message}>
                    <MasterSelect masterName="Gender" value={watch('gender')} onChange={(v) => setValue('gender', v)} />
                  </FormField>
                  <FormField label="Marital Status" required error={errors.maritalStatus?.message}>
                    <MasterSelect masterName="MaritalStatus" value={watch('maritalStatus')} onChange={(v) => setValue('maritalStatus', v)} />
                  </FormField>
                  <FormField label="Blood Group" required error={errors.bloodGroup?.message}>
                    <MasterSelect masterName="BloodGroup" value={watch('bloodGroup')} onChange={(v) => setValue('bloodGroup', v)} />
                  </FormField>
                  <FormField label="Nationality" required error={errors.nationality?.message}>
                    <MasterSelect masterName="Nationality" value={watch('nationality')} onChange={(v) => setValue('nationality', v)} />
                  </FormField>
                  <FormField label="Aadhaar Number" required error={errors.aadhaarNumber?.message}>
                    <Input placeholder="0000-0000-0000" {...form.register('aadhaarNumber')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-mono border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                  </FormField>
                  <FormField label="PAN Number" required error={errors.panNumber?.message}>
                    <Input placeholder="XXXXX0000X" {...form.register('panNumber')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-mono border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                  </FormField>
                  <FormField label="Personal Email" required error={errors.personalEmail?.message}>
                    <Input type="email" placeholder="john@example.com" {...form.register('personalEmail')} leftIcon={<Mail size={14} />} className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                  </FormField>
                  <FormField label="Personal Mobile" required error={errors.personalMobileNumber?.message}>
                    <Input placeholder="+91 00000 00000" {...form.register('personalMobileNumber')} leftIcon={<Phone size={14} />} className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                  </FormField>

                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 bg-blue-50/50 dark:bg-blue-900/10 rounded-2xl border border-blue-100 dark:border-blue-800">
                    <FormField label="Emergency Contact Name" required error={errors.emergencyContactName?.message}>
                      <Input placeholder="Full Name" {...form.register('emergencyContactName')} leftIcon={<User size={14} />} className="h-10 bg-white dark:bg-gray-800 rounded-lg text-sm border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                    </FormField>
                    <FormField label="Emergency Number" required error={errors.emergencyContactNumber?.message}>
                      <Input placeholder="+91..." {...form.register('emergencyContactNumber')} leftIcon={<Phone size={14} />} className="h-10 bg-white dark:bg-gray-800 rounded-lg text-sm border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                    </FormField>
                  </div>

                  <FormField label="Current Address" required className="sm:col-span-2" error={errors.currentAddress?.message}>
                    <Textarea {...form.register('currentAddress')} className="bg-white dark:bg-gray-800 rounded-xl min-h-[100px] text-sm p-4 resize-none border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                  </FormField>

                  <div className="sm:col-span-2 flex items-center gap-3 ml-1">
                    <Checkbox
                      id="same-address"
                      checked={sameAsCurrent}
                      onCheckedChange={(v) => setValue('sameAsCurrent', !!v)}
                      className="w-5 h-5 rounded-md border-2 border-primary/20 data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-all"
                    />
                    <label htmlFor="same-address" className="text-sm font-bold text-foreground cursor-pointer select-none">
                      Permanent address is same as current address
                    </label>
                  </div>

                  {!sameAsCurrent && (
                    <FormField label="Permanent Address" className="sm:col-span-2" error={errors.permanentAddress?.message}>
                      <Textarea {...form.register('permanentAddress')} className="bg-white dark:bg-gray-800 rounded-xl min-h-[100px] text-sm p-4 resize-none border-border/40 focus:ring-4 focus:ring-primary/10 transition-all animate-in fade-in zoom-in-95 duration-300" />
                    </FormField>
                  )}

                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
                    <FormField label="Father's Name">
                      <Input {...form.register('fathersName')} leftIcon={<User size={14} />} className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm border-border/40" />
                    </FormField>
                    <FormField label="Mother's Name">
                      <Input {...form.register('mothersName')} leftIcon={<User size={14} />} className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm border-border/40" />
                    </FormField>
                    <FormField label="Spouse Name">
                      <Input {...form.register('spouseName')} leftIcon={<User size={14} />} className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm border-border/40" />
                    </FormField>
                  </div>
                </div>
              </FormSection>

              {/* 2. JOB DETAILS */}
              <FormSection id="job-details">
                <SectionHeader title="Job Details" icon={Briefcase} description="Employment specifics, organizational structure and location" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <FormField label="Department" error={errors.departmentId?.message}>
                    <MasterSelect masterName="Department" value={watch('departmentId') || ''} onChange={(v) => setValue('departmentId', v)} />
                  </FormField>
                  <FormField label="Designation" error={errors.designationId?.message}>
                    <MasterSelect masterName="Designation" value={watch('designationId') || ''} onChange={(v) => setValue('designationId', v)} />
                  </FormField>
                  <FormField label="Branch" error={errors.branchId?.message}>
                    <MasterSelect masterName="Branch" value={watch('branchId') || ''} onChange={(v) => setValue('branchId', v)} />
                  </FormField>
                  <FormField label="Work Location" required error={errors.workLocationId?.message}>
                    <MasterSelect masterName="OfficeLocation" value={watch('workLocationId')} onChange={(v) => setValue('workLocationId', v)} />
                  </FormField>
                  <FormField label="Employee Status" required>
                    <MasterSelect masterName="EmployeeStatus" value={watch('employeeStatus')} onChange={(v) => setValue('employeeStatus', v)} />
                  </FormField>
                  <FormField label="Employee Category" required>
                    <MasterSelect masterName="EmployeeCategory" value={watch('employeeCategory')} onChange={(v) => setValue('employeeCategory', v)} />
                  </FormField>
                  <FormField label="Employee Type">
                    <MasterSelect masterName="EmployeeType" value={watch('employeeType') || ''} onChange={(v) => setValue('employeeType', v)} />
                  </FormField>
                  <FormField label="Reporting Manager" required error={errors.reportingManagerId?.message}>
                    <SearchableSelect
                      value={watch('reportingManagerId')}
                      onChange={(v) => setValue('reportingManagerId', v)}
                      options={managers.map(m => ({
                        value: m.id,
                        label: m.display || `${m.name} - ${m.department || 'N/A'} - ${m.employeeCode}`
                      }))}
                    />
                  </FormField>
                  <FormField label="Referred By">
                    <SearchableSelect
                      value={watch('referredById') || ''}
                      onChange={(v) => setValue('referredById', v)}
                      options={managers.map(m => ({
                        value: m.id,
                        label: m.display || `${m.name} - ${m.department || 'N/A'} - ${m.employeeCode}`
                      }))}
                    />
                  </FormField>
                  <FormField label="Date of Joining" error={errors.dateOfJoining?.message}>
                    <Input
                      type="date"
                      {...form.register('dateOfJoining')}
                      rightIcon={<Calendar size={16} />}
                      className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm font-medium border-border/40 focus:ring-4 focus:ring-primary/10 transition-all"
                    />
                  </FormField>
                  <div className="flex items-end gap-3">
                    <FormField label="Probation Period" className="flex-1">
                      <Input type="number" {...form.register('probationPeriod')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-bold border-border/40 focus:ring-4 focus:ring-primary/10 transition-all" />
                    </FormField>
                    <div className="w-24 pb-0.5">
                      <SearchableSelect
                        value={watch('probationPeriodUnit')}
                        onChange={(v) => setValue('probationPeriodUnit', v as any)}
                        options={[{ value: 'days', label: 'Days' }, { value: 'months', label: 'Months' }]}
                        searchable={false}
                      />
                    </div>
                  </div>
                  <FormField label="Official Email" required error={errors.officialEmail?.message}>
                    <Input
                      type="email"
                      placeholder="official@company.com"
                      {...form.register('officialEmail')}
                      leftIcon={<Building2 size={16} />}
                      className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm font-bold border-border/40 focus:ring-4 focus:ring-primary/10 transition-all"
                    />
                  </FormField>
                  <FormField label="Official Mobile" required error={errors.officialMobileNumber?.message}>
                    <Input
                      placeholder="+91 00000 00000"
                      {...form.register('officialMobileNumber')}
                      leftIcon={<Phone size={16} />}
                      className="h-11 bg-white dark:bg-gray-800 rounded-xl text-sm font-bold border-border/40 focus:ring-4 focus:ring-primary/10 transition-all"
                    />
                  </FormField>

                  {/* NEW: Async Dropdown Section */}
                  <JobDetailsAsyncDropdowns
                    watch={watch}
                    setValue={setValue}
                    errors={errors}
                    managers={managers}
                  />
                </div>
              </FormSection>

              {/* 3. ATTENDANCE SETTINGS */}
              <FormSection id="attendance-settings">
                <SectionHeader title="Attendance Settings" icon={Clock} description="Configure attendance scheme, shift and tracking methods" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <FormField label="Attendance Scheme" required error={errors.attendanceSchemeId?.message}>
                    <MasterSelect masterName="AttendanceScheme" value={watch('attendanceSchemeId')} onChange={(v) => setValue('attendanceSchemeId', v)} />
                  </FormField>
                  <FormField label="Shift Assignment">
                    <MasterSelect masterName="Shift" value={watch('shiftAssignmentId') || ''} onChange={(v) => setValue('shiftAssignmentId', v)} />
                  </FormField>
                  <FormField label="Attendance Tracking">
                    <SearchableSelect
                      value={watch('attendanceTrackingType')}
                      onChange={(v) => setValue('attendanceTrackingType', v as any)}
                      options={TRACKING_OPTIONS}
                    />
                  </FormField>
                  <FormField label="Device / Biometric ID">
                    <Input {...form.register('deviceId')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-mono border-border/40" />
                  </FormField>
                </div>
              </FormSection>

              {/* 4. LEAVE CONFIGURATION */}
              <FormSection id="leave-config">
                <SectionHeader title="Leave Configuration" icon={Calendar} description="Assign leave policies and balances" />
                <div className="p-12 text-center border-2 border-dashed border-border rounded-[2rem] bg-slate-50/50">
                  <LayoutDashboard className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
                  <p className="text-sm font-bold text-muted-foreground">Leave policy assignment will be available after basic registration.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">You can configure this in the Employee Profile under 'Leave' tab.</p>
                </div>
              </FormSection>

              {/* 5. BACKGROUND CHECK */}
              <FormSection id="background-check">
                <SectionHeader title="Background Check" icon={Shield} description="Verification status and agency details" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <FormField label="Verification Status">
                    <MasterSelect masterName="VerificationStatus" value={watch('backgroundCheck.verificationStatus') || ''} onChange={(v) => setValue('backgroundCheck.verificationStatus', v)} />
                  </FormField>
                  <FormField label="Agency Name">
                    <Input placeholder="Agency name" {...form.register('backgroundCheck.agencyName')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40" />
                  </FormField>
                  <FormField label="Reference Number">
                    <Input placeholder="Reference ID" {...form.register('backgroundCheck.referenceNumber')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40" />
                  </FormField>
                  <FormField label="Completed On">
                    <Input type="date" {...form.register('backgroundCheck.completedOn')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40" />
                  </FormField>
                  <FormField label="Verified By" className="sm:col-span-2">
                    <Input placeholder="Verifier name" {...form.register('backgroundCheck.verifiedBy')} className="h-11 bg-white dark:bg-gray-800 rounded-xl px-4 text-sm font-medium border-border/40" />
                  </FormField>
                  <FormField label="Remarks" className="sm:col-span-2">
                    <Textarea placeholder="Additional remarks" {...form.register('backgroundCheck.remarks')} className="bg-white dark:bg-gray-800 rounded-xl min-h-[80px] text-sm p-4 resize-none border-border/40" />
                  </FormField>
                </div>
              </FormSection>

              {/* 6. ASSET MANAGEMENT */}
              <FormSection id="asset-management">
                <SectionHeader title="Asset Management" icon={Monitor} description="Assign company assets and equipment" />
                <div className="p-12 text-center border-2 border-dashed border-border rounded-[2rem] bg-slate-50/50">
                  <Monitor className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
                  <p className="text-sm font-bold text-muted-foreground">Asset allocation will be configured after employee creation.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Visit the Asset Management module to assign devices and equipment.</p>
                </div>
              </FormSection>

              {/* 7. NEW SECTION: FACILITIES */}
              <FormSection id="facilities">
                <SectionHeader title="Facilities" icon={Home} description="On-site amenities and benefits registration" />
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-6 bg-gradient-to-br from-emerald-50/50 to-teal-50/50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-2xl border border-emerald-100/50 dark:border-emerald-800/50">
                    <FormField label="Food Preference">
                      <SearchableSelect
                        value={watch('facilities.food') || ''}
                        onChange={(v) => setValue('facilities.food', v)}
                        options={[
                          { value: 'Yes', label: 'Yes' },
                          { value: 'No', label: 'No' },
                        ]}
                        searchable={false}
                        placeholder="Select option..."
                      />
                    </FormField>
                    <FormField label="WFH Eligibility">
                      <SearchableSelect
                        value={watch('facilities.wfhEligibility') || ''}
                        onChange={(v) => setValue('facilities.wfhEligibility', v)}
                        options={[
                          { value: 'Eligible', label: 'Eligible' },
                          { value: 'Not Eligible', label: 'Not Eligible' },
                          { value: 'Hybrid', label: 'Hybrid' },
                        ]}
                        searchable={false}
                        placeholder="Select option..."
                      />
                    </FormField>
                    <FormField label="Cab Facility">
                      <SearchableSelect
                        value={watch('facilities.cab') || ''}
                        onChange={(v) => setValue('facilities.cab', v)}
                        options={[
                          { value: 'Yes', label: 'Yes' },
                          { value: 'No', label: 'No' },
                        ]}
                        searchable={false}
                        placeholder="Select option..."
                      />
                    </FormField>
                    <FormField label="Pickup & Drop">
                      <SearchableSelect
                        value={watch('facilities.pickupDrop') || ''}
                        onChange={(v) => setValue('facilities.pickupDrop', v)}
                        options={[
                          { value: 'Yes', label: 'Yes' },
                          { value: 'No', label: 'No' },
                        ]}
                        searchable={false}
                        placeholder="Select option..."
                      />
                    </FormField>
                  </div>

                  <FormField label="Route (Searchable)" hint="Find your commute route">
                    <MasterSelect
                      masterName="TransportRoute"
                      value={watch('facilities.route') || ''}
                      onChange={(v) => setValue('facilities.route', v)}
                    />
                  </FormField>
                </div>
              </FormSection>

              {/* 8. NEW SECTION: STATUTORY INFO */}
              <FormSection id="statutory-info">
                <SectionHeader title="Statutory Info" icon={FileCheck} description="Configure employee PF, ESI, and statutory registry settings" />

                <div className="space-y-4">
                  {/* PF Section */}
                  <StatutoryCheckboxSection
                    title="Covered under Provident Fund (PF)"
                    description="Mandatory for eligible employees"
                    checked={watch('isPfCovered') || false}
                    onCheckedChange={(checked) => {
                      setValue('isPfCovered', checked);
                      // Clear fields when unchecked
                      if (!checked) {
                        setValue('pfNumber', '');
                        setValue('uanNumber', '');
                      }
                    }}
                  >
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 pl-8 pb-4">
                      <FormField label="PF Number" required error={errors.pfNumber?.message}>
                        <Input
                          placeholder="E.g. MH/BAN/00000/000"
                          {...form.register('pfNumber')}
                          className="h-10 bg-white dark:bg-gray-800 rounded-lg text-sm border-border/40"
                        />
                      </FormField>
                      <FormField label="UAN Number" required error={errors.uanNumber?.message}>
                        <Input
                          placeholder="12-digit UAN"
                          {...form.register('uanNumber')}
                          className="h-10 bg-white dark:bg-gray-800 rounded-lg text-sm border-border/40"
                          maxLength={12}
                        />
                      </FormField>
                    </div>
                  </StatutoryCheckboxSection>

                  {/* ESI Section */}
                  <StatutoryCheckboxSection
                    title="Covered under Employee State Insurance (ESI)"
                    description="Applicable for eligible employees"
                    checked={watch('isEsiCovered') || false}
                    onCheckedChange={(checked) => {
                      setValue('isEsiCovered', checked);
                      // Clear fields when unchecked
                      if (!checked) {
                        setValue('esiNumber', '');
                      }
                    }}
                  >
                    <div className="mt-3 pl-8 pb-4">
                      <FormField label="ESI Number" required error={errors.esiNumber?.message}>
                        <Input
                          placeholder="E.g. 12345678901234"
                          {...form.register('esiNumber')}
                          className="h-10 bg-white dark:bg-gray-800 rounded-lg text-sm border-border/40 max-w-xs"
                        />
                      </FormField>
                    </div>
                  </StatutoryCheckboxSection>

                  {/* LWF Section */}
                  <StatutoryCheckboxSection
                    title="Covered under Labor Welfare Fund (LWF)"
                    description="Where applicable as per state regulations"
                    checked={watch('isLwfCovered') || false}
                    onCheckedChange={(checked) => {
                      setValue('isLwfCovered', checked);
                      // Clear fields when unchecked
                      if (!checked) {
                        setValue('linNumber', '');
                      }
                    }}
                  >
                    <div className="mt-3 pl-8 pb-4">
                      <FormField label="LWF / LIN Number" required error={errors.linNumber?.message}>
                        <Input
                          placeholder="Labor ID / License Number"
                          {...form.register('linNumber')}
                          className="h-10 bg-white dark:bg-gray-800 rounded-lg text-sm border-border/40 max-w-xs"
                        />
                      </FormField>
                    </div>
                  </StatutoryCheckboxSection>

                  {/* Earlier Pension Member Section */}
                  <div className="p-5 bg-white dark:bg-gray-900 rounded-2xl border border-border/50 hover:border-primary/30 hover:bg-primary/2 transition-all duration-200 flex items-start gap-3">
                    <Checkbox
                      checked={watch('isEarlierMemberOfPensionOnHigherWages') || false}
                      className="mt-0.5 w-5 h-5 rounded border-2 border-border text-primary data-[state=checked]:bg-primary"
                      onCheckedChange={(v) => setValue('isEarlierMemberOfPensionOnHigherWages', !!v)}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-bold text-foreground">Earlier member of pension on higher wages?</p>
                      <p className="text-xs text-muted-foreground mt-0.5">If applicable under pension regulations</p>
                    </div>
                  </div>
                </div>
              </FormSection>

              {/* 9. NEW SECTION: PAYMENT MODE */}
              <FormSection id="payment-mode">
                <SectionHeader title="Payment Mode" icon={CreditCard} description="Configure employee salary payment method" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <FormField label="Payment Type" error={errors.paymentType?.message}>
                    <MasterSelect
                      masterName="PaymentType"
                      value={watch('paymentType') || ''}
                      onChange={(v) => setValue('paymentType', v)}
                    />
                  </FormField>
                </div>
              </FormSection>

              {/* 10. ACCOUNT ACCESS */}
              <FormSection id="account-access">
                <SectionHeader title="Account Access & Behavior" icon={LayoutDashboard} description="Configure system roles, tags and internal notes" />
                <div className="space-y-8">
                  <div className="p-6 bg-emerald-50/50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-100 dark:border-emerald-800/50 flex items-center gap-4">
                    <Checkbox
                      id="allow-fill-final"
                      checked={watch('allowEmployeeToFillInfo')}
                      onCheckedChange={(v) => setValue('allowEmployeeToFillInfo', !!v)}
                      className="w-6 h-6 rounded-lg border-2 border-emerald-400/30 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                    />
                    <div className="flex flex-col">
                      <label htmlFor="allow-fill-final" className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        Allow employee to self-onboard
                      </label>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">This will send an invite email to the employee to complete their profile.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField label="Employee Tags">
                      <div className="flex flex-wrap gap-2 p-3 bg-white dark:bg-gray-800 border border-border/40 rounded-xl min-h-[44px]">
                        {watch('employeeTags')?.map(tag => (
                          <Badge key={tag} className="bg-slate-800 text-white gap-1 px-2 py-0.5 text-[10px] uppercase font-black tracking-widest rounded-lg">
                            {tag}
                            <X size={10} className="cursor-pointer" onClick={() => {
                              const current = watch('employeeTags') || [];
                              setValue('employeeTags', current.filter(t => t !== tag));
                            }} />
                          </Badge>
                        ))}
                        <input
                          className="bg-transparent border-none outline-none text-xs font-bold placeholder:text-muted-foreground/50 flex-1 min-w-[100px]"
                          placeholder="Add tag..."
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const val = e.currentTarget.value.trim();
                              if (val) {
                                const current = watch('employeeTags') || [];
                                if (!current.includes(val)) setValue('employeeTags', [...current, val]);
                                e.currentTarget.value = '';
                              }
                            }
                          }}
                        />
                      </div>
                    </FormField>
                    {/* System role is fixed to EMPLOYEE for all new hires */}
                    {/* <FormField label="System Role">
                      <MasterSelect masterName="SystemRole" value="" onChange={() => { }} placeholder="Assign Role..." />
                    </FormField> */}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <FormField label="HR Notes">
                      <Textarea {...form.register('hrNotes')} className="bg-white dark:bg-gray-800 rounded-xl min-h-[100px] text-sm p-4 resize-none border-border/40" placeholder="Confidential notes..." />
                    </FormField>
                    <FormField label="Admin Notes">
                      <Textarea {...form.register('internalNotes')} className="bg-slate-50 dark:bg-slate-900 rounded-xl min-h-[100px] text-sm p-4 resize-none border-border/40" placeholder="System reference..." />
                    </FormField>
                  </div>
                </div>
              </FormSection>
            </form>
          </div>
        </div>
      </div>
    </EmployeeFormProvider>
  );
}
