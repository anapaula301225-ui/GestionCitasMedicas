export interface Historial {
  id_historial: number;
  id_cita: number;

  diagnostico: string;
  tratamiento: string | null;
  observaciones_medicas: string | null;

  fecha_atencion: string;

  fecha_cita: string;
  hora_cita: string;
  motivo_consulta: string;
  estado_cita: string;

  id_paciente: number;
  paciente: string;

  id_doctor: number;
  medico: string;

  especialidad: string;
}