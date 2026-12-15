import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FormField,
  MetricCell,
  MetricStrip,
  Modal,
  PageHeader,
  Pagination,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";
import {
  assignTeacherToSection,
  createTeacherLogin,
  toggleUserActiveStatus,
} from "../../services/adminService";
import ResetPasswordModal from "./ResetPasswordModal";

const PAGE_SIZE = 10;

function AdminTeachers({ store, onStoreUpdated }) {
  const teacherUsers = (store.users || []).filter((user) => user.role === "teacher");
  const teachers = store.teachers || [];
  const sections = store.sections || [];

  const [searchQuery, setSearchQuery] = useState("");
  const [sectionSearch, setSectionSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Software Engineering");
  const [password, setPassword] = useState("teacher123");
  const [selectedSectionIds, setSelectedSectionIds] = useState([]);
  const [saving, setSaving] = useState(false);

  const [pendingToggle, setPendingToggle] = useState(null);
  const [pendingReset, setPendingReset] = useState(null);
  const [assigningSectionId, setAssigningSectionId] = useState(null);

  const departmentOptions = useMemo(() => {
    const names = new Set([
      "Software Engineering",
      "Computer Science",
      "Mathematics",
      "Electrical Engineering",
      ...(store.departments || []).map((item) => item.name),
    ]);
    return Array.from(names).filter(Boolean);
  }, [store.departments]);

  const filteredTeachers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return teacherUsers.filter((account) => {
      if (statusFilter === "active" && account.isActive === false) return false;
      if (statusFilter === "inactive" && account.isActive !== false) return false;
      if (query) {
        const profile = teachers.find((item) => item.userId === account.id);
        const matches =
          account.name.toLowerCase().includes(query) ||
          account.email.toLowerCase().includes(query) ||
          String(profile?.department || "")
            .toLowerCase()
            .includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [teacherUsers, teachers, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTeachers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleTeachers = filteredTeachers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const unassignedSections = sections.filter((section) => !section.teacherName);

  const resetCreateForm = () => {
    setName("");
    setEmail("");
    setDepartment("Software Engineering");
    setPassword("teacher123");
    setSelectedSectionIds([]);
  };

  const toggleSectionCheckbox = (sectionId) => {
    setSelectedSectionIds((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId]
    );
  };

  const handleCreateTeacher = async (event) => {
    event.preventDefault();
    setFeedback(null);
    setSaving(true);

    const res = await createTeacherLogin({
      name,
      email,
      department,
      password,
      sectionIds: selectedSectionIds,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }

    onStoreUpdated(res.store);
    setFeedback({
      type: "success",
      text: `Teacher login created for ${name} (${email}) and saved to AIMS records.`,
    });
    resetCreateForm();
    setCreateOpen(false);
  };

  const handleToggleActive = async () => {
    if (!pendingToggle) return;
    setSaving(true);
    const res = await toggleUserActiveStatus(pendingToggle.id);
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      setPendingToggle(null);
      return;
    }
    onStoreUpdated(res.store);
    setFeedback({
      type: "success",
      text: `${pendingToggle.name} is now ${
        pendingToggle.isActive === false ? "active" : "inactive"
      }.`,
    });
    setPendingToggle(null);
  };

  const handleSectionAssign = async (sectionId, teacherId) => {
    if (!teacherId) return;
    setAssigningSectionId(sectionId);
    const res = await assignTeacherToSection(sectionId, teacherId);
    setAssigningSectionId(null);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "success", text: "Section teacher assignment updated." });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  const teacherColumns = [
    {
      key: "teacher",
      header: "Teacher",
      render: (account) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{account.name}</span>
          <span className="aims-cell-sub">{account.email}</span>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (account) => {
        const profile = teachers.find((item) => item.userId === account.id);
        return (
          <span className={profile?.department ? undefined : "aims-cell-sub"}>
            {profile?.department || "No faculty profile"}
          </span>
        );
      },
    },
    {
      key: "sections",
      header: "Assigned Sections",
      render: (account) => {
        const profile = teachers.find((item) => item.userId === account.id);
        const assigned = sections.filter(
          (section) =>
            (profile && section.teacherId === profile.id) ||
            section.teacherName === account.name
        );
        if (assigned.length === 0) {
          return <Badge tone="warning">No sections assigned</Badge>;
        }
        return (
          <div className="aims-chip-row">
            {assigned.slice(0, 2).map((section) => (
              <Badge key={section.id} tone="neutral">
                {section.courseCode} ({section.sectionName})
              </Badge>
            ))}
            {assigned.length > 2 && <Badge tone="info">+{assigned.length - 2} more</Badge>}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (account) => (
        <Badge tone={account.isActive === false ? "short" : "safe"} dot>
          {account.isActive === false ? "Inactive" : "Active"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (account) => (
        <div className="aims-row-actions">
          <button
            type="button"
            className="aims-btn aims-btn--secondary aims-btn--sm"
            onClick={() => setPendingReset(account)}
          >
            Reset Password
          </button>
          <button
            type="button"
            className={`aims-btn aims-btn--sm ${
              account.isActive === false ? "aims-btn--secondary" : "aims-btn--danger"
            }`}
            onClick={() => setPendingToggle(account)}
          >
            {account.isActive === false ? "Activate" : "Deactivate"}
          </button>
        </div>
      ),
    },
  ];

  const sectionColumns = [
    {
      key: "course",
      header: "Course",
      render: (section) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">
            <span className="aims-code">{section.courseCode}</span> {section.courseTitle}
          </span>
          <span className="aims-cell-sub">
            {section.term} · {section.plannedSessions} planned sessions
          </span>
        </div>
      ),
    },
    {
      key: "section",
      header: "Section",
      render: (section) => <span className="aims-cell-strong">{section.sectionName}</span>,
    },
    {
      key: "teacher",
      header: "Assigned Teacher",
      width: "280px",
      render: (section) => {
        const rawTeacherId =
          section.teacherId && section.teacherId !== "None" && section.teacherId !== "null"
            ? section.teacherId
            : "";
        const currentTeacherId =
          rawTeacherId ||
          teachers.find((item) => item.name === section.teacherName)?.id ||
          "";
        return (
          <SelectInput
            value={currentTeacherId}
            onChange={(event) => handleSectionAssign(section.id, event.target.value)}
            disabled={assigningSectionId === section.id || teachers.length === 0}
            aria-label={`Teacher for ${section.courseCode} section ${section.sectionName}`}
          >
            {!currentTeacherId && <option value="">Select a teacher</option>}
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name} ({teacher.department})
              </option>
            ))}
          </SelectInput>
        );
      },
    },
    {
      key: "status",
      header: "Coverage",
      align: "right",
      render: (section) =>
        section.teacherName ? (
          <Badge tone="safe">Assigned</Badge>
        ) : (
          <Badge tone="warning">Unassigned</Badge>
        ),
    },
  ];

  const filteredSections = useMemo(() => {
    const query = sectionSearch.trim().toLowerCase();
    if (!query) return sections;
    return sections.filter(
      (section) =>
        section.courseCode.toLowerCase().includes(query) ||
        section.courseTitle.toLowerCase().includes(query) ||
        section.sectionName.toLowerCase().includes(query) ||
        String(section.teacherName || "")
          .toLowerCase()
          .includes(query)
    );
  }, [sections, sectionSearch]);

  return (
    <div className="aims-stack">
      <PageHeader
        title="Faculty &amp; Teaching Assignments"
        description="Create faculty sign-in accounts and assign them to the course sections they teach."
        actions={
          <button
            type="button"
            className="aims-btn aims-btn--primary aims-btn--sm"
            onClick={() => setCreateOpen(true)}
          >
            Create Teacher Login
          </button>
        }
      />

      {feedback && (
        <StatusBanner tone={feedback.type === "error" ? "danger" : "safe"}>
          {feedback.text}
        </StatusBanner>
      )}

      <MetricStrip label="Faculty summary">
        <MetricCell
          label="Teacher Accounts"
          value={teacherUsers.length}
          meta={`${teacherUsers.filter((account) => account.isActive !== false).length} active`}
        />
        <MetricCell
          label="Faculty Profiles"
          value={teachers.length}
          meta="Department records"
        />
        <MetricCell
          label="Sections Assigned"
          value={sections.length - unassignedSections.length}
          meta={`of ${sections.length} total sections`}
        />
        <MetricCell
          label="Unassigned Sections"
          value={unassignedSections.length}
          meta={unassignedSections.length > 0 ? "Require teacher assignment" : "All covered"}
        />
      </MetricStrip>

      <section className="aims-surface" aria-labelledby="teacher-accounts-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="teacher-accounts-title" className="aims-surface-title">
              Teacher Accounts ({filteredTeachers.length})
            </h2>
            <p className="aims-surface-subtitle">
              Faculty access is limited to the sections assigned in the table below.
            </p>
          </div>
        </div>

        <div className="aims-toolbar">
          <FormField label="Search Teachers" htmlFor="teacher-search" className="aims-toolbar-field">
            <TextInput
              id="teacher-search"
              type="search"
              placeholder="Name, email, or department"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
              }}
            />
          </FormField>

          <FormField label="Status" htmlFor="teacher-status" className="aims-toolbar-field is-compact">
            <SelectInput
              id="teacher-status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </SelectInput>
          </FormField>
        </div>

        <DataTable
          columns={teacherColumns}
          rows={visibleTeachers}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Teacher Accounts"
              description="Create the first faculty login to assign teaching sections."
              action={
                <button
                  type="button"
                  className="aims-btn aims-btn--primary aims-btn--sm"
                  onClick={() => setCreateOpen(true)}
                >
                  Create Teacher Login
                </button>
              }
            />
          }
        />

        <Pagination
          page={safePage}
          pageCount={totalPages}
          onPageChange={setPage}
          totalItems={filteredTeachers.length}
          pageSize={PAGE_SIZE}
          itemLabel="teacher accounts"
        />
      </section>

      <section className="aims-surface" aria-labelledby="section-assignments-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="section-assignments-title" className="aims-surface-title">
              Section Assignments
            </h2>
            <p className="aims-surface-subtitle">
              Changing a teacher here immediately updates which sections appear in that teacher's
              portal.
            </p>
          </div>
        </div>

        <div className="aims-toolbar">
          <FormField label="Search Sections" htmlFor="section-search" className="aims-toolbar-field">
            <TextInput
              id="section-search"
              type="search"
              placeholder="Course code, title, section, or teacher"
              value={sectionSearch}
              onChange={(event) => setSectionSearch(event.target.value)}
            />
          </FormField>
        </div>

        <DataTable
          columns={sectionColumns}
          rows={filteredSections}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Sections Match"
              description="Clear the account search to see every course section."
            />
          }
        />
      </section>

      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          resetCreateForm();
        }}
        title="Create Teacher Login"
        subtitle="The teacher signs in with this email and password. Sections can be changed later."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCreateOpen(false);
                resetCreateForm();
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              form="create-teacher-form"
              loading={saving}
            >
              Create Teacher Login
            </Button>
          </>
        }
      >
        <form id="create-teacher-form" onSubmit={handleCreateTeacher}>
          <div className="aims-form-grid">
            <FormField label="Teacher Full Name" htmlFor="teacher-name" required>
              <TextInput
                id="teacher-name"
                type="text"
                placeholder="e.g. Dr. Sanaullah Khan"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </FormField>

            <FormField label="Login Email" htmlFor="teacher-email" required>
              <TextInput
                id="teacher-email"
                type="email"
                placeholder="e.g. sanaullah@cuiwah.edu.pk"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </FormField>

            <FormField label="Department" htmlFor="teacher-department">
              <SelectInput
                id="teacher-department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              >
                {departmentOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField
              label="Initial Password"
              htmlFor="teacher-password"
              required
              hint="Minimum 6 characters. The teacher can change it after signing in."
            >
              <TextInput
                id="teacher-password"
                type="text"
                placeholder="Min 6 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </FormField>
          </div>

          <fieldset className="aims-fieldset">
            <legend className="aims-field-label">
              Assign Sections (optional) — {selectedSectionIds.length} selected
            </legend>
            {sections.length === 0 ? (
              <p className="aims-cell-sub">No course sections exist yet. Sections can be assigned later.</p>
            ) : (
              <div className="aims-checkbox-grid">
                {sections.map((section) => {
                  const checked = selectedSectionIds.includes(section.id);
                  return (
                    <label
                      key={section.id}
                      className={`aims-checkbox-tile ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSectionCheckbox(section.id)}
                      />
                      <span className="aims-cell-stack">
                        <span className="aims-cell-strong">
                          {section.courseCode} · {section.sectionName}
                        </span>
                        <span className="aims-cell-sub">{section.courseTitle}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onClose={() => setPendingToggle(null)}
        onConfirm={handleToggleActive}
        title={pendingToggle?.isActive === false ? "Activate teacher" : "Deactivate teacher"}
        description={
          pendingToggle
            ? pendingToggle.isActive === false
              ? `${pendingToggle.name} will regain access to their assigned sections.`
              : `${pendingToggle.name} will be signed out and blocked from the Faculty Portal. Section assignments and records are preserved.`
            : ""
        }
        confirmLabel={pendingToggle?.isActive === false ? "Activate Account" : "Deactivate Account"}
        tone={pendingToggle?.isActive === false ? "primary" : "danger"}
        loading={saving}
      />

      <ResetPasswordModal
        account={pendingReset}
        onClose={() => setPendingReset(null)}
        onStoreUpdated={onStoreUpdated}
        onFeedback={setFeedback}
      />
    </div>
  );
}

export default AdminTeachers;
