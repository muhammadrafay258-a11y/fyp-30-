import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSignUp } from "@clerk/react";
import InputField from "./InputField";
import { useAimsSession } from "../services/authSession";

function extractClerkError(errObj, fallback) {
  if (!errObj) return fallback;
  return (
    errObj?.longMessage ||
    errObj?.message ||
    errObj?.errors?.[0]?.longMessage ||
    errObj?.errors?.[0]?.message ||
    fallback
  );
}

function RegisterForm() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const {
    isSignedIn,
    user,
    loading: sessionLoading,
    provisionStudentProfile,
  } = useAimsSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [regNo, setRegNo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (!sessionLoading && isSignedIn && user?.role) {
      navigate(`/${user.role}`, { replace: true });
    }
  }, [sessionLoading, isSignedIn, user, navigate]);

  const finishProvisioning = async (fullName) => {
    const parts = fullName.trim().split(/\s+/);
    const firstName = parts[0] || "";
    const lastName = parts.slice(1).join(" ");
    const res = await provisionStudentProfile({ firstName, lastName, regNo });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSuccess("Account verified and linked! Redirecting to Student Portal...");
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!signUp) return;

    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError("Please fill in all required fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const parts = name.trim().split(/\s+/);
    const firstName = parts[0] || "";
    const lastName = parts.slice(1).join(" ");

    setSubmitting(true);
    try {
      const { error: pwErr } = await signUp.password({
        firstName,
        lastName,
        emailAddress: email.trim(),
        password,
      });

      if (pwErr) {
        setError(extractClerkError(pwErr, "Registration failed."));
        return;
      }

      if (signUp.status === "complete") {
        const { error: finErr } = await signUp.finalize();
        if (finErr) {
          setError(extractClerkError(finErr, "Could not finalize registration."));
          return;
        }
        await finishProvisioning(name);
      } else {
        const { error: sendErr } = await signUp.verifications.sendEmailCode();
        if (sendErr) {
          setError(extractClerkError(sendErr, "Could not send verification email."));
          return;
        }
        setPendingVerification(true);
        setSuccess("Verification code sent to your email. Enter it below to finish.");
      }
    } catch (err) {
      setError(extractClerkError(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!signUp || !code.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: verErr } = await signUp.verifications.verifyEmailCode({
        code: code.trim(),
      });
      if (verErr) {
        setError(extractClerkError(verErr, "Invalid verification code."));
        return;
      }

      if (signUp.status === "complete") {
        const { error: finErr } = await signUp.finalize();
        if (finErr) {
          setError(extractClerkError(finErr, "Could not finalize account."));
          return;
        }
        await finishProvisioning(name);
      } else {
        setError(`Verification incomplete (${signUp.status}).`);
      }
    } catch (err) {
      setError(extractClerkError(err, "Invalid verification code."));
    } finally {
      setSubmitting(false);
    }
  };

  const clerkFieldError = errors?.global?.[0]?.longMessage || errors?.global?.[0]?.message;

  if (pendingVerification) {
    return (
      <form onSubmit={handleVerifyCode}>
        <InputField
          label="Email Verification Code"
          type="text"
          placeholder="Enter 6-digit code from your email"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />

        {(error || clerkFieldError) && (
          <div className="auth-alert error">{error || clerkFieldError}</div>
        )}
        {success && <div className="auth-alert success">{success}</div>}

        <div className="auth-actions">
          <button
            type="submit"
            className="login-btn"
            disabled={submitting || fetchStatus === "fetching"}
          >
            {submitting || fetchStatus === "fetching" ? "Verifying..." : "Verify & Continue"}
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => setPendingVerification(false)}
          >
            Back
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleRegister}>
      <InputField
        label="Full Name"
        type="text"
        placeholder="Enter your full name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <InputField
        label="Email Address"
        type="email"
        placeholder="e.g. student@cuiwah.edu.pk"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <InputField
        label="Registration No. (Optional)"
        type="text"
        placeholder="e.g. CIIT/FA24-BSE-099/WAH"
        value={regNo}
        onChange={(e) => setRegNo(e.target.value)}
      />

      <InputField
        label="Password"
        type="password"
        placeholder="Create password (min 8 characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        allowToggle
      />

      <InputField
        label="Confirm Password"
        type="password"
        placeholder="Confirm your password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        allowToggle
      />

      <div id="clerk-captcha" />

      {(error || clerkFieldError) && (
        <div className="auth-alert error">{error || clerkFieldError}</div>
      )}
      {success && <div className="auth-alert success">{success}</div>}

      <div className="auth-actions">
        <button
          type="submit"
          className="login-btn"
          disabled={submitting || fetchStatus === "fetching" || !signUp}
        >
          {submitting || fetchStatus === "fetching" ? "Creating Account..." : "Register with Clerk"}
        </button>

        <Link to="/" className="secondary-btn">
          Back to Login
        </Link>
      </div>
    </form>
  );
}

export default RegisterForm;
