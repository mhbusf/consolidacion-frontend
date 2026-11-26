export interface BienvenidaReunion {
  id: number;
  nombre: string;
  fecha: string;
  estado: 'ABIERTO' | 'CERRADO';
  publicToken: string;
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
}

export interface CrearBienvenidaReunionRequest {
  nombre: string;
  fecha: string;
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
}

export interface BienvenidaInscripcionResultado {
  resultado: string;
}
