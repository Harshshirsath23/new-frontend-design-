// import { useState } from 'react';
// import { Eye, EyeOff, ArrowRight } from 'lucide-react';
// import { useAuthStore } from '@store/authStore';
// import { cn } from '@utils/utils';
// // Since @assets is mapped via vite, loginGraphic represents the same file
// import loginGraphic from '../../assets/login_graphic.png';

// interface DynamicAdminLoginLayoutProps {
//   initialRole?: 'admin';
// }

// const GoogleIcon = () => (
//   <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
//     <path fill="#4285F4" d="M21.35 11.1h-9.18v2.97h5.24c-.23 1.25-.92 2.3-1.96 3.01v2.5h3.17c1.85-1.71 2.92-4.21 2.92-7.2 0-.63-.06-1.24-.17-1.83z" />
//     <path fill="#34A853" d="M12.17 21.5c2.64 0 4.86-.87 6.49-2.36l-3.17-2.5c-.88.6-2.01.95-3.32.95-2.55 0-4.72-1.72-5.49-4.02H3.11v2.52c1.63 3.19 4.92 5.41 9.06 5.41z" />
//     <path fill="#FBBC05" d="M6.68 13.57c-.2-.6-.32-1.23-.32-1.88 0-.65.12-1.28.32-1.88V7.29H3.11a9.96 9.96 0 0 0 0 6.18l3.57-0.9z" />
//     <path fill="#EA4335" d="M12.17 4.5c1.44 0 2.74.5 3.77 1.48l2.82-2.83C16.99 1.57 14.77.5 12.17.5 7.03.5 3.11 2.72 1.49 6.16l3.57 2.52c.77-2.3 2.94-4.02 5.11-4.02z" />
//   </svg>
// );

// const MicrosoftIcon = () => (
//   <svg viewBox="0 0 21 21" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
//     <rect x="1" y="1" width="9" height="9" fill="#F35325" />
//     <rect x="1" y="11" width="9" height="9" fill="#81BC06" />
//     <rect x="11" y="1" width="9" height="9" fill="#05A6F0" />
//     <rect x="11" y="11" width="9" height="9" fill="#FFBA00" />
//   </svg>
// );

// export function DynamicAdminLoginLayout({ initialRole = 'admin' }: DynamicAdminLoginLayoutProps) {
//   const [email, setEmail] = useState('admin@ampcus.example');
//   const [password, setPassword] = useState('password123');
//   const [showPassword, setShowPassword] = useState(false);
//   const [loading, setLoading] = useState(false);

//   const login = useAuthStore((state) => state.login);

//   const handleLogin = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setLoading(true);

//     try {
//       await new Promise((resolve) => setTimeout(resolve, 800));
//       await login(email, 'ADMIN');
//     } finally {
//       setLoading(false);
//     }
//   };

