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
  PageHeader,
  SelectInput,
  StatusBanner,
} from "../ui";
import { commitCsvImport, validateCsvImport } from "../../services/adminService";
import { formatDateTime } from "../../utils/academics";

const IMPORT_STEPS = [
  { id: "type", label: "Data Type" },
  { id: "file", label: "Provide CSV" },
  { id: "validate", label: "Validate Rows" },
  { id: "commit", label: "Commit Import" },
];

function CsvImport({ store, onStoreUpdated }) {
  const schemas = store.csvSchemas || {};
  const schemaKeys = Object.keys(schemas);
  const [dataType, setDataType] = useState(schemaKeys[0] || "students");
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [validationReport, setValidationReport] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const schema = schemas[dataType] || {
    label: dataType,
    requiredHeaders: [],
    sampleCsv: "",
  };

  const currentStep = useMemo(() => {
    if (validationReport) return validationReport.validCount > 0 ? 3 : 2;
    if (csvText.trim()) return 2;
    return 1;
  }, [validationReport, csvText]);

  const handleTypeChange = (nextType) => {
    setDataType(nextType);
    setFileName("");
    setCsvText("");
    setValidationReport(null);
    setFeedback(null);
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const content = String(loadEvent.target?.result || "");
      setCsvText(content);
      setValidationReport(null);
      setFeedback(null);
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setFileName(`sample_${dataType}.csv`);
    setCsvText(schema.sampleCsv || "");
    setValidationReport(null);
    setFeedback({
      type: "info",
      text: `Loaded the sample ${schema.label} CSV. Validate it to preview every row before importing.`,
    });
  };

  const handleDownloadSample = () => {
    const blob = new Blob([schema.sampleCsv || ""], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sample_${dataType}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleValidate = async () => {
    setFeedback(null);
    setValidating(true);
    const report = await validateCsvImport(dataType, csvText);
    setValidating(false);
    if (!report.ok) {
      setValidationReport(null);
      setFeedback({ type: "error", text: report.error });
      return;
    }
    setValidationReport(report);
    setFeedback({
      type: report.errorCount > 0 ? "warning" : "info",
      text: `Validation complete: ${report.validCount} valid row(s), ${report.errorCount} failed row(s).`,
    });
  };

  const handleConfirmImport = async () => {
    if (!validationReport) return;
    setImporting(true);
    const res = await commitCsvImport(
      dataType,
      fileName || `manual_${dataType}.csv`,
      validationReport.rows
    );
    setImporting(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onStoreUpdated(res.store);
    setValidationReport(null);
    setCsvText("");
    setFileName("");
    setConfirmOpen(false);
    setFeedback({
      type: "success",
      text: `Imported ${res.importedCount} ${schema.label} record(s) into the AIMS database${
        res.skippedCount > 0 ? ` (${res.skippedCount} invalid row(s) skipped)` : ""
      }.`,
    });
  };

  const validationColumns = [
    {
      key: "row",
      header: "Row",
      width: "70px",
      numeric: true,
      render: (row) => <span className="tabular-nums">{row.rowNumber}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={row.valid ? "safe" : "short"} dot>
          {row.valid ? "Valid" : "Failed"}
        </Badge>
      ),
    },
    {
      key: "data",
      header: "Data",
      render: (row) => (
        <span className="aims-cell-sub aims-clamp">{Object.values(row.raw).join(" · ")}</span>
      ),
    },
    {
      key: "notes",
      header: "Validation Notes",
      render: (row) => (
        <span className={row.valid ? "aims-cell-sub" : "aims-cell-error"}>
          {row.valid ? "Ready to import" : row.errors.join("; ")}
        </span>
      ),
    },
  ];

  const historyColumns = [
    {
      key: "type",
      header: "Data Type",
      render: (entry) => (
        <span className="aims-cell-strong">
          {schemas[entry.dataType]?.label || entry.dataType}
        </span>
      ),
    },
    {
      key: "file",
      header: "File",
      render: (entry) => <span className="mono aims-cell-sub">{entry.fileName}</span>,
    },
    {
      key: "saved",
      header: "Saved / Failed",
      align: "right",
      numeric: true,
      render: (entry) => (
        <div className="aims-cell-stack is-end">
          <Badge tone={entry.rowsFailed > 0 ? "warning" : "safe"}>
            {entry.rowsOk} saved
          </Badge>
          <span className="aims-cell-sub">{entry.rowsFailed} failed</span>
        </div>
      ),
    },
    {
      key: "by",
      header: "Imported By",
      render: (entry) => <span>{entry.importedBy}</span>,
    },
    {
      key: "time",
      header: "When",
      align: "right",
      render: (entry) => <span className="aims-cell-sub">{formatDateTime(entry.importedAt)}</span>,
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Data Import"
        description="Validate and commit official CSV exports for students, courses, sections, enrollments, and past results."
      />

      {feedback && (
        <StatusBanner
          tone={
            feedback.type === "error"
              ? "danger"
              : feedback.type === "warning"
                ? "warning"
                : feedback.type === "success"
                  ? "safe"
                  : "info"
          }
        >
          {feedback.text}
        </StatusBanner>
      )}

      <section className="aims-surface" aria-labelledby="import-workflow-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="import-workflow-title" className="aims-surface-title">
              Import Workflow
            </h2>
            <p className="aims-surface-subtitle">
              Nothing is written to the AIMS database until you review the validation report and confirm.
            </p>
          </div>
          <Badge tone="info">{schema.label}</Badge>
        </div>

        <ol className="aims-steps">
          {IMPORT_STEPS.map((step, index) => (
            <li
              key={step.id}
              className={`aims-step ${index < currentStep ? "is-done" : ""} ${
                index === currentStep ? "is-current" : ""
              }`.trim()}
            >
              <span className="aims-step-index">{index + 1}</span>
              <span className="aims-step-label">{step.label}</span>
            </li>
          ))}
        </ol>

        <div className="aims-form-grid">
          <FormField
            label="1. Data Type"
            htmlFor="import-data-type"
            hint="Choose the record type contained in the CSV."
          >
            <SelectInput
              id="import-data-type"
              value={dataType}
              onChange={(event) => handleTypeChange(event.target.value)}
            >
              {Object.entries(schemas).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="2. Upload CSV File"
            htmlFor="import-file"
            hint="Or paste the CSV contents directly below."
          >
            <input
              id="import-file"
              type="file"
              accept=".csv,text/csv"
              className="aims-file-input"
              onChange={handleFileUpload}
            />
          </FormField>

          <div className="aims-field is-actions">
            <div className="aims-row-actions">
              <button type="button" className="aims-btn aims-btn--secondary aims-btn--sm" onClick={handleLoadSample}>
                Load Sample
              </button>
              <button type="button" className="aims-btn aims-btn--secondary aims-btn--sm" onClick={handleDownloadSample}>
                Download Template
              </button>
            </div>
          </div>
        </div>

        <div className="aims-field">
          <label className="aims-field-label" htmlFor="import-csv-text">
            <span>3. CSV Contents</span>
          </label>
          <p className="aims-field-hint">
            Required columns: <span className="mono">{schema.requiredHeaders.join(", ")}</span>
          </p>
          <textarea
            id="import-csv-text"
            rows={6}
            className="aims-control aims-textarea mono"
            value={csvText}
            onChange={(event) => {
              setCsvText(event.target.value);
              setValidationReport(null);
            }}
            placeholder={schema.sampleCsv}
          />
        </div>

        <div className="aims-action-bar">
          <span className="aims-cell-sub">
            {fileName ? (
              <>
                Source file: <strong>{fileName}</strong>
              </>
            ) : (
              "Paste CSV content or choose a file to begin."
            )}
          </span>
          <div className="aims-row-actions">
            <Button
              variant="secondary"
              onClick={handleValidate}
              disabled={!csvText.trim()}
              loading={validating}
            >
              Validate CSV
            </Button>
            {validationReport && validationReport.validCount > 0 && (
              <Button variant="primary" onClick={() => setConfirmOpen(true)}>
                Import {validationReport.validCount} Valid Row(s)
              </Button>
            )}
          </div>
        </div>
      </section>

      {validationReport && (
        <section className="aims-surface" aria-labelledby="validation-report-title">
          <div className="aims-surface-header">
            <div>
              <h2 id="validation-report-title" className="aims-surface-title">
                Validation Report
              </h2>
              <p className="aims-surface-subtitle">
                Review every row before committing to the AIMS database.
              </p>
            </div>
            <Badge tone={validationReport.errorCount > 0 ? "warning" : "safe"}>
              {validationReport.errorCount > 0 ? "Some rows failed" : "All rows valid"}
            </Badge>
          </div>

          <MetricStrip columns={3} label="Validation totals">
            <MetricCell label="Rows Read" value={validationReport.rows.length} meta="Parsed CSV rows" />
            <MetricCell
              label="Valid Rows"
              value={validationReport.validCount}
              meta="Ready to import"
            />
            <MetricCell
              label="Failed Rows"
              value={validationReport.errorCount}
              meta="Will be skipped"
            />
          </MetricStrip>

          <DataTable
            columns={validationColumns}
            rows={validationReport.rows}
            rowKey="rowNumber"
            emptyState={
              <EmptyState
                title="No Rows Parsed"
                description="The uploaded CSV contained headers but no data rows."
              />
            }
          />
        </section>
      )}

      <section className="aims-surface" aria-labelledby="import-history-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="import-history-title" className="aims-surface-title">
              Import History
            </h2>
            <p className="aims-surface-subtitle">
              Recent CSV imports committed to the AIMS database.
            </p>
          </div>
        </div>

        <DataTable
          columns={historyColumns}
          rows={store.importHistory || []}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Imports Yet"
              description="Completed imports will appear here with the file name, administrator, and row counts."
            />
          }
        />
      </section>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmImport}
        title={`Import ${validationReport?.validCount || 0} row(s)`}
        description={`${schema.label} records will be written to the AIMS database from ${
          fileName || "pasted CSV content"
        }. Failed rows are skipped and can be corrected and re-imported later.`}
        confirmLabel="Confirm Import"
        loading={importing}
      />
    </div>
  );
}

export default CsvImport;
