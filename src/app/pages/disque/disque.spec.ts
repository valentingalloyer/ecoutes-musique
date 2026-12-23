import { couper } from './disque';

describe('couper', () => {
  it('garde un nom qui tient et coupe les autres, majuscules plus larges', () => {
    expect(couper('Lettre en hiver', 97)).toBe('Lettre en hiver');
    expect(couper('Les Libellules Obliques', 97)).toBe('Les Libellules…');
    expect(couper('LETTRE EN HIVER', 97)).toBe('LETTRE EN H…');
    expect(couper('', 97)).toBe('');
  });
});