//   return (
//     <>
//       <style>{\`
//         * {
//           box - sizing: border-box;
//       }
//         body {
//           margin: 0;
//         font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
//       }
//         .login-root {
//           display: flex;
//         min-height: 100vh;
//         background: #F8FAFC;
//         color: #0F172A;
//       }
//         .login-container {
//           display: grid;
//         grid-template-columns: 1.05fr 0.95fr;
//         width: 100%;
//         min-height: 100vh;
//       }
//         /* LEFT PANEL (Cinematic Enterprise Identity) */
//         .left-panel {
//           background: #0B1120;
//         padding: clamp(32px, 5vw, 68px) clamp(28px, 5.4vw, 82px);
//         display: flex;
//         flex-direction: column;
//         justify-content: space-between;
//         border-right: 1px solid rgba(15,23,42,0.08);
//         position: relative;
//         overflow: hidden;
//         isolation: isolate;
//         min-height: 100vh;
//       }
//         .left-bg-img {
//           position: absolute;
//         inset: 0;
//         width: 100%;
//         height: 100%;
//         object-fit: cover;
//         object-position: center;
//         filter: saturate(1.02) contrast(1.04) brightness(1);
//         transform: scale(1.006);
//         z-index: -3;
//       }
//         .left-panel::before {
//           content: "";
//         position: absolute;
//         inset: 0;
//         background:
//         linear-gradient(90deg, rgba(8,13,24,0.38) 0%, rgba(2,6,23,0.28) 48%, rgba(2,6,23,0.06) 100%),
//         radial-gradient(circle at 20% 18%, rgba(255,255,255,0.18), transparent 30%),
//         linear-gradient(180deg, rgba(2,6,23,0.1), rgba(2,6,23,0.22));
//         pointer-events: none;
//         z-index: -2;
//       }
//         .left-panel::after {
//           content: "";
//         position: absolute;
//         inset: 0;
//         background:
//         repeating-linear-gradient(100deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, transparent 1px, transparent 7px),
//         linear-gradient(180deg, transparent 0%, rgba(2,6,23,0.18) 100%);
//         mix-blend-mode: soft-light;
//         opacity: 0.38;
//         pointer-events: none;
//         z-index: -1;
//       }
//         .brand {
//           display: flex;
//         align-items: center;
//         gap: 12px;
//         z-index: 1;
//       }
//         .brand-icon {
//           width: 36px;
//         height: 36px;
//         border-radius: 9px;
//         background: rgba(255,255,255,0.18);
//         color: white;
//         display: flex;
//         align-items: center;
//         justify-content: center;
//         font-size: 15px;
//         font-weight: 800;
//         letter-spacing: -0.5px;
//         border: 1px solid rgba(255,255,255,0.22);
//         box-shadow: 0 12px 30px rgba(2, 6, 23, 0.18);
//         backdrop-filter: blur(14px);
//         -webkit-backdrop-filter: blur(14px);
//       }
//         .brand-title {
//           font - size: 15px;
//         font-weight: 700;
//         letter-spacing: -0.2px;
//         color: #FFFFFF;
//         margin: 0;
//         text-shadow: 0 1px 18px rgba(2,6,23,0.22);
//       }
//         .brand-sub {
//           font - size: 11px;
//         color: rgba(255,255,255,0.74);
//         font-weight: 500;
//         margin: 0;
//       }
//         .left-content {
//           max - width: 430px;
//         margin-top: auto;
//         margin-bottom: auto;
//         z-index: 1;
//         border: 1px solid rgba(255,255,255,0.16);
//         border-radius: 18px;
//         padding: clamp(22px, 3vw, 34px);
//         background: rgba(2,6,23,0.22);
//         box-shadow:
//         0 24px 80px rgba(2,6,23,0.22),
//         inset 0 1px 0 rgba(255,255,255,0.16);
//       }
//         .headline {
//           font - size: clamp(30px, 3.4vw, 42px);
//         line-height: 1.14;
//         font-weight: 700;
//         letter-spacing: -0.6px;
//         color: #FFFFFF;
//         margin: 0 0 14px 0;
//         text-shadow: 0 16px 44px rgba(2,6,23,0.34);
//       }
//         .headline span {
//           color: rgba(255,255,255,0.82);
//       }
//         .subtext {
//           font - size: 14.5px;
//         line-height: 1.65;
//         color: rgba(255,255,255,0.78);
//         margin: 0;
//       }
//         .left-footer {
//           z - index: 1;
//       }
//         /* RIGHT PANEL */
//         .right-panel {
//           padding: 48px clamp(24px, 8vw, 62px);
//         overflow-y: auto;
//         display: flex;
//         justify-content: center;
//         align-items: center;
//         position: relative;
//         background: #FFFFFF;
//       }
//         .login-card {
//           width: 100%;
//         max-width: 420px;
//         margin: 0 auto;
//       }
//         .signin-header {
//           margin - bottom: 32px;
//       }
//         .signin-title {
//           font - size: clamp(22px, 3vw, 28px);
//         font-weight: 700;
//         color: #0F172A;
//         margin: 0 0 6px 0;
//         letter-spacing: -0.4px;
//       }
//         .signin-sub {
//           font - size: 13.5px;
//         color: #64748B;
//         margin: 0;
//       }
//         .role-badge {
//           display: inline-flex;
//         align-items: center;
//         gap: 6px;
//         background: #FEF2F2;
//         padding: 8px 12px;
//         border-radius: 8px;
//         margin-bottom: 24px;
//         font-size: 13px;
//         font-weight: 600;
//         color: #991B1B;
//         border: 1px solid #FECACA;
//       }
//         .role-indicator {
//           width: 18px;
//         height: 18px;
//         border-radius: 50%;
//         background: #EF4444;
//         color: #FFF;
//         display: flex;
//         align-items: center;
//         justify-content: center;
//         font-size: 10px;
//         font-weight: bold;
//       }
//         .form-group {
//           margin - bottom: 20px;
//       }
//         .label {
//           display: block;
//         font-size: 13px;
//         font-weight: 600;
//         color: #0F172A;
//         margin-bottom: 8px;
//       }
//         .input-wrap {
//           position: relative;
//         display: flex;
//         align-items: center;
//         height: 44px;
//         border: 1px solid rgba(15,23,42,0.08);
//         border-radius: 9px;
//         background: #F8FAFC;
//         overflow: hidden;
//         transition: all 0.2s ease;
//       }
//         .input-wrap:focus-within {
//           border - color: #EF4444;
//         box-shadow: 0 0 0 3px rgba(239,68,68,0.2);
//       }
//         .input {
//           flex: 1;
//         border: none;
//         outline: none;
//         background: transparent;
//         padding: 0 14px;
//         font-size: 13.5px;
//         color: #0F172A;
//         height: 100%;
//       }
//         .input::placeholder {
//           color: #64748B;
//       }
//         .password-input {
//           padding - right: 42px;
//       }
//         .pw-toggle {
//           position: absolute;
//         right: 14px;
//         background: none;
//         border: none;
//         color: #64748B;
//         cursor: pointer;
//         display: flex;
//         align-items: center;
//         justify-content: center;
//         transition: color 0.2s ease;
//       }
//         .pw-toggle:hover {
//           color: #0F172A;
//       }
//         .extra {
//           display: flex;
//         justify-content: space-between;
//         align-items: center;
//         margin-bottom: 24px;
//         font-size: 12.5px;
//       }
//         .remember {
//           display: flex;
//         align-items: center;
//         gap: 6px;
//         color: #0F172A;
//         cursor: pointer;
//         user-select: none;
//       }
//         .remember input {
//           width: 16px;
//         height: 16px;
//         cursor: pointer;
//         accent-color: #EF4444;
//       }
//         .forgot {
//           color: #EF4444;
//         text-decoration: none;
//         transition: color 0.2s ease;
//       }
//         .forgot:hover {
//           color: rgba(239,68,68,0.8);
//       }
//         .submit-btn {
//           width: 100%;
//         height: 44px;
//         background: #EF4444;
//         color: white;
//         border: none;
//         border-radius: 9px;
//         font-size: 14px;
//         font-weight: 600;
//         cursor: pointer;
//         transition: all 0.2s ease;
//         display: flex;
//         align-items: center;
//         justify-content: center;
//         gap: 8px;
//       }
//         .submit-btn:hover:not(:disabled) {
//           opacity: 0.9;
//         box-shadow: 0 8px 16px rgba(239,68,68,0.4);
//       }
//         .submit-btn:disabled {
//           opacity: 0.7;
//         cursor: not-allowed;
//       }
//         .oauth-buttons {
//           display: grid;
//         grid-template-columns: 1fr 1fr;
//         gap: 12px;
//         margin-top: 24px;
//       }
//         .oauth-btn {
//           display: flex;
//         align-items: center;
//         justify-content: center;
//         gap: 8px;
//         height: 44px;
//         border: 1px solid rgba(15,23,42,0.08);
//         border-radius: 9px;
//         background: #F8FAFC;
//         color: #0F172A;
//         font-size: 13.5px;
//         font-weight: 600;
//         cursor: pointer;
//         transition: all 0.2s ease;
//       }
//         .oauth-btn:hover {
//           background: #F1F5F9;
//       }
//         .security-notice {
//           margin - top: 32px;
//         padding: 12px;
//         border-radius: 8px;
//         background: #F8FAFC;
//         border: 1px solid #E2E8F0;
//         font-size: 12px;
//         color: #475569;
//         line-height: 1.5;
//       }
//         @media (max-width: 980px) {
//         .login - container {
//           grid - template - columns: 1fr;
//         }
//         .left-panel {
//           display: none;
//         }
//         .right-panel {
//           padding: 24px;
//         min-height: 100vh;
//         }
//       }
//       \`}</style>
//       <div className="login-root">
//         <div className="login-container">
//           {/* LEFT PANEL */}
//           <div className="left-panel">
//             <img
//               src={loginGraphic}
//               alt=""
//               aria-hidden="true"
//               className="left-bg-img"
//             />
//             <div className="brand">
//               <div className="brand-icon">
//                 HR
//               </div>
//               <div>
//                 <h2 className="brand-title">Admin Dashboard</h2>
//                 <p className="brand-sub">Workforce Management Platform</p>
//               </div>
//             </div>

