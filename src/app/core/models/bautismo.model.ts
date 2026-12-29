export type BautismoResultado = 'PENDIENTE' | 'BAUTIZADO' | 'NO_BAUTIZADO';

export interface BautismoHorario {
  id: number;
  hora: string;
}

export interface BautismoRed {
  id: number;
  nombre: string;
  activa: boolean;
}

export type BautismoRedPublica = Pick<BautismoRed, 'id' | 'nombre'>;

export interface BautismoJornada {
  id: number;
  nombre: string;
  fecha: string | null;
  anio: number;
  estado: 'ABIERTO' | 'CERRADO';
  historica: boolean;
  publicToken: string | null;
  horarios: BautismoHorario[];
}

export interface BautismoJornadaPublica {
  jornadaNombre: string;
  fecha: string | null;
  inscripcionesAbiertas: boolean;
  horarios: BautismoHorario[];
  redes: BautismoRedPublica[];
}

export interface CrearBautismoJornadaRequest {
  nombre: string;
  fecha: string;
  horarios: string[];
}

export interface CrearBautismoInscripcionRequest {
  nombreCompleto: string;
  telefono: string;
  edad: number;
  horarioId: number;
  servidorGdc: string;
  redId: number;
}

export interface BautismoInscripcion {
  id: number;
  jornadaId: number;
  jornadaNombre: string;
  anio: number;
  fecha: string | null;
  nombreCompleto: string;
  telefono: string | null;
  edad: number | null;
  servidorGdc: string | null;
  redId: number;
  red: string;
  horarioId: number | null;
  horario: string | null;
  resultado: BautismoResultado;
  origen: 'PUBLICO' | 'ADMIN' | 'XLSX' | 'BIENVENIDA';
  fechaInscripcion: string;
  fechaResultado: string | null;
}

export interface BautismoResumenAnio {
  anio: number;
  inscritos: number;
  pendientes: number;
  bautizados: number;
  noBautizados: number;
}

export interface BautismoResumenRed {
  redId: number;
  red: string;
  inscritos: number;
  pendientes: number;
  bautizados: number;
  noBautizados: number;
}

export interface BautismoDashboard {
  inscritos: number;
  pendientes: number;
  bautizados: number;
  noBautizados: number;
  porAnio: BautismoResumenAnio[];
  porRed: BautismoResumenRed[];
}

export interface BautismoReporteTotales {
  inscritos: number;
  pendientes: number;
  bautizados: number;
  noBautizados: number;
}

export interface BautismoReporteServidor {
  claveNormalizada: string | null;
  servidorGdc: string | null;
  sinDato: boolean;
  totales: BautismoReporteTotales;
}

export interface BautismoReporteRed {
  redId: number;
  red: string;
  totales: BautismoReporteTotales;
  servidoresGdc: BautismoReporteServidor[];
}

export interface BautismoReporteAnio {
  anio: number;
  totales: BautismoReporteTotales;
  redes: BautismoReporteRed[];
}

export interface BautismoReporte {
  historico: {
    evolucion: {anio:number; bautizados:number; acumulado:number; crecimiento:number|null; recuperados:number; operacionales:number}[];
    matriz: {redId:number; red:string; pastoral:boolean; cantidades:number[]; total:number}[];
    subtotalesPastorales:number[];
    totalPastoral:number;
  };
  totales: BautismoReporteTotales;
  anios: BautismoReporteAnio[];
}

export interface BautismoInscripcionResultado {
  resultado: string;
}
