export type MatrimonioEstado = 'BORRADOR' | 'ABIERTO' | 'CERRADO';
export type MatrimonioSituacion = 'CASADOS_CIVIL' | 'CASADOS_IGLESIA' | 'NOVIOS' | 'CONVIVIENTES';
export type MatrimonioMedioPago = 'EFECTIVO' | 'TRANSFERENCIA';
export type MatrimonioTipoMovimiento = 'STOCK_ENTRADA' | 'VENTA_LIBRO' | 'PAGO_LIBRO' | 'OFRENDA' | 'GASTO';

export interface MatrimonioClaseRequest {
  nombre: string;
  orden: number;
  fecha: string;
}

export interface MatrimonioClase extends MatrimonioClaseRequest {
  id: number;
  qrToken: string;
}

export interface MatrimonioCiclo {
  id: number;
  anio: number;
  numero: number;
  nombre: string;
  estado: MatrimonioEstado;
  publicToken: string;
  fechaApertura: string | null;
  fechaCierre: string | null;
  clases: MatrimonioClase[];
}

export interface CrearMatrimonioCicloRequest {
  anio: number;
  numero: number;
  nombre: string;
  clases: MatrimonioClaseRequest[];
}

export interface MatrimonioCicloPublico {
  nombre: string;
  anio: number;
  numero: number;
  inscripcionesAbiertas: boolean;
  clases: Array<Omit<MatrimonioClaseRequest, 'orden'> & { orden: number }>;
}

export interface MatrimonioRegistroPublicoRequest {
  nombreEl: string;
  telefonoEl: string;
  nombreElla: string;
  telefonoElla: string;
  liderGdc: string;
  situacion: MatrimonioSituacion;
  fechaEstimadaBoda: string | null;
}

export interface MatrimonioInscripcion {
  id: number;
  publicId: string;
  cicloId: number;
  nombreEl: string;
  telefonoEl: string;
  nombreElla: string;
  telefonoElla: string;
  liderGdc: string;
  situacion: MatrimonioSituacion;
  fechaEstimadaBoda: string | null;
  fechaInscripcion: string;
}

export interface MatrimonioAsistenciaPublica {
  ciclo: string;
  clase: string;
  fecha: string;
  habilitada: boolean;
  parejas: Array<{ inscripcionId: string; nombrePareja: string }>;
}

export interface MatrimonioAsistencia {
  id: number;
  inscripcionId: number;
  claseId: number;
  metodo: 'QR' | 'MANUAL';
  fechaRegistro: string;
  anulada: boolean;
  fechaAnulacion: string | null;
  motivoAnulacion: string | null;
}

export interface MatrimonioMovimiento {
  id: number;
  cicloId: number;
  tipo: MatrimonioTipoMovimiento;
  inscripcionId: number | null;
  claseId: number | null;
  cantidad: number | null;
  precioUnitario: number | null;
  monto: number | null;
  montoEfectivo: number | null;
  montoTransferencia: number | null;
  medioPago: MatrimonioMedioPago | null;
  concepto: string | null;
  fecha: string | null;
  comprobanteId: number | null;
  fechaCreacion: string;
  anulado: boolean;
  fechaAnulacion: string | null;
  motivoAnulacion: string | null;
  reemplazaId: number | null;
}

export interface MatrimonioDeuda {
  inscripcionId: number;
  pareja: string;
  totalVentas: number;
  totalPagado: number;
  saldo: number;
}

export interface MatrimonioFinanzas {
  stockIngresado: number;
  librosVendidos: number;
  stockDisponible: number;
  ventas: number;
  pagos: number;
  deuda: number;
  ofrendasEfectivo: number;
  ofrendasTransferencia: number;
  gastos: number;
  saldoRecaudado: number;
  deudas: MatrimonioDeuda[];
  movimientos: MatrimonioMovimiento[];
}

export interface MatrimonioVentaRequest {
  inscripcionId: number;
  cantidad: number;
  precioUnitario: number;
}

export interface MatrimonioPagoRequest {
  inscripcionId: number;
  monto: number;
  medioPago: MatrimonioMedioPago;
}

export interface MatrimonioOfrendaRequest {
  claseId: number;
  efectivo: number;
  transferencia: number;
}

export interface MatrimonioGastoRequest {
  concepto: string;
  fecha: string;
  monto: number;
  medioPago: MatrimonioMedioPago;
}

export type MatrimonioCorreccionStock = { motivo: string; cantidad: number };
export type MatrimonioCorreccionVenta = MatrimonioVentaRequest & { motivo: string };
export type MatrimonioCorreccionPago = MatrimonioPagoRequest & { motivo: string };
export type MatrimonioCorreccionOfrenda = MatrimonioOfrendaRequest & { motivo: string };
export type MatrimonioCorreccionGasto = MatrimonioGastoRequest & { motivo: string };