//             <div className="left-content">
//               <h1 className="headline">
//                 Workforce clarity,
//                 <br />
//                 <span>beautifully controlled.</span>
//               </h1>
//               <p className="subtext">
//                 Monitor team health, manage approvals, and oversee all HR operations from your command center.
//               </p>
//             </div>

//             <div className="left-footer">
//               <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.66)', margin: 0, fontWeight: 500, textShadow: '0 1px 14px rgba(2,6,23,0.35)' }}>
//                 (c) 2026 HRMS Portal. All rights reserved.
//               </p>
//             </div>
//           </div>

//           {/* RIGHT PANEL */}
//           <div className="right-panel">
//             <div className="login-card">
//               <div className="signin-header">
//                 <h2 className="signin-title">Management Portal</h2>
//                 <p className="signin-sub">Enter your credentials to continue</p>
//               </div>

//               <div className="role-badge">
//                 <div className="role-indicator">A</div>
//                 Signing in as Administrator
//               </div>

//               <form onSubmit={handleLogin}>
//                 <div className="form-group">
//                   <label className="label">Admin Email</label>
//                   <div className="input-wrap">
//                     <input
//                       type="email"
//                       required
//                       className="input"
//                       placeholder="admin@company.com"
//                       value={email}
//                       onChange={(e) => setEmail(e.target.value)}
//                     />
//                   </div>
//                 </div>

