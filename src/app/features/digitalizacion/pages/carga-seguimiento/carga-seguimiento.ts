import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { DigitalizacionService } from '../../services/digitalizacion.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { DocumentoClinico } from '../../../../shared/models/documento.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { ConfidenceBadge } from '../../../../shared/components/confidence-badge/confidence-badge';
import { StatusChip } from '../../../../shared/components/status-chip/status-chip';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-carga-seguimiento',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatProgressBarModule,
    MatChipsModule,
    MatTooltipModule,
    PageHeader,
    ConfidenceBadge,
    StatusChip,
    EmptyState
  ],
  templateUrl: './carga-seguimiento.html',
  styleUrl: './carga-seguimiento.scss'
})
export class CargaSeguimiento implements OnInit, OnDestroy {
  private readonly digService = inject(DigitalizacionService);
  private readonly notification = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private pollIntentos = 0;

  readonly documentos = signal<DocumentoClinico[]>([]);
  readonly isUploading = signal(false);
  readonly dragOver = signal(false);

  readonly displayedColumns = [
    'nombreArchivo',
    'fecha',
    'paginas',
    'confiabilidad',
    'estado',
    'acciones'
  ];

  ngOnInit(): void {
    this.cargarDocumentos();
  }

  ngOnDestroy(): void {
    this.detenerPolling();
  }

  cargarDocumentos(): void {
    this.digService.getDocumentos(0, 100).subscribe({
      next: page => this.documentos.set(page.content || [])
    });
  }

  private estaEnProceso(doc: DocumentoClinico): boolean {
    if (this.esError(doc) || doc.documentoClinicoId) return false;
    const est = (doc.estadoProcesamiento || '').toUpperCase();
    return est === 'PROCESSING' || est === 'PENDING' || est === 'EN_PROCESO' || est === 'EN_COLA' || est === 'PENDIENTE';
  }

  private iniciarPollingTrasCarga(nombresSubidos: string[]): void {
    this.detenerPolling();
    this.pollIntentos = 0;
    const nombresNorm = new Set(nombresSubidos.map(n => n.toLowerCase()));

    this.pollTimer = setInterval(() => {
      this.pollIntentos++;
      this.digService.getDocumentos(0, 100).subscribe({
        next: page => {
          const docs = page.content || [];
          this.documentos.set(docs);
          const siguePendiente = docs.some(d =>
            nombresNorm.has((d.nombreArchivoOriginal || '').toLowerCase()) && this.estaEnProceso(d)
          );
          if (!siguePendiente || this.pollIntentos >= 36) {
            this.detenerPolling();
          }
        },
        error: () => this.detenerPolling()
      });
    }, 5000);
  }

  private detenerPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  getPorcentajeConfiabilidad(doc: DocumentoClinico): number | null {
    const val = doc.confiabilidadPromedio;
    if (val === null || val === undefined) return null;
    return val <= 1 ? Math.round(val * 100) : Math.round(val);
  }

  requiereValidacion(doc: DocumentoClinico): boolean {
    if (doc.requiereValidacion !== undefined) {
      return doc.requiereValidacion;
    }
    const estVal = (doc.estadoValidacion || '').toUpperCase();
    if (estVal === 'VALIDADO' || estVal === 'RECHAZADO') return false;
    const estProc = (doc.estadoProcesamiento || '').toUpperCase();
    if (estProc === 'REQUIERE_REVISION' || estVal === 'EN_REVISION' || estVal === 'PENDIENTE_REVISION') {
      return true;
    }
    const pct = this.getPorcentajeConfiabilidad(doc);
    return pct !== null && pct < 85;
  }

  esRegistradoEnHc(doc: DocumentoClinico): boolean {
    if (!doc.documentoClinicoId) return false;
    if (this.requiereValidacion(doc)) return false;
    const estVal = (doc.estadoValidacion || '').toUpperCase();
    if (estVal === 'VALIDADO' || estVal === 'REGISTRADO_AUTOMATICO') return true;
    const pct = this.getPorcentajeConfiabilidad(doc);
    return pct !== null && pct >= 85;
  }

  esSinIntegrar(doc: DocumentoClinico): boolean {
    if (doc.documentoClinicoId || this.esError(doc)) return false;
    const est = (doc.estadoProcesamiento || '').toUpperCase();
    return est === 'COMPLETED' || est === 'PROCESADO';
  }

