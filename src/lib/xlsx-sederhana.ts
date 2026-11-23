import { deflateRawSync } from 'node:zlib';

/**
 * Penulis berkas .xlsx kecil TANPA pustaka (23 November 2026, laporan lama proses).
 *
 * Kenapa tidak pakai exceljs/xlsx: setiap pustaka ikut dikemas ke function Vercel
 * dan memotong kredit (lihat CLAUDE.md "Biaya ikut jumlah push"). Yang dibutuhkan
 * di sini sedikit: teks, angka, tanggal, rumus (dengan hasil tersimpan), kepala
 * kolom tebal yang menempel, lebar kolom, dan saringan. Format berkasnya = zip
 * berisi beberapa XML (Office Open XML); zip-nya disusun sendiri dengan zlib.
 *
 * Server saja (memakai node:zlib).
 */

export type SelXlsx =
  | string
  | number
  | null
  | { tanggal: Date }
  /** Rumus TANPA "=" di depan. `hasil` disimpan supaya pembaca yang tidak menghitung (pratinjau) tetap melihat angka. */
  | { rumus: string; hasil: number | string | null };

export type SheetXlsx = {
  nama: string;
  kolom: { judul: string; lebar: number; format?: 'tanggal' | 'angka' }[];
  baris: SelXlsx[][];
  /** Kepala tebal, menempel, dan bersaring. Bawaan true. */
  tabel?: boolean;
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

function hurufKolom(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Nomor seri tanggal Excel (1900), menurut jam WIB supaya tanggal tidak mundur sehari. */
function seriTanggal(d: Date): number {
  return (d.getTime() + 7 * 3_600_000) / 86_400_000 + 25569;
}

// Gaya: 0 biasa · 1 kepala tebal putih berlatar hijau · 2 tanggal · 3 angka bulat · 4 teks tebal
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="3"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17703C"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function sheetXml(s: SheetXlsx): string {
  const tabel = s.tabel !== false;
  const semua: SelXlsx[][] = [s.kolom.map((k) => k.judul), ...s.baris];
  const rows = semua
    .map((baris, r) => {
      const sel = baris
        .map((v, c) => {
          const ref = `${hurufKolom(c)}${r + 1}`;
          const kepala = tabel && r === 0;
          const fmt = s.kolom[c]?.format;
          const gaya = kepala ? 1 : !tabel && c === 0 ? 4 : fmt === 'tanggal' ? 2 : fmt === 'angka' ? 3 : 0;
          const st = gaya ? ` s="${gaya}"` : '';
          if (v === null || v === '') return '';
          if (typeof v === 'number') return Number.isFinite(v) ? `<c r="${ref}"${st}><v>${v}</v></c>` : '';
          if (typeof v === 'string') return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
          if ('tanggal' in v) return `<c r="${ref}"${st}><v>${seriTanggal(v.tanggal)}</v></c>`;
          const h = v.hasil;
          if (typeof h === 'number') return `<c r="${ref}"${st}><f>${esc(v.rumus)}</f><v>${h}</v></c>`;
          return `<c r="${ref}"${st} t="str"><f>${esc(v.rumus)}</f><v>${esc(h ?? '')}</v></c>`;
        })
        .join('');
      return `<row r="${r + 1}"${tabel && r === 0 ? ' ht="30" customHeight="1"' : ''}>${sel}</row>`;
    })
    .join('');
  const cols = s.kolom.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k.lebar}" customWidth="1"/>`).join('');
  const akhir = `${hurufKolom(s.kolom.length - 1)}${semua.length}`;
  const beku = tabel ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0">${beku}</sheetView></sheetViews>
<cols>${cols}</cols><sheetData>${rows}</sheetData>${tabel && semua.length > 1 ? `<autoFilter ref="A1:${akhir}"/>` : ''}</worksheet>`;
}

// ---------- zip (metode deflate) ----------
const TABEL_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABEL_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zip(berkas: { nama: string; isi: string }[]): Buffer {
  const lokal: Buffer[] = [];
  const pusat: Buffer[] = [];
  let ofs = 0;
  for (const f of berkas) {
    const data = Buffer.from(f.isi, 'utf8');
    const pack = deflateRawSync(data);
    const nama = Buffer.from(f.nama, 'utf8');
    const crc = crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(0, 10); h.writeUInt32LE(crc, 14); h.writeUInt32LE(pack.length, 18); h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(nama.length, 26); h.writeUInt16LE(0, 28);
    lokal.push(h, nama, pack);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(0, 12); c.writeUInt32LE(crc, 16); c.writeUInt32LE(pack.length, 20); c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(nama.length, 28); c.writeUInt32LE(ofs, 42);
    pusat.push(c, nama);
    ofs += h.length + nama.length + pack.length;
  }
  const cd = Buffer.concat(pusat);
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(berkas.length, 8); e.writeUInt16LE(berkas.length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(ofs, 16);
  return Buffer.concat([...lokal, cd, e]);
}

export function buatXlsx(sheets: SheetXlsx[]): Buffer {
  const daftar = sheets.map((s, i) => `<sheet name="${esc(s.nama.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
  const relSheet = sheets
    .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
    .join('');
  return zip([
    {
      nama: '[Content_Types].xml',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join('')}</Types>`,
    },
    {
      nama: '_rels/.rels',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      nama: 'xl/workbook.xml',
      // fullCalcOnLoad: Excel menghitung ulang seluruh rumus saat berkas dibuka.
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${daftar}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    },
    {
      nama: 'xl/_rels/workbook.xml.rels',
      isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relSheet}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { nama: 'xl/styles.xml', isi: STYLES },
    ...sheets.map((s, i) => ({ nama: `xl/worksheets/sheet${i + 1}.xml`, isi: sheetXml(s) })),
  ]);
}
