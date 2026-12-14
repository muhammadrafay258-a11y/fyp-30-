import { useState } from "react";
import { commitCsvImport, validateCsvImport } from "../../services/adminService";

function CsvImport({ store, onStoreUpdated }) {
  const schemas = store.csvSchemas || {};
  const schemaKeys = Object.keys(schemas);
  const [dataType, setDataType] = useState(schemaKeys[0] || "students");
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [validationReport, setValidationReport] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const schema = schemas[dataType] || {
    label: dataType,
    requiredHeaders: [],
    sampleCsv: "",
  };

  const handleTypeChange = (nextType) => {
    setDataType(nextType);
    setFileName("");
    setCsvText("");
    setValidationReport(null);
    setFeedback(null);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || "");
      setCsvText(content);
      setValidationReport(null);
      setFeedback(null);
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setFileName(`sample_${dataType}.csv`);
    setCsvText(schema.sampleCsv);
    setValidationReport(null);
    setFeedback({
      type: "info",
      text: `Loaded sample ${schema.label} CSV. Click "Validate CSV" to preview before importing.`,
    });
  };

  const handleDownloadSample = () => {
    const blob = new Blob([schema.sampleCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sample_${dataType}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleValidate = async () => {
    setFeedback(null);
    const report = await validateCsvImport(dataType, csvText);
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
    const res = await commitCsvImport(dataType, fileName, validationReport.rows);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onStoreUpdated(res.store);
    setValidationReport(null);
    setCsvText("");
    setFileName("");
    setFeedback({
      type: "success",
      text: `Imported ${res.importedCount} ${schema.label} record(s) into PostgreSQL${
        res.skippedCount > 0 ? ` (${res.skippedCount} invalid row(s) skipped)` : ""
      }.`,
    });
  };

  return (
    <div>
      {feedback && (
        <div className={`banner ${feedback.type}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Import University Data (CSV)</h2>
            <p>Upload official exports for students, courses, sections, enrollments, and past results.</p>
          </div>
          <div className="btn-group">
            <button type="button" className="btn-outline btn-sm" onClick={handleLoadSample}>
              Load Sample
            </button>
            <button type="button" className="btn-outline btn-sm" onClick={handleDownloadSample}>
              Download Template
            </button>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label>1. Data Type</label>
            <select value={dataType} onChange={(e) => handleTypeChange(e.target.value)}>
              {Object.entries(schemas).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label>2. Upload CSV File</label>
            <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} />
          </div>
        </div>

        <div className="field-group" style={{ marginBottom: "14px" }}>
          <label>
            CSV Preview (Columns: <code>{schema.requiredHeaders.join(", ")}</code>)
          </label>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setValidationReport(null);
            }}
            placeholder={schema.sampleCsv}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontFamily: "monospace",
              fontSize: "13px",
            }}
          />
        </div>

        <div className="btn-group">
          <button
            type="button"
            className="btn-primary"
            onClick={handleValidate}
            disabled={!csvText.trim()}
          >
            Validate CSV
          </button>

          {validationReport && validationReport.validCount > 0 && (
            <button
              type="button"
              className="btn-primary"
              style={{ background: "#16a34a", borderColor: "#16a34a" }}
              onClick={handleConfirmImport}
            >
              Confirm &amp; Import {validationReport.validCount} Row(s)
            </button>
          )}
        </div>
      </div>

      {validationReport && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Validation Report</h2>
              <p>Review each row before saving to PostgreSQL.</p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Status</th>
                  <th>Data</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {validationReport.rows.map((r) => (
                  <tr key={r.rowNumber}>
                    <td>{r.rowNumber}</td>
                    <td>
                      <span className={`badge ${r.valid ? "safe" : "short"}`}>
                        {r.valid ? "Valid" : "Failed"}
                      </span>
                    </td>
                    <td>{Object.values(r.raw).join(" · ")}</td>
                    <td>{r.valid ? "Ready" : r.errors.join("; ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Import History</h2>
            <p>Recent CSV imports committed to PostgreSQL.</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Data Type</th>
                <th>File Name</th>
                <th>Saved</th>
                <th>Failed</th>
                <th>By</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {(store.importHistory || []).map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.dataType}</td>
                  <td>{entry.fileName}</td>
                  <td>{entry.rowsOk}</td>
                  <td>{entry.rowsFailed}</td>
                  <td>{entry.importedBy}</td>
                  <td>{new Date(entry.importedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default CsvImport;
