import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ValidacionService } from '../../services/validacion.service';
import { RevisionDocumental } from '../../../../shared/models/documento.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { ConfidenceBadge } from '../../../../shared/components/confidence-badge/confidence-badge';
import { StatusChip } from '../../../../shared/components/status-chip/status-chip';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';

export type FiltroBandeja = 'PENDIENTES' | 'TODAS' | 'ALTA_CONFIANZA';

@Component({
  selector: 'app-bandeja-revisiones',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule,
    PageHeader,
    ConfidenceBadge,
    StatusChip,
    EmptyState
  ],
  templateUrl: './bandeja-revisiones.html',
  styleUrl: './bandeja-revisiones.scss'
})
export class BandejaRevisiones implements OnInit {
  private readonly validacionService = inject(ValidacionService);

  readonly todosLosDocumentos = signal<RevisionDocumental[]>([]);
  readonly filtroActivo = signal<FiltroBandeja>('PENDIENTES');
  readonly busqueda = signal<string>('');
  readonly displayedColumns = ['documento', 'motivo', 'confianza', 'estado', 'fecha', 'acciones'];

  readonly totalPendientes = computed(() =>
    this.todosLosDocumentos().filter(r => this.esPendiente(r)).length
  );

  readonly totalAltaConfianza = computed(() =>
    this.todosLosDocumentos().filter(r => !this.esPendiente(r) && !this.esDevuelta(r)).length
  );

  readonly totalTodas = computed(() => this.todosLosDocumentos().length);

  readonly revisiones = computed(() => {
    const filtro = this.filtroActivo();
    const term = this.busqueda().trim().toLowerCase();

    return this.todosLosDocumentos().filter(rev => {
      let pasaFiltro = true;
      if (filtro === 'PENDIENTES') {
        pasaFiltro = this.esPendiente(rev);
      } else if (filtro === 'ALTA_CONFIANZA') {
        pasaFiltro = !this.esPendiente(rev) && !this.esDevuelta(rev);
      }

      if (!pasaFiltro) return false;
      if (!term) return true;

      const nombre = (rev.documento?.nombreArchivoOriginal || '').toLowerCase();
      const paciente = (rev.documento?.pacienteNombres || '').toLowerCase();
      const hc = (rev.documento?.numeroHistoria || '').toLowerCase();
      const motivo = (rev.motivo || '').toLowerCase();
      return nombre.includes(term) || paciente.includes(term) || hc.includes(term) || motivo.includes(term);
    });
  });

  ngOnInit(): void {
    this.cargarRevisiones();
  }

  cargarRevisiones(): void {
    this.validacionService.getDocumentosEditables(0, 500, 'TODAS').subscribe({
      next: page => this.todosLosDocumentos.set(page.content || [])
    });
  }

  seleccionarFiltro(filtro: FiltroBandeja): void {
    this.filtroActivo.set(filtro);
  }

  esPendiente(rev: RevisionDocumental): boolean {
    if (rev.requiereValidacion !== undefined) {
      return rev.requiereValidacion;
    }
    const est = (rev.estado || '').toUpperCase();
    return est === 'PENDIENTE' || est === 'ASIGNADA' || est === 'EN_REVISION';
  }

  esDevuelta(rev: RevisionDocumental): boolean {
    const est = (rev.estado || '').toUpperCase();
    return est === 'DEVUELTA' || est === 'RECHAZADA' || est === 'RECHAZADO';
  }

  getRutaEdicion(rev: RevisionDocumental): string[] {
    if (rev.revisionId && this.esPendiente(rev)) {
      return ['/validacion', rev.revisionId];
    }
    return ['/validacion/documento', rev.documentoClinicoId];
  }
}
