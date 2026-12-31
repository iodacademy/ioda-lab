/**
 * Fungsi pembulatan yang sesuai dengan perilaku Excel pada workbook
 * Data Acuan Simulator Payroll v6.1:
 *   - ROUND(value, 0) -> half away from zero (berbeda dengan Math.round untuk negatif .5).
 *   - ROUNDDOWN(value / 1000, 0) * 1000 -> truncasi menuju nol ke kelipatan 1.000.
 *   - PKP: MAX(0, ROUNDDOWN((neto - ptkp) / 1000, 0) * 1000).
 */

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Nilai ${label} harus bilangan hingga: ${String(value)}`);
  }
}

/**
 * Membulatkan angka ke bilangan bulat terdekat dengan aturan Excel ROUND(x, 0)
 * (setengah dibulatkan menjauh dari nol). Menghindari hasil -0.
 */
export function roundHalfAwayFromZero(value: number): number {
  assertFinite(value, "pembulatan");
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * Math.floor(Math.abs(value) + 0.5);
  return rounded === 0 ? 0 : rounded;
}

/**
 * Membulatkan angka menuju nol ke kelipatan 1.000 penuh.
 * Setara dengan Excel ROUNDDOWN(value / 1000, 0) * 1000.
 */
export function floorToThousand(value: number): number {
  assertFinite(value, "pembulatan ribuan");
  const truncated = Math.trunc(value / 1000) * 1000;
  return truncated === 0 ? 0 : truncated;
}

/**
 * Menghitung PKP yang dibulatkan ke bawah ke ribuan penuh dan minimal 0.
 * Setara dengan Excel MAX(0, ROUNDDOWN((neto - ptkp) / 1000, 0) * 1000).
 */
export function roundPkp(rawPkp: number): number {
  assertFinite(rawPkp, "PKP");
  if (rawPkp <= 0) {
    return 0;
  }
  return floorToThousand(rawPkp);
}
