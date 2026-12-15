import { apiRequest } from "./apiClient";

export async function fetchAdminOverview() {
  return apiRequest("/api/admin/overview");
}

export async function savePolicyChanges(updatedPolicy) {
  try {
    const overview = await apiRequest("/api/admin/policy", {
      method: "PUT",
      body: {
        id: updatedPolicy.id,
        name: updatedPolicy.name,
        classAttendanceThreshold: Number(updatedPolicy.classAttendanceThreshold),
        labAttendanceThreshold: Number(updatedPolicy.labAttendanceThreshold),
        warningAbsencesMargin: Number(updatedPolicy.warningAbsencesMargin),
        attendanceEditWindowDays: Number(updatedPolicy.attendanceEditWindowDays),
        probationCgpa: Number(updatedPolicy.probationCgpa),
        gradeScale: (updatedPolicy.gradeScale || []).map((r) => ({
          minPct: Number(r.minPct),
          grade: String(r.grade).trim(),
          gradePoints: Number(r.gradePoints),
        })),
      },
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function activatePolicyPreset(policyId) {
  try {
    const overview = await apiRequest(`/api/admin/policy/activate/${encodeURIComponent(policyId)}`, {
      method: "POST",
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function createPolicyPreset(name, basePolicy) {
  try {
    const overview = await apiRequest("/api/admin/policy/presets", {
      method: "POST",
      body: {
        name,
        basePolicy: {
          id: basePolicy.id,
          name: basePolicy.name,
          classAttendanceThreshold: Number(basePolicy.classAttendanceThreshold),
          labAttendanceThreshold: Number(basePolicy.labAttendanceThreshold),
          warningAbsencesMargin: Number(basePolicy.warningAbsencesMargin),
          attendanceEditWindowDays: Number(basePolicy.attendanceEditWindowDays),
          probationCgpa: Number(basePolicy.probationCgpa),
          gradeScale: (basePolicy.gradeScale || []).map((r) => ({
            minPct: Number(r.minPct),
            grade: String(r.grade).trim(),
            gradePoints: Number(r.gradePoints),
          })),
        },
      },
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function addPrerequisiteRule(courseCode, prereqCode) {
  try {
    const overview = await apiRequest("/api/admin/prerequisites", {
      method: "POST",
      body: { courseCode, prereqCode },
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function removePrerequisiteRule(ruleId) {
  try {
    const overview = await apiRequest(`/api/admin/prerequisites/${encodeURIComponent(ruleId)}`, {
      method: "DELETE",
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function createTeacherLogin(payload) {
  try {
    const overview = await apiRequest("/api/admin/teachers", {
      method: "POST",
      body: payload,
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function toggleUserActiveStatus(userId) {
  try {
    const overview = await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/toggle-active`, {
      method: "PATCH",
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function resetAccountPassword(userId, newPassword) {
  try {
    const overview = await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/reset-password`, {
      method: "PATCH",
      body: { newPassword },
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function assignTeacherToSection(sectionId, teacherId) {
  try {
    const overview = await apiRequest(`/api/admin/sections/${encodeURIComponent(sectionId)}/assign-teacher`, {
      method: "PATCH",
      body: { teacherId },
    });
    return { ok: true, store: overview };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function validateCsvImport(dataType, csvText) {
  try {
    return await apiRequest("/api/admin/import/validate", {
      method: "POST",
      body: { dataType, csvText },
    });
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function commitCsvImport(dataType, fileName, rows) {
  try {
    const res = await apiRequest("/api/admin/import/commit", {
      method: "POST",
      body: { dataType, fileName, rows },
    });
    return {
      ok: true,
      store: res.overview,
      importedCount: res.importedCount,
      skippedCount: res.skippedCount,
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function resetAllAdminData() {
  return apiRequest("/api/admin/reset-seed", { method: "POST" });
}
