/**
 * Evaluator rumus penentuan No Profil DISC.
 *
 * Menggantikan 40 rumus IF pada lembar kerja HRD, mis.
 *   IF(AND(D>0;I<=0;S<=0;C>0;C>=D)=TRUE;1;0)
 * menjadi data terstruktur:
 *   { signs: { D: ">0", I: "<=0", S: "<=0", C: ">0" }, order: [["C","D"]] }
 *
 * Rumus TIDAK dieksekusi sebagai string — tidak ada eval/Function di sini.
 * Perbandingan `order` selalu bermakna "kiri >= kanan", persis seperti
 * rumus aslinya yang hanya memakai operator >=.
 */

export type Sign = '>0' | '<=0';

export type RuleExpression = {
  signs: Record<string, Sign>;
  /** Pasangan [kiri, kanan] yang berarti kiri >= kanan. */
  order: Array<[string, string]>;
};

export type ParsedRule = { ruleNumber: number; expression: RuleExpression };

export class ProfileRuleError extends Error {}

/** Memvalidasi bentuk rumus dari database/JSON sebelum dipakai. */
export function parseRuleExpression(raw: unknown, ruleNumber: number): RuleExpression {
  if (typeof raw !== 'object' || raw === null) {
    throw new ProfileRuleError(`Rumus profil ${ruleNumber}: bukan object.`);
  }
  const obj = raw as { signs?: unknown; order?: unknown };

  if (typeof obj.signs !== 'object' || obj.signs === null) {
    throw new ProfileRuleError(`Rumus profil ${ruleNumber}: "signs" wajib ada.`);
  }
  const signs: Record<string, Sign> = {};
  for (const [dim, value] of Object.entries(obj.signs as Record<string, unknown>)) {
    if (value !== '>0' && value !== '<=0') {
      throw new ProfileRuleError(
        `Rumus profil ${ruleNumber}: tanda "${String(value)}" untuk ${dim} tidak dikenali (harus ">0" atau "<=0").`,
      );
    }
    signs[dim] = value;
  }

  const order: Array<[string, string]> = [];
  if (obj.order !== undefined) {
    if (!Array.isArray(obj.order)) {
      throw new ProfileRuleError(`Rumus profil ${ruleNumber}: "order" harus array.`);
    }
    for (const pair of obj.order) {
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some((p) => typeof p !== 'string')) {
        throw new ProfileRuleError(
          `Rumus profil ${ruleNumber}: setiap elemen "order" harus pasangan [kiri, kanan].`,
        );
      }
      order.push([pair[0] as string, pair[1] as string]);
    }
  }

  return { signs, order };
}

export type RuleMatch = {
  /** Nomor kolom pertama yang bernilai 1. Null kalau tidak ada yang cocok. */
  ruleNumber: number | null;
  /** Nilai tiap kolom (1/0), untuk ditampilkan sebagai audit trail. */
  columns: Array<{ ruleNumber: number; value: 0 | 1 }>;
};

/**
 * Menjalankan seluruh rumus terhadap satu set skor standar dan mengembalikan
 * nomor kolom pertama yang bernilai 1 — persis cara HRD membaca lembar kerjanya.
 */
export function evaluateProfileRules(
  scores: Record<string, number | null>,
  rules: ParsedRule[],
): RuleMatch {
  const columns: Array<{ ruleNumber: number; value: 0 | 1 }> = [];
  let first: number | null = null;

  const ordered = [...rules].sort((a, b) => a.ruleNumber - b.ruleNumber);

  for (const rule of ordered) {
    const value = matches(scores, rule.expression) ? 1 : 0;
    columns.push({ ruleNumber: rule.ruleNumber, value });
    if (value === 1 && first === null) first = rule.ruleNumber;
  }

  return { ruleNumber: first, columns };
}

function matches(scores: Record<string, number | null>, expr: RuleExpression): boolean {
  for (const [dim, sign] of Object.entries(expr.signs)) {
    const value = scores[dim];
    // Skor standar yang belum tersedia membuat rumus tidak bisa dievaluasi.
    if (value === null || value === undefined) return false;
    if (sign === '>0' ? !(value > 0) : !(value <= 0)) return false;
  }

  for (const [left, right] of expr.order) {
    const a = scores[left];
    const b = scores[right];
    if (a === null || a === undefined || b === null || b === undefined) return false;
    if (!(a >= b)) return false;
  }

  return true;
}
