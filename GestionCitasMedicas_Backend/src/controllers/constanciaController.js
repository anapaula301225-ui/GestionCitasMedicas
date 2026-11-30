
const PDFDocument = require('pdfkit');
const pool = require('../config/database');

const normalizarRol = (rol) =>
    String(rol || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

const descargarConstanciaCita = async (req, res) => {
    try {
        const idCita = Number(req.params.id);
        const usuario = req.usuario;
        const rol = normalizarRol(usuario?.rol);
        const idUsuario = Number(usuario?.id_usuario);

        if (!Number.isInteger(idCita) || idCita <= 0) {
            return res.status(400).json({
                estado: 'ERROR',
                mensaje: 'El identificador de la cita no es válido'
            });
        }

        if (!idUsuario || !['admin', 'doctor', 'medico', 'paciente'].includes(rol)) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'No tienes permisos para descargar esta constancia'
            });
        }

        const [citas] = await pool.query(`
            SELECT
                c.id_cita,
                c.id_paciente,
                c.id_doctor,
                c.id_consultorio,
                DATE_FORMAT(c.fecha, '%d/%m/%Y') AS fecha_formateada,
                TIME_FORMAT(c.hora, '%H:%i') AS hora_formateada,
                c.motivo_consulta,
                c.costo,
                c.estado_cita,
                c.created_at,

                p.id_usuario AS usuario_paciente,
                CONCAT(up.nombre, ' ', up.apellido) AS paciente,
                up.dni AS dni_paciente,

                m.id_usuario AS usuario_medico,
                CONCAT(um.nombre, ' ', um.apellido) AS medico,
                e.nombre AS especialidad,

                co.nombre_sala,
                co.piso,
                co.referencia

            FROM citas c
            INNER JOIN paciente p
                ON p.id_paciente = c.id_paciente
            INNER JOIN usuario up
                ON up.id_usuario = p.id_usuario
            INNER JOIN medico m
                ON m.id_doctor = c.id_doctor
            INNER JOIN usuario um
                ON um.id_usuario = m.id_usuario
            INNER JOIN especialidad e
                ON e.id_especialidad = m.id_especialidad
            INNER JOIN consultorio co
                ON co.id_consultorio = c.id_consultorio
            WHERE c.id_cita = ?
            LIMIT 1
        `, [idCita]);

        if (citas.length === 0) {
            return res.status(404).json({
                estado: 'ERROR',
                mensaje: 'No se encontró la cita solicitada'
            });
        }

        const cita = citas[0];

        // Cada usuario solo puede descargar las constancias
        // que le corresponden según su rol.
        if (rol === 'paciente' &&
            Number(cita.usuario_paciente) !== idUsuario) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo puedes descargar tus propias constancias'
            });
        }

        if (['doctor', 'medico'].includes(rol) &&
            Number(cita.usuario_medico) !== idUsuario) {
            return res.status(403).json({
                estado: 'ERROR',
                mensaje: 'Solo puedes descargar constancias de tus citas asignadas'
            });
        }

        const nombreArchivo = `constancia-cita-${cita.id_cita}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${nombreArchivo}"`
        );
        res.setHeader('Cache-Control', 'private, no-store');

        const doc = new PDFDocument({
            size: 'A4',
            margins: {
                top: 55,
                bottom: 55,
                left: 55,
                right: 55
            },
            info: {
                Title: `Constancia de cita ${cita.id_cita}`,
                Author: 'Sistema de Gestión de Citas Médicas'
            }
        });

        doc.on('error', (error) => {
            console.error('Error generando PDF:', error);

            if (!res.headersSent) {
                res.status(500).json({
                    estado: 'ERROR',
                    mensaje: 'No se pudo generar la constancia'
                });
            } else {
                res.destroy(error);
            }
        });

        doc.pipe(res);

        const colorPrincipal = '#0F766E';
        const colorTexto = '#263449';
        const colorSuave = '#E5F5F2';

        doc.rect(0, 0, doc.page.width, 115)
            .fill(colorPrincipal);

        doc.fillColor('#FFFFFF')
            .font('Helvetica-Bold')
            .fontSize(19)
            .text('CONSTANCIA DE CITA MÉDICA', 55, 38, {
                width: 485,
                align: 'center'
            });

        doc.font('Helvetica')
            .fontSize(10)
            .text('Sistema de Gestión de Citas Médicas', 55, 70, {
                width: 485,
                align: 'center'
            });

        doc.fillColor(colorTexto)
            .font('Helvetica-Bold')
            .fontSize(13)
            .text(`N.º de cita: ${cita.id_cita}`, 55, 140);

        doc.moveDown(1);

        const seccion = (titulo) => {
            doc.moveDown(0.8);
            doc.rect(55, doc.y, 485, 25).fill(colorSuave);
            doc.fillColor(colorPrincipal)
                .font('Helvetica-Bold')
                .fontSize(11)
                .text(titulo, 65, doc.y + 7, {
                    width: 465
                });
            doc.moveDown(1.5);
        };

        const campo = (etiqueta, valor) => {
            doc.fillColor(colorTexto)
                .font('Helvetica-Bold')
                .fontSize(10)
                .text(`${etiqueta}:`, 65, doc.y, {
                    continued: true
                });

            doc.font('Helvetica')
                .text(` ${valor ?? 'No registrado'}`, {
                    width: 450
                });

            doc.moveDown(0.45);
        };

        seccion('DATOS DEL PACIENTE');
        campo('Nombre completo', cita.paciente);
        campo('DNI', cita.dni_paciente);

        seccion('DATOS DE LA ATENCIÓN');
        campo('Médico', cita.medico);
        campo('Especialidad', cita.especialidad);
        campo('Fecha', cita.fecha_formateada);
        campo('Hora', cita.hora_formateada);
        campo('Consultorio', cita.nombre_sala);
        campo('Piso', cita.piso);
        campo('Referencia', cita.referencia);

        seccion('DETALLES DE LA CITA');
        campo('Motivo de consulta', cita.motivo_consulta);
        campo('Costo', `S/ ${Number(cita.costo).toFixed(2)}`);
        campo('Estado actual', cita.estado_cita);

        doc.moveDown(1.5);
        doc.font('Helvetica')
            .fontSize(9)
            .fillColor('#555555')
            .text(
                'Este documento es una constancia informativa de la reserva. ' +
                'No constituye comprobante de pago ni acredita que la atención médica se haya realizado.',
                {
                    width: 485,
                    align: 'justify'
                }
            );

        doc.moveDown(1);
        doc.text(
            `Generado el: ${new Date().toLocaleString('es-PE', {
                timeZone: 'America/Lima'
            })}`,
            {
                width: 485,
                align: 'right'
            }
        );

        doc.end();

    } catch (error) {
        console.error('Error al generar constancia:', error);

        if (!res.headersSent) {
            return res.status(500).json({
                estado: 'ERROR',
                mensaje: 'Ocurrió un error al generar la constancia de cita'
            });
        }

        res.destroy(error);
    }
};

module.exports = {
    descargarConstanciaCita
};
