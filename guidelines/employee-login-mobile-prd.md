# Mobile PRD: HRMS Employee Login View

This Product Requirements Document (PRD) provides the exact requirements, color themes, visuals, data components, and interaction sequence to generate the mobile version of the Employee Login screen. It ensures the mobile interface correctly maps the web experience into a responsive, premium design aesthetic.

## 1. Color Theme & Typography

Use the following exact design values from the web version to ensure brand consistency:

### Colors (Tailwind Reference values)
*   **Background (Light):** Slate-50 (`#F8FAFC`) with white cards (`#FFFFFF`)
*   **Background (Dark):** Slate-950 (`#020617`) with dark surface cards (`#111827`)
*   **Brand Primary (Indigo):** `#6366F1` to `#4F46E5` (used for active states and primary focus outlines)
*   **Accent Glow & Gradients:**
    *   Green glow: `#31C48D` / Success (`#10B981`)
    *   Blue/Indigo glow: `#3B82F6` / `#3B5BDB`
    *   Card highlights (Light mode): Linear gradient from `#EBF3FF` to `#F8FBFF`
*   **Text Colors:**
    *   Light mode: Slate-950 (`#020617`) for headings, Slate-600 (`#475569`) for subtext.
    *   Dark mode: White (`#FFFFFF`) for headings, Surface-300 (`#D1D5DB`) or Surface-400 (`#9CA3AF`) for subtext.
*   **Border Colors:** Slate-200 (`#E2E8F0`) for light mode, White with 10% opacity (`rgba(255,255,255,0.1)`) for dark mode.
*   **Primary Button:** Slate-950 (`#020617`) for light mode, slightly lighter for dark mode hover.

### Typography
*   **Font Family:** "Plus Jakarta Sans" or "Inter" as primary sans-serif.

---

## 2. Visual Style & Aesthetics
*   **Glassmorphism & Blurs:** The design should feature blurred glowing background orbs (`blur-3xl` with 10-15% opacity green/blue colors) positioned underneath the content. Cards use `backdrop-blur-xl`.
*   **Border Radius:** Highly rounded corners. Main floating containers use `40px` (`rounded-[40px]`), inner widgets use `28px` to `32px`. Inputs and buttons use full rounding (`rounded-3xl` or `rounded-full`).
*   **Shadows:** Deep, soft bottom drop shadows. Primary container uses `0 45px 90px -45px rgba(15,23,42,0.25)`.

---

## 3. Screen Structure & Sequence (Mobile View)

Because the web view uses a side-by-side split screen (features on the left, login on the right), the mobile view must vertically stack these elements seamlessly. 

### Sequence From Top to Bottom:

#### A. Header / Branding
*   **Brand Badge/Tag:** A pill-shaped badge with a glassmorphism style containing:
    *   **Icon:** A round icon with `#3B5BDB` background with the text **"HR"** in white.
    *   **Title:** "HRMS Portal"
    *   **Subtitle:** "Modern team login experience"

#### B. Hero Text
*   **Main Title:** "Login to your workplace in one streamlined portal." (Large font, tight leading).
*   **Description:** "Fast access to attendance, documents, payroll and approvals with a beautifully crafted HRMS login experience."

#### C. Floating Product Highlights (Optional or Collapsible/Carousel for Mobile)
*(In mobile, to save space, these can slide horizontally or be styled as a small decorative card stack right above the login box)*
*   **Card 1 (Payroll):** Weekly summary placeholder with a gray avatar and skeleton lines.
*   **Card 2 (Tasks):** Pending actions ("Review timesheets", "Approve leave requests") with tiny colored dot indicators.

#### D. The Main Login Box
*This is the core interactive component. It should sit inside an overlapping white/dark glassmorphic card.*

*   **Pre-header:** "SIGN IN" (Uppercase, wide letter spacing, Slate-500)
*   **Header:** "Welcome back" (Bold, 2XL/3XL size)
*   **Description:** "Enter your credentials to access HR and ESS tools securely."
*   **Role Switcher (Toggle):** 
    *   A pills-style toggle control. 
    *   Options: **Admin** | **Employee** 
    *   *(Active state gets dark background & white text; inactive state gets transparent background & gray text).*
*   **Form Content:**
    *   **Email Field:** Label "Email address", Placeholder "name@company.com"
    *   **Password Field:** Label "Password", Placeholder "Enter your password". Must include an eye icon (Eye/EyeOff) inside the input on the right side.
    *   **Row below inputs:** 
        *   Checkbox: "Remember me"
        *   Link: "Forgot password?" (Accent color, right-aligned)
*   **Primary Action:**
    *   Button: "Sign in" + Right Arrow icon. (Background: Slate-950, Text: White).
*   **Divider:** 
    *   "Or continue with" (Grey text flanked by horizontal gray lines).
*   **Social Sign-In:**
    *   Button 1: Google Icon + "Google"
    *   Button 2: Microsoft Icon + "Microsoft"
*   **Footer Text:**
    *   "New here? Contact your administrator to get started."

---

## 4. Interaction AI Prompt Instructions 

If you are pasting this document into an AI UI generator (like v0, Midjourney, or similar wireframing/design tool), use the following prompt context:

> "Design a mobile login screen for an HRMS. Use a modern, premium aesthetic with 'Inter' or 'Plus Jakarta Sans'. Incorporate glassmorphism over a light background featuring subtle blurred green (#10B981) and blue (#3B82F6) ambient glowing orbs. The corners of cards and inputs should be highly rounded (pill shapes). Start with an HR brand pill tag at the top, a bold modern headline, and optionally 1-2 small decorative widgets showing 'Payroll' or 'Tasks'. Below that, place the main login card containing a role toggle (Admin vs Employee), Email input, Password input with an eye icon, 'Remember me' checkbox, 'Forgot password' link, a bold dark 'Sign in' button with a right arrow, and 'Continue with Google/Microsoft' secondary buttons. Use soft, deep drop shadows. Do not use generic red/green colors; strictly adhere to the Slate, Indigo, and muted accent theme provided."
