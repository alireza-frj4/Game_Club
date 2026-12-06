import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { crc32, createDeflateRaw } from 'node:zlib';
import { languages, translate } from './public/languages.mjs';

const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const sheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const packageRelationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
const documentRelationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const contents = sheets => `${xml}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

const styles = ({ excelDate, font }) => `${xml}
<styleSheet xmlns="${sheetNamespace}">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="${excelDate}"/></numFmts>
  <fonts count="2">
    <font><sz val="13"/><color rgb="FF202638"/><name val="${font}"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="${font}"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF303650"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1">
      <alignment vertical="center"/>
    </xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center"/>
    </xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" readingOrder="1"/>
    </xf>
    <xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" readingOrder="1"/>
    </xf>
    <xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" readingOrder="1"/>
    </xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const escapeText = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const columnName = index => String.fromCharCode(65 + index);
const textCell = (address, value, style = 0) =>
  `<c r="${address}" s="${style}" t="inlineStr"><is><t>${escapeText(value)}</t></is></c>`;
const numberCell = (address, value, style = 0) => `<c r="${address}" s="${style}"><v>${value}</v></c>`;

function* reportSheet(columns, count, rows, { direction }) {
  const range = `A1:${columnName(columns.length - 1)}${count + 1}`;
  const widths = columns.map((col, index) => `<col min="${index + 1}" max="${index + 1}" width="${col.width}" customWidth="1"/>`).join('');
  const headings = columns.map((col, index) => textCell(`${columnName(index)}1`, col.title, 1)).join('');
  yield `${xml}<worksheet xmlns="${sheetNamespace}">
    <dimension ref="${range}"/>
    <sheetViews><sheetView workbookViewId="0" rightToLeft="${direction === 'rtl' ? '1' : '0'}">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      <selection pane="bottomLeft" activeCell="A2" sqref="A2"/>
    </sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="19"/>
    <cols>${widths}</cols><sheetData><row r="1" ht="25" customHeight="1">${headings}</row>`;
  let index = 2;
  const batch = [];
  for (const row of rows) {
    const cells = columns.map((column, columnIndex) => {
      const address = `${columnName(columnIndex)}${index}`;
      const value = column.value(row);
      if (column.format === 'date') {
        const serial = 25_569 + Math.floor(value / 1_000) / 86_400;
        return numberCell(address, serial, 2);
      }
      if (column.format === 'decimalAmount') return numberCell(address, value, 4);
      if (typeof value === 'number') return numberCell(address, value, column.format === 'amount' ? 3 : 0);
      return textCell(address, value);
    }).join('');
    batch.push(`<row r="${index}">${cells}</row>`);
    index++;
    if (batch.length === 128) {
      yield batch.join('');
      batch.length = 0;
    }
  }
  yield `${batch.join('')}</sheetData>${count ? `<autoFilter ref="${range}"/>` : ''}</worksheet>`;
}

// XLSX uses ZIP. Data descriptors let the worksheet stream without holding all rows in memory.
async function* zip(files) {
  const directory = [];
  let offset = 0;
  for (const [path, content] of files) {
    const name = Buffer.from(path);
    const start = offset;
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    yield local;
    offset += local.length;

    let crc = 0;
    let plainSize = 0;
    let compressedSize = 0;
    function* measured() {
      for (const text of content) {
        const bytes = Buffer.from(text);
        crc = crc32(bytes, crc);
        plainSize += bytes.length;
        yield bytes;
      }
    }
    const input = Readable.from(measured());
    const compressor = createDeflateRaw({ level: 3 });
    input.on('error', error => compressor.destroy(error));
    input.pipe(compressor);
    try {
      for await (const chunk of compressor) {
        compressedSize += chunk.length;
        yield chunk;
      }
    } finally {
      input.destroy();
      compressor.destroy();
    }

    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(0x08074b50, 0);
    descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(compressedSize, 8);
    descriptor.writeUInt32LE(plainSize, 12);
    yield descriptor;
    offset += compressedSize + descriptor.length;

    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressedSize, 20);
    central.writeUInt32LE(plainSize, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(start, 42);
    name.copy(central, 46);
    directory.push(central);
  }
  const directorySize = directory.reduce((size, entry) => size + entry.length, 0);
  yield* directory;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(directory.length, 8);
  end.writeUInt16LE(directory.length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  yield end;
}

export async function sendWorkbook(response, sheets, language) {
  const configuration = languages[language];
  const files = [
    ['[Content_Types].xml', [contents(sheets)]],
    ['_rels/.rels', [`${xml}<Relationships xmlns="${packageRelationships}">
      <Relationship Id="rId1" Type="${documentRelationships}/officeDocument" Target="xl/workbook.xml"/>
    </Relationships>`]],
    ['xl/workbook.xml', [`${xml}<workbook xmlns="${sheetNamespace}" xmlns:r="${documentRelationships}">
      <bookViews><workbookView/></bookViews><sheets>${sheets.map((sheet, index) =>
        `<sheet name="${translate(language, sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets>
    </workbook>`]],
    ['xl/_rels/workbook.xml.rels', [`${xml}<Relationships xmlns="${packageRelationships}">
      ${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${documentRelationships}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}
      <Relationship Id="rIdStyles" Type="${documentRelationships}/styles" Target="styles.xml"/>
    </Relationships>`]],
    ['xl/styles.xml', [styles(configuration)]],
    ...sheets.map(({ columns, count, rows }, index) => [`xl/worksheets/sheet${index + 1}.xml`, reportSheet(columns, count, rows, configuration)])
  ];
  response.writeHead(200, {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="game-net-report.xlsx"'
  });
  try {
    await pipeline(Readable.from(zip(files)), response);
  } catch (error) {
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error;
  }
}
