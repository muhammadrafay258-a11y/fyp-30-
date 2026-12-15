function DataTable({
  columns,
  rows,
  rowKey,
  emptyState = null,
  selectedKey = null,
  stickyFirstColumn = false,
  className = "",
}) {
  if (!rows || rows.length === 0) {
    return emptyState;
  }

  return (
    <div className={`aims-table-wrap ${stickyFirstColumn ? "has-sticky-col" : ""} ${className}`.trim()}>
      <table className="aims-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={col.align === "right" ? "is-right" : col.align === "center" ? "is-center" : ""}
                style={col.width ? { width: col.width } : undefined}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const key = typeof rowKey === "function" ? rowKey(row, idx) : row[rowKey] ?? idx;
            const isSelected = selectedKey !== null && selectedKey === key;

            return (
              <tr key={key} className={isSelected ? "is-selected" : undefined}>
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={[
                      col.align === "right" ? "is-right" : col.align === "center" ? "is-center" : "",
                      col.numeric ? "tabular-nums" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {col.render ? col.render(row, idx) : row[col.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
