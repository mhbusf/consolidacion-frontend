import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const MAX_MONTO_MATRIMONIO = 99_999_999_999_999;
export const MAX_CANTIDAD_MATRIMONIO = 1_000_000;

export const textoMatrimonioNoVacio: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (value === null || value === undefined || value === '') return null;
  return typeof value === 'string' && value.trim().length > 0 ? null : { textoVacio: true };
};

export const enteroMatrimonio = (minimo: number, maximo: number): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') return null;
    const numero = Number(value);
    return Number.isSafeInteger(numero) && numero >= minimo && numero <= maximo
      ? null
      : { enteroFueraDeRango: { minimo, maximo } };
  };
