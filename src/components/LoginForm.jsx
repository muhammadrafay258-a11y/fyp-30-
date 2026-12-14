import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSignIn } from "@clerk/react";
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

function LoginForm() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const {
    isSignedIn,
    user,
    loading: sessionLoading,
    needsProvisioning,
    error: sessionError,
    provisionStudentProfile,
    logout,
  } = useAimsSession();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [regNo, setRegNo] = useState("");
  const [needsEmailCode, setNeedsEmailCode] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (!sessionLoading && isSignedIn && user?.role) {
      navigate(`/${user.role}`, { replace: true });
    }
  }, [sessionLoading, isSignedIn, user, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!signIn) return;
    if (!identifier.trim() || !password) {
      setError("Please enter your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: pwError } = await signIn.password({
        identifier: identifier.trim(),
        password,
      });

      if (pwError) {
        setError(extractClerkError(pwError, "Invalid email or password."));
        return;
      }

      if (signIn.status === "complete") {
        const { error: finError } = await signIn.finalize();
        if (finError) {
          setError(extractClerkError(finError, "Could not finalize sign-in session."));
        }
      } else if (
        signIn.status === "needs_second_factor" ||
        signIn.status === "needs_client_trust"
      ) {
        const { error: sendErr } = await signIn.mfa.sendEmailCode();
        if (sendErr) {
          setError(extractClerkError(sendErr, "Verification required to complete sign-in."));
          return;
        }
        setNeedsEmailCode(true);
      } else {
        setError(`Additional verification required (${signIn.status}).`);
      }
    } catch (err) {
      setError(extractClerkError(err, "Sign-in failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySecondFactor = async (e) => {
    e.preventDefault();
    setError("");
    if (!signIn || !emailCode.trim()) {
      setError("Please enter the verification code.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: verErr } = await signIn.mfa.verifyEmailCode({ code: emailCode.trim() });
      if (verErr) {
        setError(extractClerkError(verErr, "Invalid verification code."));
        return;
      }
      if (signIn.status === "complete") {
        const { error: finError } = await signIn.finalize();
        if (finError) {
          setError(extractClerkError(finError, "Could not finalize sign-in session."));
        }
      }
    } catch (err) {
      setError(extractClerkError(err, "Verification failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleProvision = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await provisionStudentProfile({ regNo });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
    }
  };

  if (sessionLoading) {
    return (
      <div
        className="auth-alert"
        style={{
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          color: "#475569",
          textAlign: "center",
        }}
      >
        Checking your Clerk session...
      </div>
    );
  }

  if (isSignedIn && needsProvisioning) {
    return (
      <form onSubmit={handleProvision}>
        <div
          className="auth-alert"
          style={{ background: "#eef3ff", border: "1px solid #c7d6fe", color: "#1e40af" }}
        >
          Your Clerk account is signed in, but not linked to an AIMS profile yet. Complete student
          activation below (or ask an Admin to link your Faculty/Admin account).
        </div>

        <InputField
          label="COMSATS Registration No. (Optional)"
          type="text"
          placeholder="e.g. CIIT/FA24-BSE-099/WAH"
          value={regNo}
          onChange={(e) => setRegNo(e.target.value)}
        />

        {(error || sessionError) && <div className="auth-alert error">{error || sessionError}</div>}

        <div className="auth-actions">
          <button type="submit" className="login-btn" disabled={submitting}>
            {submitting ? "Activating..." : "Activate Student Account"}
          </button>
          <button type="button" className="secondary-btn" onClick={logout}>
            Sign Out
          </button>
        </div>
      </form>
    );
  }

  if (needsEmailCode) {
    return (
      <form onSubmit={handleVerifySecondFactor}>
        <InputField
          label="Verification Code"
          type="text"
          placeholder="Enter code sent to your email"
          value={emailCode}
          onChange={(e) => setEmailCode(e.target.value)}
        />

        {error && <div className="auth-alert error">{error}</div>}

        <div className="auth-actions">
          <button type="submit" className="login-btn" disabled={submitting || fetchStatus === "fetching"}>
            {submitting ? "Verifying..." : "Verify & Login"}
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setNeedsEmailCode(false);
              setEmailCode("");
            }}
          >
            Back
          </button>
        </div>
      </form>
    );
  }

  const clerkFieldError = errors?.global?.[0]?.longMessage || errors?.global?.[0]?.message;

  return (
    <form onSubmit={handleLogin}>
      <InputField
        label="Email Address"
        type="email"
        placeholder="e.g. student@cuiwah.edu.pk"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
      />

      <InputField
        label="Password"
        type="password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        allowToggle
      />

      {(error || clerkFieldError || sessionError) && (
        <div className="auth-alert error">{error || clerkFieldError || sessionError}</div>
      )}

      <div className="auth-actions">
        <button
          type="submit"
          className="login-btn"
          disabled={submitting || fetchStatus === "fetching" || !signIn}
        >
          {submitting || fetchStatus === "fetching" ? "Signing in..." : "Login with Clerk"}
        </button>

        <Link to="/register" className="secondary-btn">
          Create New Account
        </Link>
      </div>
    </form>
  );
}

export default LoginForm;
