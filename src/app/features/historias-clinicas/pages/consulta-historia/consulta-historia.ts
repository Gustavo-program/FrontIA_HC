import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { PacienteSearch } from '../../../../shared/components/paciente-search/paciente-search';
import { Paciente } from '../../../../shared/models/paciente.model';
import { PacienteService } from '../../../../shared/services/paciente.service';
import { AuthStore } from '../../../../core/auth/auth.store';
import { NombreCompletoPipe } from '../../../../shared/pipes/nombre-completo.pipe';
import { EdadPipe } from '../../../../shared/pipes/edad.pipe';

@Component({
  selector: 'app-consulta-historia',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    PageHeader,
    PacienteSearch,
    NombreCompletoPipe,
    EdadPipe
  ],
  template: `
    <div class="consulta-page">
      <app-page-header
        title="Consulta de Historias Clínicas"
        subtitle="Búsqueda centralizada de expedientes médicos digitales y digitalizados del INSN">
      </app-page-header>

      <div style="max-width: 760px; margin: 0 auto;">
        <mat-card style="border-radius: 12px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
          <app-paciente-search (pacienteSelected)="abrir($event)"></app-paciente-search>

          <div class="mt-4 pt-3" style="border-top: 1px solid #e2e8f0;">
            <span style="font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 12px;">
              {{ esSoloDoctor() ? 'Mis Pacientes Citados (Historias Clínicas):' : 'Expedientes Clínicos Recientes (Base de Datos):' }}
            </span>

            <div class="d-flex flex-column gap-2">
              @for (p of pacientesRecientes(); track p.pacienteId) {
                @if (p.numeroHistoria) {
                  <button
                    mat-stroked-button
                    class="recent-btn"
                    style="text-align: left; height: auto; padding: 12px 16px; border-radius: 8px; justify-content: flex-start;"
                    (click)="abrir(p)">
                    <mat-icon color="primary" class="mr-2">folder_shared</mat-icon>
                    <div class="d-flex flex-column" style="line-height: 1.3;">
                      <strong>{{ p | nombreCompleto }} (HC: {{ p.numeroHistoria }})</strong>
                      <span style="font-size: 12px; color: #64748b;">
                        @if (p.documentoPrincipal?.numeroDocumento) {
                          Doc: {{ p.documentoPrincipal?.numeroDocumento }}
                        }
                        @if (p.fechaNacimiento) {
                          | Edad: {{ p.fechaNacimiento | edad }}
                        }
                        | Estado: {{ p.estadoRegistro }}
                      </span>
                    </div>
                  </button>
                }
              } @empty {
                <p style="font-size: 13px; color: #64748b; margin: 8px 0;">
                  {{ esSoloDoctor() ? 'No tiene pacientes con cita asignada actualmente.' : 'No hay historias clínicas registradas en la base de datos.' }}
                </p>
              }
            </div>
          </div>
        </mat-card>
      </div>
    </div>
  `
})
export class ConsultaHistoria implements OnInit {
  private readonly router = inject(Router);
  private readonly pacienteService = inject(PacienteService);
  private readonly store = inject(AuthStore);

  readonly pacientesRecientes = signal<Paciente[]>([]);

  esSoloDoctor(): boolean {
    return this.store.esDoctor() && !this.store.esAdmin();
  }

  ngOnInit(): void {
    this.pacienteService.getPacientes(0, 20).subscribe({
      next: page => this.pacientesRecientes.set(page.content || [])
    });
  }

  abrir(p: Paciente): void {
    if (p.numeroHistoria) {
      this.router.navigate(['/historias', p.numeroHistoria]);
    }
  }
}
