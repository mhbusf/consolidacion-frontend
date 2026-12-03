import { BautismoHorario, BautismoRedPublica, BautismoResultado } from './bautismo.model';

export interface BienvenidaReunion {
  id: number;
  nombre: string;
  fecha: string;
  estado: 'ABIERTO' | 'CERRADO';
  publicToken: string;
  bautismoJornadaId: number | null;
  bautismoJornadaNombre: string | null;
}

export interface BienvenidaBautismoVinculo {
  id: number;
  jornadaId: number;
  jornadaNombre: string;
  horarioId: number | null;
  horario: string | null;
  redId: number;
  red: string;
  resultado: BautismoResultado;
}

export interface BienvenidaInscripcion {
  id: number;
  nombre: string;
  apellido: string;
  telefono: string;
  invitadoPor: string;
  tiempoIglesia: string;
  menosSeisMeses: boolean;
  bautizado: boolean;
  deseaBautizarse: boolean | null;
  bautismo: BienvenidaBautismoVinculo | null;
  edad: number;
  fechaInscripcion: string;
  perfilObjetivo: boolean;
  asistio: boolean;
  fechaAsistencia: string | null;
}

export interface BienvenidaReunionPublica {
  reunionNombre: string;
  fecha: string;
  inscripcionesAbiertas: boolean;
  bautismo: BienvenidaBautismoOpciones | null;
}

export interface BienvenidaBautismoOpciones {
  jornadaId: number;
  jornadaNombre: string;
  fecha: string;
  horarios: BautismoHorario[];
  redes: BautismoRedPublica[];
}

export interface CrearBienvenidaReunionRequest {
  nombre: string;
  fecha: string;
  bautismoJornadaId: number;
}

export interface CrearBienvenidaInscripcionRequest {
  nombre: string;
  apellido: string;
  telefono: string;
  invitadoPor: string;
  tiempoIglesia: string;
  menosSeisMeses: boolean;
  bautizado: boolean;
  edad: number;
  deseaBautizarse: boolean | null;
  bautismoHorarioId: number | null;
  bautismoRedId: number | null;
}

export interface BienvenidaInscripcionResultado {
  resultado: string;
}
