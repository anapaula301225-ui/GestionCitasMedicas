import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
selector: 'app-home',
standalone: true,
imports: [RouterLink],
templateUrl: './home.html',
styleUrl: './home.css'
})
export class HomeComponent {

especialidades = [
{
icon: 'M12 3v18M3 12h18',
nombre: 'Medicina General',
descripcion: 'Atención médica integral para tu salud.'
},
{
icon: 'M8 4h8M6 7h12v13H6zM9 11h6M9 15h6',
nombre: 'Pediatría',
descripcion: 'Cuidado especializado para niños y adolescentes.'
},
{
icon: 'M4 12h16M12 4v16M7 7l10 10M17 7L7 17',
nombre: 'Especialidades Médicas',
descripcion: 'Profesionales preparados para diferentes necesidades.'
}
];

pasos = [
{
numero: '01',
titulo: 'Reserva',
descripcion: 'Elige la especialidad, médico y horario que prefieras.'
},
{
numero: '02',
titulo: 'Confirma',
descripcion: 'Revisa los datos de tu cita y confirma tu atención.'
},
{
numero: '03',
titulo: 'Asiste',
descripcion: 'Acude al policlínico en la fecha y hora programadas.'
},
{
numero: '04',
titulo: 'Recibe atención',
descripcion: 'Tu médico te atenderá y registrará tu consulta.'
}
];

}
