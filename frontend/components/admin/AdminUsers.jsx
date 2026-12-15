import { useMemo, useState } from "react";
import {
  Badge,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FormField,
  MetricCell,
  MetricStrip,
  PageHeader,
  Pagination,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";
import { toggleUserActiveStatus } from "../../services/adminService";
import { useAimsSession } from "../../services/authSession";
import { formatDateLabel } from "../../utils/academics";
import ResetPasswordModal from "./ResetPasswordModal";

const PAGE_SIZE = 10;

const ROLE_TONE = {
  admin: "warning",
  teacher: "info",
  student: "neutral",
};

const ROLE_LABEL = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
};

function AdminUsers({ store, onStoreUpdated }) {
  const { user: sessionUser } = useAimsSession();
  const users = store.users || [];

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState(null);

  const [pendingToggle, setPendingToggle] = useState(null);
  const [pendingReset, setPendingReset] = useState(null);
  const [saving, setSaving] = useState(false);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((account) => {
      if (roleFilter !== "all" && account.role !== roleFilter) return false;
      if (statusFilter === "active" && account.isActive === false) return false;
      if (statusFilter === "inactive" && account.isActive !== false) return false;
      if (query) {
        const matches =
          account.name.toLowerCase().includes(query) ||
          account.email.toLowerCase().includes(query) ||
          String(account.regNo || "").toLowerCase().includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const counts = useMemo(
    () => ({
      all: users.length,
      admin: users.filter((account) => account.role === "admin").length,
      teacher: users.filter((account) => account.role === "teacher").length,
      student: users.filter((account) => account.role === "student").length,
      inactive: users.filter((account) => account.isActive === false).length,
    }),
    [users]
  );

  const isSelf = (account) =>
    Boolean(sessionUser?.email) &&
    String(account.email || "").toLowerCase() === String(sessionUser.email).toLowerCase();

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

  const columns = [
    {
      key: "user",
      header: "User",
      render: (account) => (
        <div className="aims-cell-stack">
          <div className="aims-cell-inline">
            <span className="aims-cell-strong">{account.name}</span>
            {isSelf(account) && <Badge tone="info">You</Badge>}
          </div>
          <span className="aims-cell-sub">{account.email}</span>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (account) => (
        <Badge tone={ROLE_TONE[account.role] || "neutral"}>
          {ROLE_LABEL[account.role] || account.role}
        </Badge>
      ),
    },
    {
      key: "identifier",
      header: "Identifier",
      render: (account) => (
        <span className={account.regNo ? "mono aims-cell-sub" : "aims-cell-sub"}>
          {account.regNo || "—"}
        </span>
      ),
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
      key: "created",
      header: "Created",
      render: (account) => (
        <span className="aims-cell-sub">
          {account.createdAt ? formatDateLabel(account.createdAt.slice(0, 10)) : "—"}
        </span>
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
            onClick={() => {
              setPendingReset(account);
              setNewPassword("");
              setResetError("");
            }}
          >
            Reset Password
          </button>
          <button
            type="button"
            className={`aims-btn aims-btn--sm ${
              account.isActive === false ? "aims-btn--secondary" : "aims-btn--danger"
            }`}
            onClick={() => setPendingToggle(account)}
            disabled={isSelf(account)}
            title={isSelf(account) ? "You cannot deactivate your own signed-in account" : undefined}
          >
            {account.isActive === false ? "Activate" : "Deactivate"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Users &amp; Roles"
        description="Review every AIMS account, role assignment, sign-in status, and credential action."
      />

      {feedback && (
        <StatusBanner tone={feedback.type === "error" ? "danger" : "safe"}>
          {feedback.text}
        </StatusBanner>
      )}

      <MetricStrip label="Account summary">
        <MetricCell label="Total Accounts" value={counts.all} meta="All AIMS roles" />
        <MetricCell
          label="Students"
          value={counts.student}
          meta="Linked student records"
        />
        <MetricCell label="Teachers" value={counts.teacher} meta="Faculty sign-in accounts" />
        <MetricCell
          label="Inactive"
          value={counts.inactive}
          meta={`${counts.admin} administrator account${counts.admin === 1 ? "" : "s"}`}
        />
      </MetricStrip>

      <section className="aims-surface" aria-labelledby="admin-users-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="admin-users-title" className="aims-surface-title">
              Account Directory
            </h2>
            <p className="aims-surface-subtitle">
              Deactivating an account blocks sign-in without deleting academic records.
            </p>
          </div>
        </div>

        <div className="aims-toolbar">
          <FormField label="Search Accounts" htmlFor="user-search" className="aims-toolbar-field">
            <TextInput
              id="user-search"
              type="search"
              placeholder="Name, email, or registration no."
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
              }}
            />
          </FormField>

          <div className="aims-toolbar-field">
            <span className="aims-field-label">Role</span>
            <div className="aims-pill-group" role="group" aria-label="Filter by role">
              {[
                { id: "all", label: `All (${counts.all})` },
                { id: "admin", label: `Admins (${counts.admin})` },
                { id: "teacher", label: `Teachers (${counts.teacher})` },
                { id: "student", label: `Students (${counts.student})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={`aims-filter-pill ${roleFilter === pill.id ? "is-active" : ""}`}
                  aria-pressed={roleFilter === pill.id}
                  onClick={() => {
                    setRoleFilter(pill.id);
                    setPage(1);
                  }}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <FormField label="Status" htmlFor="user-status" className="aims-toolbar-field is-compact">
            <SelectInput
              id="user-status"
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
          columns={columns}
          rows={visibleUsers}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Accounts Match"
              description="Adjust the search, role, or status filter to find an account."
            />
          }
        />

        <Pagination
          page={safePage}
          pageCount={totalPages}
          onPageChange={setPage}
          totalItems={filteredUsers.length}
          pageSize={PAGE_SIZE}
          itemLabel="accounts"
        />
      </section>

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onClose={() => setPendingToggle(null)}
        onConfirm={handleToggleActive}
        title={pendingToggle?.isActive === false ? "Activate account" : "Deactivate account"}
        description={
          pendingToggle
            ? pendingToggle.isActive === false
              ? `${pendingToggle.name} will be able to sign in to AIMS again with their existing role.`
              : `${pendingToggle.name} will be signed out and blocked from signing in. Academic records are preserved.`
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

export default AdminUsers;
