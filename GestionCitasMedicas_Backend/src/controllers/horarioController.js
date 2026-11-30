const {
    listarHorarios,
    listarHorariosPorDoctor,
    obtenerHorarioPorId,
    crearHorario,
    actualizarHorario,
    eliminarHorario
} = require('../services/horarioService');

const diasValidos = [
    'Lunes',
    'Martes',
    'Miercoles',
    'Jueves',
    'Viernes',
    'Sabado',
    'Domingo'
];

const validarDatosHorario = (
    id_doctor,
    dia_semana,
    hora_inicio,
    hora_fin,
    duracion_cita_min
) => {

    if (!id_doctor) {
        return 'El médico es obligatorio';
    }

    if (!dia_semana) {
        return 'El día de la semana es obligatorio';
    }

    if (!diasValidos.includes(dia_semana)) {
        return 'El día de la semana no es válido';
    }

    if (!hora_inicio || !hora_fin) {
        return 'La hora de inicio y la hora de fin son obligatorias';
    }

    if (hora_inicio >= hora_fin) {
        return 'La hora de inicio debe ser menor que la hora de fin';
    }

    const duracion = Number(duracion_cita_min);

    if (
        !Number.isInteger(duracion) ||
        duracion < 10 ||
        duracion > 240
    ) {
        return 'La duración de la cita debe ser un número entero entre 10 y 240 minutos';
    }

    return null;
};


/*
 * ==========================================
 * LISTAR TODOS LOS HORARIOS
 * ==========================================
 */

const obtenerTodos = async (req, res) => {

    try {

        const horarios = await listarHorarios();

        res.json({
            estado: 'OK',
            cantidad: horarios.length,
            horarios
        });

    } catch (error) {

        console.error(
            'Error al listar horarios:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los horarios'
        });
    }
};


/*
 * ==========================================
 * HORARIOS POR MÉDICO
 * ==========================================
 */

const obtenerPorDoctor = async (req, res) => {

    try {

        const { idDoctor } = req.params;

        if (
            !idDoctor ||
            isNaN(Number(idDoctor))
        ) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El ID del médico no es válido'
            });
        }

        const horarios =
            await listarHorariosPorDoctor(
                Number(idDoctor)
            );

        res.json({
            estado: 'OK',
            cantidad: horarios.length,
            horarios
        });

    } catch (error) {

        console.error(
            'Error al obtener horarios del médico:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudieron obtener los horarios del médico'
        });
    }
};


/*
 * ==========================================
 * OBTENER HORARIO POR ID
 * ==========================================
 */

const obtenerPorId = async (req, res) => {

    try {

        const { id } = req.params;

        const horario =
            await obtenerHorarioPorId(id);

        if (!horario) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Horario no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            horario
        });

    } catch (error) {

        console.error(
            'Error al obtener horario:',
            error.message
        );

        res.status(500).json({
            estado: 'ERROR',
            mensaje: 'No se pudo obtener el horario'
        });
    }
};


/*
 * ==========================================
 * REGISTRAR HORARIO
 * ==========================================
 */

const registrar = async (req, res) => {

    try {

        const {
            id_doctor,
            dia_semana,
            hora_inicio,
            hora_fin,
            duracion_cita_min
        } = req.body;

        const duracion =
            duracion_cita_min ?? 30;

        const errorValidacion =
            validarDatosHorario(
                id_doctor,
                dia_semana,
                hora_inicio,
                hora_fin,
                duracion
            );

        if (errorValidacion) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: errorValidacion
            });
        }

        const resultado =
            await crearHorario({
                id_doctor,
                dia_semana,
                hora_inicio,
                hora_fin,
                duracion_cita_min:
                    Number(duracion)
            });

        res.status(201).json({
            estado: 'OK',
            mensaje: 'Horario registrado correctamente',
            id_horario: resultado.insertId
        });

    } catch (error) {

        console.error(
            'Error al registrar horario:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


/*
 * ==========================================
 * ACTUALIZAR HORARIO
 * ==========================================
 */

const actualizar = async (req, res) => {

    try {

        const { id } = req.params;

        const {
            id_doctor,
            dia_semana,
            hora_inicio,
            hora_fin,
            duracion_cita_min
        } = req.body;

        const errorValidacion =
            validarDatosHorario(
                id_doctor,
                dia_semana,
                hora_inicio,
                hora_fin,
                duracion_cita_min
            );

        if (errorValidacion) {

            return res.status(400).json({
                estado: 'ERROR',
                mensaje: errorValidacion
            });
        }

        const resultado =
            await actualizarHorario(
                id,
                {
                    id_doctor,
                    dia_semana,
                    hora_inicio,
                    hora_fin,
                    duracion_cita_min:
                        Number(duracion_cita_min)
                }
            );

        if (resultado.affectedRows === 0) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Horario no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Horario actualizado correctamente'
        });

    } catch (error) {

        console.error(
            'Error al actualizar horario:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje: error.message
        });
    }
};


/*
 * ==========================================
 * ELIMINAR HORARIO
 * ==========================================
 */

const eliminar = async (req, res) => {

    try {

        const { id } = req.params;

        const resultado =
            await eliminarHorario(id);

        if (resultado.affectedRows === 0) {

            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'Horario no encontrado'
            });
        }

        res.json({
            estado: 'OK',
            mensaje: 'Horario eliminado correctamente'
        });

    } catch (error) {

        console.error(
            'Error al eliminar horario:',
            error.message
        );

        res.status(400).json({
            estado: 'ERROR',
            mensaje:
                'No se puede eliminar el horario porque tiene registros relacionados'
        });
    }
};


module.exports = {
    obtenerTodos,
    obtenerPorDoctor,
    obtenerPorId,
    registrar,
    actualizar,
    eliminar
};