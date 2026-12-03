export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function formatShortRupiah(amount: number): string {
  if (amount >= 1000 && amount % 1000 === 0) {
    return `Rp${amount / 1000}rb`;
  }
  return formatRupiah(amount);
}

export function formatTimeWIB(isoOrDisplay: string): string {
  const d = new Date(isoOrDisplay);
  if (Number.isNaN(d.getTime())) {
    return isoOrDisplay;
  }
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${mins} WIB`;
}

export function formatDateTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month} ${hours}:${mins}`;
}

export function formatIndonesianDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTimeWIB(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}, ${hours}:${mins} WIB`;
}

export function formatSessionLabel(
  sessionId: string,
  sessions?: Array<{ id: string; number: number }>
): string {
  const found = sessions?.find((s) => s.id === sessionId);
  if (found) return `Sesi #${found.number}`;
  const match = sessionId.match(/(\d+)$/);
  return match ? `Sesi #${match[1]}` : sessionId;
}
