import { readAimsStore, writeAimsStore } from "./aimsStore";

const SESSION_KEY = "aims_user_session";

export function saveUserSession(user) {
  try {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        ...user,
        loggedInAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getUserSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearUserSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Authenticates against Admin-managed users (and seeded students) in the AIMS store.
 * Falls back cleanly for unregistered demo identifiers if no conflicting stored user exists.
 */
export function authenticateUser({ identifier, password, role }) {
  const cleanId = String(identifier || "").trim();
  const idLower = cleanId.toLowerCase();
  const store = readAimsStore();

  const storedUsers = store.users || [];
  const matchedUser = storedUsers.find(
    (u) =>
      u.role === role &&
      (String(u.email || "").toLowerCase() === idLower ||
        String(u.regNo || "").toLowerCase() === idLower ||
        String(u.name || "").toLowerCase() === idLower)
  );

  if (matchedUser) {
    if (matchedUser.isActive === false) {
      return {
        ok: false,
        error: "This account has been deactivated by the Admin.",
      };
    }
    if (matchedUser.password && matchedUser.password !== password) {
      return {
        ok: false,
        error: "Incorrect password for this account.",
      };
    }
    const teacherProfile =
      role === "teacher"
        ? (store.teachers || []).find((t) => t.userId === matchedUser.id)
        : null;

    return {
      ok: true,
      user: {
        userId: matchedUser.id,
        teacherId: teacherProfile?.id || null,
        identifier: matchedUser.regNo || matchedUser.email,
        name: matchedUser.name,
        email: matchedUser.email,
        role: matchedUser.role,
        department: matchedUser.department || teacherProfile?.department || "",
      },
    };
  }

  // Check if a student profile exists in store.students (imported or seeded)
  if (role === "student") {
    const matchedStudent = (store.students || []).find(
      (s) =>
        String(s.regNo || "").toLowerCase() === idLower ||
        String(s.email || "").toLowerCase() === idLower
    );
    if (matchedStudent) {
      return {
        ok: true,
        user: {
          identifier: matchedStudent.regNo,
          name: matchedStudent.name,
          email: matchedStudent.email,
          role: "student",
        },
      };
    }
  }

  // Reject login as teacher if another user exists or allow demo fallback for quick testing
  if (role === "teacher") {
    const anyTeacherMatch = (store.teachers || []).find(
      (t) =>
        String(t.email || "").toLowerCase() === idLower ||
        String(t.name || "").toLowerCase() === idLower
    );
    if (anyTeacherMatch) {
      return {
        ok: true,
        user: {
          teacherId: anyTeacherMatch.id,
          identifier: anyTeacherMatch.email,
          name: anyTeacherMatch.name,
          email: anyTeacherMatch.email,
          role: "teacher",
          department: anyTeacherMatch.department,
        },
      };
    }
  }

  // Fallback display name for open demo testing
  const displayName = cleanId.includes("@")
    ? cleanId
        .split("@")[0]
        .replace(/[._]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : cleanId;

  return {
    ok: true,
    user: {
      identifier: cleanId,
      name: displayName,
      role,
    },
  };
}

export function registerNewUser({ name, identifier, password, role }) {
  const cleanName = String(name || "").trim();
  const cleanId = String(identifier || "").trim();
  const store = readAimsStore();

  const exists = (store.users || []).some(
    (u) =>
      String(u.email || "").toLowerCase() === cleanId.toLowerCase() ||
      (u.regNo && u.regNo.toLowerCase() === cleanId.toLowerCase())
  );
  if (exists) {
    return { ok: false, error: "An account with this email or registration number already exists." };
  }

  const newUser = {
    id: `usr-${Date.now()}`,
    name: cleanName,
    email: cleanId.includes("@") ? cleanId : `${cleanId.toLowerCase()}@cuiwah.edu.pk`,
    regNo: role === "student" && !cleanId.includes("@") ? cleanId.toUpperCase() : null,
    role,
    department: role === "admin" ? "Administration" : "Software Engineering",
    password,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  const nextStore = {
    ...store,
    users: [...(store.users || []), newUser],
  };

  if (role === "teacher") {
    const newTeacher = {
      id: `tch-${Date.now()}`,
      userId: newUser.id,
      name: cleanName,
      email: newUser.email,
      department: "Software Engineering",
    };
    nextStore.teachers = [...(store.teachers || []), newTeacher];
  }

  writeAimsStore(nextStore);

  return {
    ok: true,
    user: {
      userId: newUser.id,
      identifier: cleanId,
      name: cleanName,
      role,
    },
  };
}
