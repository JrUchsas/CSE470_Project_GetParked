const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '""';
  let str = String(value).replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab) to prevent CSV injection
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

/**
 * Generates and downloads an Excel-compatible UTF-8 CSV file.
 */
export const downloadCsv = (filename, headers, rows) => {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
