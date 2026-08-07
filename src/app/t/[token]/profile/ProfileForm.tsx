'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const field = 'w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none';
const label = 'mb-1 block text-sm font-medium text-slate-700';

export default function ProfileForm({
  token,
  defaultEmail,
}: {
  token: string;
  defaultEmail: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch(`/api/candidate/${token}/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: 'Gagal menyimpan data.' }));
      setError(body.message ?? 'Gagal menyimpan data.');
      setSaving(false);
      return;
    }
    router.push(`/t/${token}`);
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-lg border border-slate-200 bg-white p-6">
      <div>
        <label className={label} htmlFor="fullName">Nama lengkap *</label>
        <input id="fullName" name="fullName" required className={field} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="email">Email *</label>
          <input id="email" name="email" type="email" required defaultValue={defaultEmail} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="phone">No. HP / WhatsApp *</label>
          <input id="phone" name="phone" required className={field} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="birthDate">Tanggal lahir *</label>
          <input id="birthDate" name="birthDate" type="date" required className={field} />
        </div>
        <div>
          <label className={label} htmlFor="gender">Jenis kelamin *</label>
          <select id="gender" name="gender" required defaultValue="" className={field}>
            <option value="" disabled>Pilih…</option>
            <option value="MALE">Laki-laki</option>
            <option value="FEMALE">Perempuan</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="lastEducation">Pendidikan terakhir</label>
          <input id="lastEducation" name="lastEducation" className={field} />
        </div>
        <div>
          <label className={label} htmlFor="major">Jurusan</label>
          <input id="major" name="major" className={field} />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="positionApplied">Posisi yang dilamar</label>
        <input id="positionApplied" name="positionApplied" className={field} />
      </div>

      <div>
        <label className={label} htmlFor="address">Alamat domisili</label>
        <textarea id="address" name="address" rows={3} className={field} />
      </div>

      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60"
      >
        {saving ? 'Menyimpan…' : 'Simpan & lanjut'}
      </button>
    </form>
  );
}