  esError(doc: DocumentoClinico): boolean {
    const est = (doc.estadoProcesamiento || '').toUpperCase();
    const ocr = (doc.estadoOcr || '').toUpperCase();
    const ia = (doc.estadoIa || '').toUpperCase();
    return est === 'ERROR' || est === 'FAILED'
      || ocr === 'ERROR' || ocr === 'FAILED'
      || ia === 'ERROR' || ia === 'FAILED';
  }

  getIdEliminacion(doc: DocumentoClinico): string | null {
    return doc.documentoClinicoId || doc.documentoDigitalizacionId || doc.documentoId || null;
  }

  getRutaEdicion(doc: DocumentoClinico): string[] {
    if (doc.revisionId && this.requiereValidacion(doc)) {
      return ['/validacion', doc.revisionId];
    }
    return ['/validacion/documento', doc.documentoClinicoId];
  }

  onFileSelected(event: any): void {
    const files: FileList = event.target.files;
    if (files && files.length > 0) {
      this.procesarArchivos(Array.from(files));
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    if (event.dataTransfer?.files) {
      this.procesarArchivos(Array.from(event.dataTransfer.files));
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(): void {
    this.dragOver.set(false);
  }

  private procesarArchivos(files: File[]): void {
    const pdfFiles = files.filter(f => f.type === 'application/pdf');
    if (pdfFiles.length === 0) {
      this.notification.error('Solo se permite cargar documentos en formato PDF.');
      return;
    }

    this.isUploading.set(true);
    let completed = 0;

    pdfFiles.forEach(file => {
      const blobUrl = URL.createObjectURL(file);
      sessionStorage.setItem('hc_last_uploaded_pdf', blobUrl);

      this.digService.subirDocumento(file).subscribe({
        next: doc => {
          doc.urlPdf = blobUrl;
          completed++;
          const pct = this.getPorcentajeConfiabilidad(doc);
          if (pct !== null && pct >= 85) {
            this.notification.success(`"${file.name}" digitalizado e incorporado automáticamente a HC (${pct}%)`);
          } else if (pct !== null) {
            this.notification.warning(`"${file.name}" derivado a Validación manual (${pct}% < 85%)`);
          } else {
            this.notification.info(`"${file.name}" enviado a procesamiento OCR / IA.`);
          }
          if (completed === pdfFiles.length) {
            this.isUploading.set(false);
            this.cargarDocumentos();
            this.iniciarPollingTrasCarga(pdfFiles.map(f => f.name));
          }
        },
        error: () => {
          completed++;
          if (completed === pdfFiles.length) {
            this.isUploading.set(false);
            this.cargarDocumentos();
            this.iniciarPollingTrasCarga(pdfFiles.map(f => f.name));
          }
        }
      });
    });
  }

  reprocesar(doc: DocumentoClinico): void {
    this.digService.reprocesar(doc.documentoClinicoId).subscribe({
      next: () => {
        this.notification.success('Documento reprocesado con éxito.');
        this.cargarDocumentos();
      }
    });
  }

  eliminar(doc: DocumentoClinico): void {
    const targetId = this.getIdEliminacion(doc);
    if (!targetId) {
      this.notification.error('No se encontró un identificador válido para eliminar este documento.');
      return;
    }

    const esFallo = this.esError(doc);
    const dialogRef = this.dialog.open(ConfirmDialog, {
      data: {
        title: esFallo ? 'Eliminar HC con Error de Lectura' : 'Eliminar Documento Escaneado',
        message: esFallo
          ? `¿Está seguro de eliminar "${doc.nombreArchivoOriginal}"? Se eliminará definitivamente del seguimiento y de la cola de digitalización.`
          : `¿Está seguro de eliminar el archivo escaneado "${doc.nombreArchivoOriginal}"? Esta acción removerá el documento digitalizado.`,
        confirmText: 'Eliminar Documento',
        color: 'warn',
        icon: 'delete_forever'
      }
    });

    dialogRef.afterClosed().subscribe(confirmado => {
      if (confirmado) {
        this.digService.eliminarDocumento(targetId).subscribe({
          next: () => {
            this.notification.success('Documento escaneado eliminado del sistema.');
            this.cargarDocumentos();
          }
        });
      }
    });
  }
}
