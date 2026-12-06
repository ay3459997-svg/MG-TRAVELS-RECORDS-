declare global {
  interface Window {
    MGTravelsAndroid?: {
      saveExportFile?: (filename: string, mimeType: string, content: string) => void;
      printPage?: (jobName: string) => void;
    };
  }
}

export function printDocument(jobName = 'MG-TRAVELS-Document') {
  if (typeof window !== 'undefined' && window.MGTravelsAndroid?.printPage) {
    window.MGTravelsAndroid.printPage(jobName);
    return;
  }
  if (typeof window !== 'undefined') {
    window.print();
  }
}

function downloadTextFile(content: string, mimeType: string, filename: string) {
  if (typeof window !== 'undefined' && window.MGTravelsAndroid?.saveExportFile) {
    window.MGTravelsAndroid.saveExportFile(filename, mimeType, content);
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportToCSV(headers: string[], rows: Array<Array<string | number>>, filename: string) {
  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
  // UTF-8 BOM ensures Excel parses INR symbol cleanly
  downloadTextFile(
    '\uFEFF' + csvContent,
    'text/csv;charset=utf-8',
    filename.endsWith('.csv') ? filename : `${filename}.csv`
  );
}

function escapeXml(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportToExcel(
  sheetTitle: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string
) {
  const headerCells = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
    )
    .join('');

  const dataRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNum = typeof cell === 'number' && Number.isFinite(cell);
          return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1D4ED8" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${escapeXml(sheetTitle.slice(0, 30))}">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;

  downloadTextFile(
    xml,
    'application/vnd.ms-excel;charset=utf-8',
    filename.endsWith('.xls') ? filename : `${filename}.xls`
  );
}

export function exportJSONBackup(data: unknown, filename: string) {
  downloadTextFile(
    JSON.stringify(data, null, 2),
    'application/json;charset=utf-8',
    filename
  );
}
