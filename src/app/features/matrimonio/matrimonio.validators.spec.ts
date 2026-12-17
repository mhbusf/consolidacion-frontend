import { FormControl } from '@angular/forms';
import {
  enteroMatrimonio,
  MAX_MONTO_MATRIMONIO,
  textoMatrimonioNoVacio,
} from './matrimonio.validators';

describe('validadores de Matrimonio', () => {
  it('rechaza textos compuestos solo por espacios', () => {
    expect(textoMatrimonioNoVacio(new FormControl('   '))).toEqual({ textoVacio: true });
    expect(textoMatrimonioNoVacio(new FormControl('Pareja'))).toBeNull();
  });

  it('rechaza decimales para cantidades y montos CLP', () => {
    const validator = enteroMatrimonio(1, MAX_MONTO_MATRIMONIO);
    expect(validator(new FormControl(10.5))).not.toBeNull();
    expect(validator(new FormControl(10))).toBeNull();
  });

  it('rechaza montos que exceden la precisión del backend', () => {
    const validator = enteroMatrimonio(1, MAX_MONTO_MATRIMONIO);
    expect(validator(new FormControl(MAX_MONTO_MATRIMONIO + 1))).not.toBeNull();
  });
});
