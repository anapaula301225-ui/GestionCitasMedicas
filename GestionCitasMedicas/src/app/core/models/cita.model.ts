export interface Cita {

  id_cita: number;

  id_paciente: number;

  // Información del paciente
  paciente?: string;
  dni_paciente?: string;

  id_doctor: number;

  // Información del médico
  medico?: string;
  dni_medico?: string;

  id_consultorio: number;

  // Información del consultorio
  nombre_sala?: string;

  fecha: string;

  hora: string;

  motivo_consulta: string | null;

  costo: number;

  estado_cita:
    | 'Pendiente'
    | 'Confirmada'
    | 'Pagada'
    | 'Atendida'
    | 'Cancelada'
    | 'No_Asistio';

  created_at: string;

  updated_at: string;
}