'use strict';

// Small OOXML export for the five-column RAB table; all files stay in the browser.
globalThis.RabExcel = (() => {
  const xml = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const encoder = new TextEncoder();
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function zip(files) {
    const parts = [], central = [];
    let offset = 0, centralSize = 0;
    for (const [name, content] of Object.entries(files)) {
      const filename = encoder.encode(name), bytes = encoder.encode(content), crc = crc32(bytes);
      const local = new Uint8Array(30 + filename.length), view = new DataView(local.buffer);
      view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true);
      view.setUint16(12, 33, true); view.setUint32(14, crc, true);
      view.setUint32(18, bytes.length, true); view.setUint32(22, bytes.length, true);
      view.setUint16(26, filename.length, true); local.set(filename, 30);
      parts.push(local, bytes);
      const entry = new Uint8Array(46 + filename.length), dir = new DataView(entry.buffer);
      dir.setUint32(0, 0x02014b50, true); dir.setUint16(4, 20, true); dir.setUint16(6, 20, true);
      dir.setUint16(14, 33, true); dir.setUint32(16, crc, true);
      dir.setUint32(20, bytes.length, true); dir.setUint32(24, bytes.length, true);
      dir.setUint16(28, filename.length, true); dir.setUint32(42, offset, true); entry.set(filename, 46);
      central.push(entry); centralSize += entry.length; offset += local.length + bytes.length;
    }
    const end = new Uint8Array(22), view = new DataView(end.buffer), count = central.length;
    view.setUint32(0, 0x06054b50, true); view.setUint16(8, count, true); view.setUint16(10, count, true);
    view.setUint32(12, centralSize, true); view.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const textCell = (ref, value, style) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
  const numberCell = (ref, value, style, formula = '') => `<c r="${ref}" s="${style}">${formula ? `<f>${formula}</f>` : ''}<v>${value}</v></c>`;
  function prepare(rows) {
    if (!rows.length || rows.some(row => row.missing || !Number.isSafeInteger(row.n) || !Number.isSafeInteger(row.rate) || row.n <= 0 || row.rate <= 0 || !Number.isSafeInteger(row.n * row.rate))) throw new Error('RAB belum lengkap.');
    if (!Number.isSafeInteger(rows.reduce((sum,row) => sum + row.n * row.rate, 0))) throw new Error('RAB belum lengkap.');
    const lines = [];
    function add(description, n, rate, unit) { lines.push({description:`- ${description}`, n, rate, unit, total:n * rate}); }
    for (const row of rows) {
      if (row.hotel) {
        const {participants, shared, nights} = row.hotel;
        const name = row.title.replace(/^Hotel /, 'Uang Penginapan ');
        const solo = participants - shared;
        if (solo) add(`${name} [${solo} ORG x ${nights} HR x 1 FREK]${shared ? ' (sekamar sendiri)' : ''}`, solo * nights, row.rate, 'OHF');
        if (shared) add(`${name} [${shared} ORG x ${nights} HR x 1 FREK] (sekamar berdua)`, shared / 2 * nights, row.rate, 'OHF');
      } else if (row.daily) {
        const {people, days} = row.daily;
        add(`Uang Harian [${people} ORG x ${days} HR x 1 FREK]${row.meta ? ` (${row.meta})` : ''}`, row.n, row.rate, 'OHF');
      } else {
        const units = row.units.replace(/orang/g, 'ORG').replace(/kali|perjalanan/g, 'FREK').replace(/tiket PP/g, 'FREK PP').replace(/×/g, 'x');
        add(`${row.title} [${units}]`, row.n, row.rate, 'OF');
      }
    }
    return lines;
  }
  function printTable(title, rows) {
    const lines = prepare(rows), total = lines.reduce((sum, line) => sum + line.total, 0);
    const rupiah = n => `Rp ${n.toLocaleString('id-ID', {maximumFractionDigits:2})}`;
    return `<table class="print-rab-table"><colgroup><col class="print-description"><col class="print-volume"><col class="print-unit"><col class="print-money"><col class="print-money"></colgroup><thead><tr><th colspan="4">${xml(`>> ${title}`)}</th><th>${rupiah(total)}</th></tr></thead><tbody>${lines.map(line => `<tr><td>${xml(line.description)}</td><td>${line.n}</td><td>${line.unit}</td><td>${rupiah(line.rate)}</td><td>${rupiah(line.total)}</td></tr>`).join('')}</tbody></table>`;
  }
  function clipboard(title, rows) {
    const lines = prepare(rows), total = lines.reduce((sum, line) => sum + line.total, 0);
    const rupiah = n => `Rp ${n.toLocaleString('id-ID')}`;
    const border = 'border:1px solid #000;padding:4px 5px;font:10pt Arial,sans-serif;vertical-align:middle;';
    const moneyStyle = `${border}text-align:right;white-space:nowrap;`;
    const yellow = `${border}background:#ffff00;font-weight:bold;`;
    const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><body><table border="1" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;width:100%;font:10pt Arial,sans-serif;color:#000"><colgroup><col width="57%"><col width="7%"><col width="10%"><col width="13%"><col width="13%"></colgroup><thead><tr><th colspan="4" style="${yellow}text-align:left">${xml(`>> ${title}`)}</th><th style="${yellow}text-align:right">${rupiah(total)}</th></tr></thead><tbody>${lines.map(line => `<tr><td style="${border}">${xml(line.description)}</td><td x:num style="${border}text-align:center;mso-number-format:0">${line.n}</td><td style="${border}text-align:center">${xml(line.unit)}</td><td style="${moneyStyle}">${rupiah(line.rate)}</td><td style="${moneyStyle}">${rupiah(line.total)}</td></tr>`).join('')}</tbody></table></body></html>`;
    const plain = [`>> ${title}\t\t\t\t${total}`, ...lines.map(line => [line.description,line.n,line.unit,line.rate,line.total].join('\t'))].join('\n');
    return {html, plain};
  }
  function create(title, rows) {
    const lines = prepare(rows);
    const total = lines.reduce((sum, row) => sum + row.total, 0);
    let sheetRows = `<row r="1" ht="30" customHeight="1">${textCell('A1', `>> ${title}`, 1)}<c r="B1" s="1"/><c r="C1" s="1"/><c r="D1" s="1"/>${numberCell('E1', total, 2, `SUM(E2:E${lines.length + 1})`)}</row>`;
    lines.forEach((row, i) => {
      const r = i + 2;
      const height = Math.max(21, Math.ceil(row.description.length / 70) * 15);
      sheetRows += `<row r="${r}" ht="${height}" customHeight="1">${textCell(`A${r}`, row.description, 3)}${numberCell(`B${r}`, row.n, 4)}${textCell(`C${r}`, row.unit, 4)}${numberCell(`D${r}`, row.rate, 5)}${numberCell(`E${r}`, row.total, 5, `B${r}*D${r}`)}</row>`;
    });
    const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const styles = `<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="RAB" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
      'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml':styles,
      'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:E${lines.length + 1}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="21"/><cols><col min="1" max="1" width="78" customWidth="1"/><col min="2" max="2" width="8" customWidth="1"/><col min="3" max="3" width="16" customWidth="1"/><col min="4" max="5" width="21" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><mergeCells count="1"><mergeCell ref="A1:D1"/></mergeCells><pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`
    });
  }
  return {create, prepare, printTable, clipboard};
})();
