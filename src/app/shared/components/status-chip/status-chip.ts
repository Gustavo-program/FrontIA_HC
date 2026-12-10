import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-status-chip',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './status-chip.html',
  styleUrl: './status-chip.scss'
})
export class StatusChip {
  @Input({ required: true }) status!: string;
  @Input() label?: string;

  get displayLabel(): string {
    if (this.label) return this.label;
    const s = (this.status || '').toUpperCase();
    const mapa: Record<string, string> = {
      COMPLETED: 'COMPLETADO',
      PROCESSING: 'EN PROCESO',
      PENDING: 'PENDIENTE',
      FAILED: 'ERROR',
      REQUIERE_REVISION: 'REQUIERE REVISIÓN',
      EN_REVISION: 'EN REVISIÓN',
      PENDIENTE_REVISION: 'PENDIENTE REVISIÓN',
      REGISTRADO_AUTOMATICO: 'REGISTRADO AUTOMÁTICO',
      EN_COLA: 'EN COLA',
      EN_PROCESO: 'EN PROCESO'
    };
    return mapa[s] || this.status;
  }

  get statusClass(): string {
    const s = this.status?.toUpperCase() || '';
    if (['APROBADA', 'ACTIVO', 'VALIDADO', 'REGISTRADO_AUTOMATICO', 'PROCESADO', 'EXITOSO', 'FINALIZADA', 'COMPLETADO','COMPLETED'].includes(s)) {
      return 'status-success';
    }
    if (['PENDIENTE', 'ASIGNADA', 'EN_COLA', 'EN_PROCESO', 'EN_REVISION', 'PENDIENTE_REVISION', 'REQUIERE_REVISION', 'BORRADOR','PROCESSING'].includes(s)) {
      return 'status-warning';
    }
    if (['CANCELADA', 'RECHAZADA', 'ERROR', 'INACTIVO', 'DENEGADO', 'FAILED'].includes(s)) {
      return 'status-error';
    }
    if (['ATENDIDA', 'DEVUELTA'].includes(s)) {
      return 'status-info';
    }
    return 'status-default';
  }
}
