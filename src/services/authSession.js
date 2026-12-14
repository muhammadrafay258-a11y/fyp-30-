import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth, useUser } from "@clerk/react";
import { apiRequest, setClerkTokenGetter } from "./apiClient";

const AuthProfileContext = createContext(null);

export function AuthSessionProvider({ children }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user: clerkUser } = useUser();

  const [dbUser, setDbUser] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [needsProvisioning, setNeedsProvisioning] = useState(false);
  const [authError, setAuthError] = useState("");

  // Register live Clerk token getter for apiClient (never stored in localStorage)
  useEffect(() => {
    setClerkTokenGetter(() => getToken());
  }, [getToken]);

  const loadDbProfile = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setDbUser(null);
      setNeedsProvisioning(false);
      setAuthError("");
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setAuthError("");
    try {
      setClerkTokenGetter(() => getToken());
      const profile = await apiRequest("/api/auth/me");
      setDbUser(profile);
      setNeedsProvisioning(false);
    } catch (err) {
      if (err.status === 403 && String(err.message).toLowerCase().includes("not linked")) {
        setDbUser(null);
        setNeedsProvisioning(true);
      } else {
        setDbUser(null);
        setNeedsProvisioning(false);
        setAuthError(err.message || "Failed to load user profile.");
      }
    } finally {
      setProfileLoading(false);
    }
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    loadDbProfile();
  }, [loadDbProfile]);

  const provisionStudentProfile = useCallback(
    async ({ firstName, lastName, regNo } = {}) => {
      setProfileLoading(true);
      setAuthError("");
      try {
        setClerkTokenGetter(() => getToken());
        const email = clerkUser?.primaryEmailAddress?.emailAddress || "";
        const profile = await apiRequest("/api/auth/provision", {
          method: "POST",
          body: {
            firstName: firstName ?? clerkUser?.firstName ?? "",
            lastName: lastName ?? clerkUser?.lastName ?? "",
            email,
            regNo: regNo || "",
          },
        });
        setDbUser(profile);
        setNeedsProvisioning(false);
        return { ok: true, user: profile };
      } catch (err) {
        setAuthError(err.message);
        return { ok: false, error: err.message };
      } finally {
        setProfileLoading(false);
      }
    },
    [getToken, clerkUser]
  );

  const linkExistingStudentProfile = useCallback(
    async (regNo) => {
      setAuthError("");
      try {
        setClerkTokenGetter(() => getToken());
        const profile = await apiRequest("/api/auth/link-student", {
          method: "POST",
          body: { regNo },
        });
        setDbUser(profile);
        setNeedsProvisioning(false);
        return { ok: true, user: profile };
      } catch (err) {
        setAuthError(err.message);
        return { ok: false, error: err.message };
      }
    },
    [getToken]
  );

  const logout = useCallback(async () => {
    setDbUser(null);
    setNeedsProvisioning(false);
    setAuthError("");
    await signOut({ redirectUrl: "/" });
  }, [signOut]);

  const value = {
    isLoaded,
    isSignedIn: Boolean(isSignedIn),
    clerkUser,
    user: dbUser,
    loading: !isLoaded || profileLoading,
    needsProvisioning,
    error: authError,
    refreshProfile: loadDbProfile,
    provisionStudentProfile,
    linkExistingStudentProfile,
    logout,
  };

  return React.createElement(AuthProfileContext.Provider, { value }, children);
}

export function useAimsSession() {
  const ctx = useContext(AuthProfileContext);
  if (!ctx) {
    throw new Error("useAimsSession must be used inside AuthSessionProvider");
  }
  return ctx;
}
