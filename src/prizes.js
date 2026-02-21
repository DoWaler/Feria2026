export const PRIZES = [
  { id: 'abanico', name: 'Abanico', imageUrl: 'assets/images/abanico.png', imageKey: 'prize_abanico' },
  { id: 'cubata', name: 'Cubata', imageUrl: 'assets/images/cubata.png', imageKey: 'prize_cubata' },
  { id: 'montadito', name: 'Montadito', imageUrl: 'assets/images/montadito.png', imageKey: 'prize_montadito' },
  { id: 'perdizfrita', name: 'Perdiz frita', imageUrl: 'assets/images/perdizfrita.png', imageKey: 'prize_perdizfrita' },
  { id: 'rebujito', name: 'Rebujito', imageUrl: 'assets/images/rebujito.png', imageKey: 'prize_rebujito' },
  { id: 'zurrapa', name: 'Zurrapa', imageUrl: 'assets/images/zurrapa.png', imageKey: 'prize_zurrapa' },
];

export function getPrizeById(id) {
  if (!id) return null;
  return PRIZES.find((p) => p.id === id) ?? null;
}