//                 <div className="form-group">
//                   <label className="label">Password</label>
//                   <div className="input-wrap">
//                     <input
//                       type={showPassword ? 'text' : 'password'}
//                       required
//                       className="input password-input"
//                       placeholder="Enter your password"
//                       value={password}
//                       onChange={(e) => setPassword(e.target.value)}
//                     />
//                     <button
//                       type="button"
//                       className="pw-toggle"
//                       onClick={() => setShowPassword(!showPassword)}
//                     >
//                       {showPassword ? <Eye size={15} /> : <EyeOff size={15} />}
//                     </button>
//                   </div>
//                 </div>

//                 <div className="extra">
//                   <label className="remember">
//                     <input type="checkbox" />
//                     <span>Remember me</span>
//                   </label>
//                   <a href="#" className="forgot">Forgot password?</a>
//                 </div>

//                 <button
//                   type="submit"
//                   className="submit-btn"
//                   disabled={loading}
//                 >
//                   {loading ? (
//                     <>
//                       <span>Signing in...</span>
//                     </>
//                   ) : (
//                     <>
//                       <span>Sign in as Admin</span>
//                       <ArrowRight size={15} />
//                     </>
//                   )}
//                 </button>
//               </form>

//               <div className="oauth-buttons">
//                 <button type="button" className="oauth-btn">
//                   <GoogleIcon /> Google
//                 </button>
//                 <button type="button" className="oauth-btn">
//                   <MicrosoftIcon /> Microsoft
//                 </button>
//               </div>

//               <div className="security-notice">
//                 <strong>Security:</strong> Ensure you're on a secure network. Never share your admin credentials.
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>
//     </>
//   );
// }
