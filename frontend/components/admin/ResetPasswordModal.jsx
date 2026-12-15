import { useEffect, useState } from "react";
import { Button, FormField, Modal, TextInput } from "../ui";
import { resetAccountPassword } from "../../services/adminService";

function ResetPasswordModal({ account, onClose, onStoreUpdated, onFeedback }) {
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (account) {
      setNewPassword("");
      setError("");
      setSaving(false);
    }
  }, [account?.id]);

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (!account) return;
    if (newPassword.trim().length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    const res = await resetAccountPassword(account.id, newPassword.trim());
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onStoreUpdated(res.store);
    onFeedback({ type: "success", text: `Password updated for ${account.name}.` });
    onClose();
  };

  return (
    <Modal
      open={Boolean(account)}
      onClose={onClose}
      title="Reset Account Password"
      subtitle={account ? `${account.name} · ${account.email}` : undefined}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" form="reset-password-form" loading={saving}>
            Update Password
          </Button>
        </>
      }
    >
      <form id="reset-password-form" onSubmit={handleSubmit}>
        <FormField
          label="New Password"
          htmlFor="reset-password-input"
          required
          error={error}
          hint="Minimum 6 characters. Share the new password through a secure channel."
        >
          <TextInput
            id="reset-password-input"
            type="password"
            value={newPassword}
            onChange={(event) => {
              setNewPassword(event.target.value);
              setError("");
            }}
            autoComplete="new-password"
          />
        </FormField>
      </form>
    </Modal>
  );
}

export default ResetPasswordModal;
