export type DiscipuladoEstadoCiclo = 'ABIERTO' | 'CERRADO';
export type DiscipuladoEstadoLeccion = 'PROGRAMADA' | 'EN_CURSO' | 'FINALIZADA';
export type DiscipuladoEstadoProgreso = 'COMPLETO' | 'PENDIENTE';

export interface DiscipuladoLeccion {
  id: number;
  orden: number;
  nombre: string;
  fecha: string;
  publicToken: string;
  estado: DiscipuladoEstadoLeccion;
}

export interface DiscipuladoCiclo {
  id: number;
  nombre: string;
  fechaInicio: string;
  fechaCierre: string | null;
  estado: DiscipuladoEstadoCiclo;
  publicToken: string;
  lecciones: DiscipuladoLeccion[];
}

export interface CrearDiscipuladoCicloRequest {
  nombre: string;
  lecciones: Array<{ orden: number; nombre: string; fecha: string }>;
}

export interface EditarDiscipuladoLeccionRequest {
  nombre: string;
  fecha: string;
}

export interface DiscipuladoLeccionPublica {
  orden: number;
  nombre: string;
  fecha: string;
}

export interface DiscipuladoPublicoCiclo {
  nombre: string;
  inscripcionesAbiertas: boolean;
  mensajeCierre: string | null;
  lecciones: DiscipuladoLeccionPublica[];
}

export interface DiscipuladoPublicoAsistencia {
  cicloNombre: string;
  leccionNombre: string;
  fecha: string;
  estado: DiscipuladoEstadoLeccion;
  asistenciaHabilitada: boolean;
}

export interface DiscipuladoInscripcionRequest {
  nombre: string;
  apellido: string;
  telefono: string;
  comuna: string;
  liderGdc: string;
}

export interface DiscipuladoAsistenciaPublicaRequest {
  nombre: string;
  apellido: string;
  telefono: string;
}

export interface DiscipuladorOpcion {
  id: number;
  username: string;
  nombre: string | null;
  apellido: string | null;
  email: string;
}

export interface DiscipuladoAsistencia {
  id: number | null;
  leccionId: number;
  orden: number;
  leccionNombre: string;
  fecha: string;
  asistio: boolean;
  puedeModificar: boolean;
  metodo: string | null;
  fechaHora: string | null;
}

export interface DiscipuladoFeedback {
  id: number;
  autorId: number;
  autor: string;
  contenido: string;
  fechaCreacion: string;
}

export interface DiscipuladoEvidenciaEncuentro {
  personaId: number;
  inscripcionId: number;
  cicloId: number;
  cicloNombre: string;
}

export interface DiscipuladoProgreso {
  leccionesCompletadas: number;
  totalLecciones: number;
  porcentaje: number;
  estado: DiscipuladoEstadoProgreso;
  leccionesFaltantes: string[];
  asistencias: DiscipuladoAsistencia[];
}

export interface DiscipuladoParticipante {
  id: number;
  cicloId: number;
  cicloNombre: string;
  personaEncuentroId: number;
  nombre: string;
  apellido: string;
  telefono: string;
  comuna: string;
  liderGdc: string;
  fechaInscripcion: string;
  evidenciaEncuentro: DiscipuladoEvidenciaEncuentro | null;
  excepcional: boolean;
  motivoExcepcion: string | null;
  excepcionPorId: number | null;
  fechaExcepcion: string | null;
  discipulador: DiscipuladorOpcion | null;
  fechaAsignacion: string | null;
  progreso: DiscipuladoProgreso;
  feedback: DiscipuladoFeedback[];
}

export interface DiscipuladoClaseResumen {
  leccionId: number;
  orden: number;
  nombre: string;
  fecha: string;
  presentes: number;
  inscritos: number;
  ausentes: number;
  estado: DiscipuladoEstadoLeccion;
}

export interface DiscipuladoDashboard {
  ciclo: DiscipuladoCiclo;
  inscritos: number;
  conDiscipulador: number;
  excepcionales: number;
  graduados: number;
  pendientes: number;
  lecciones: DiscipuladoClaseResumen[];
  participantes: DiscipuladoParticipante[];
  graduadosDetalle: DiscipuladoParticipante[];
}

export interface DiscipuladoInscripcionExcepcionalRequest extends DiscipuladoInscripcionRequest {
  motivo: string;
}

export type DiscipuladoLiderCiclo = DiscipuladoCiclo;
export type DiscipuladoLiderDetalle = DiscipuladoParticipante;
