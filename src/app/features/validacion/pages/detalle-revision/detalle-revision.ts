import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatDialog } from '@angular/material/dialog';
import { Subject, Subscription, debounceTime, distinctUntilChanged, of, switchMap, catchError } from 'rxjs';
import { ValidacionService } from '../../services/validacion.service';
import { CatalogoService } from '../../../../shared/services/catalogo.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { RevisionDocumental, CampoExtraido } from '../../../../shared/models/documento.model';
import { Cie10 } from '../../../../shared/models/catalogo.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { PdfViewer } from '../../../../shared/components/pdf-viewer/pdf-viewer';
import { ConfidenceBadge } from '../../../../shared/components/confidence-badge/confidence-badge';
import { StatusChip } from '../../../../shared/components/status-chip/status-chip';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-detalle-revision',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    PageHeader,
    PdfViewer,
    ConfidenceBadge,
    StatusChip
  ],
  templateUrl: './detalle-revision.html',
  styleUrl: './detalle-revision.scss'
})
export class DetalleRevision implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly validacionService = inject(ValidacionService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly notification = inject(NotificationService);
  private readonly dialog = inject(MatDialog);

  readonly revision = signal<RevisionDocumental | null>(null);
  readonly campos = signal<CampoExtraido[]>([]);
  readonly guardando = signal(false);
  readonly pdfUrl = signal<string>('');
  readonly cie10Opciones = signal<Cie10[]>([]);
  readonly cie10NoEncontrado = signal(false);

  readonly tiposDocumento = [
    { codigo: 'DNI', label: 'DNI - Documento Nacional de Identidad' },
    { codigo: 'CE', label: 'CE - Carné de Extranjería' },
    { codigo: 'CNV', label: 'CNV - Certificado de Nacido Vivo' }
  ];

  private readonly cieSearch$ = new Subject<string>();
  private cieSub?: Subscription;

  readonly porcentajeConfiabilidad = computed<number | null>(() => {
    const val = this.revision()?.confiabilidadPromedio;
    if (val === null || val === undefined) return null;
    return val <= 1 ? Math.round(val * 100) : Math.round(val);
  });

  readonly esPendienteValidacion = computed<boolean>(() => {
    const rev = this.revision();
    if (!rev) return false;
    if (rev.requiereValidacion !== undefined) {
      return rev.requiereValidacion && !!rev.revisionId;
    }
    const est = (rev.estado || '').toUpperCase();
    return !!rev.revisionId && (est === 'PENDIENTE' || est === 'ASIGNADA' || est === 'EN_REVISION');
  });

  readonly estaAprobado = computed<boolean>(() => {
    const rev = this.revision();
    if (!rev) return false;
    const est = (rev.estado || '').toUpperCase();
    return est === 'APROBADA' || est === 'VALIDADO';
  });

  ngOnInit(): void {
    this.cieSub = this.cieSearch$.pipe(
      debounceTime(200),
      distinctUntilChanged(),
      switchMap(term => {
        const clean = (term || '').trim();
        if (!clean) return of<Cie10[]>([]);
        return this.catalogoService.getCie10(clean).pipe(catchError(() => of<Cie10[]>([])));
      })
    ).subscribe(list => {
      this.cie10Opciones.set(list || []);
      this.intentarAutoCompletarDiagnosticoDesdeLista(list || []);
    });

    const documentoClinicoId = this.route.snapshot.paramMap.get('documentoClinicoId');
    const revisionId = this.route.snapshot.paramMap.get('revisionId');

    if (documentoClinicoId) {
      this.validacionService.getDocumentoParaEdicion(documentoClinicoId).subscribe({
        next: rev => this.cargarDetalle(rev)
      });
    } else if (revisionId) {
      this.validacionService.getRevision(revisionId).subscribe({
        next: rev => this.cargarDetalle(rev)
      });
    }
  }

  ngOnDestroy(): void {
    this.cieSub?.unsubscribe();
  }

  private cargarDetalle(rev: RevisionDocumental): void {
    this.revision.set(rev);
    if (rev.documento?.urlPdf) {
      this.pdfUrl.set(rev.documento.urlPdf);
    } else if (rev.documentoClinicoId) {
      this.pdfUrl.set(`/api/v1/documentos/${rev.documentoClinicoId}/archivo`);
    } else {
      const lastUploaded = sessionStorage.getItem('hc_last_uploaded_pdf');
      if (lastUploaded) {
        this.pdfUrl.set(lastUploaded);
      }
    }

    const mapped = (rev.campos || []).map(c => {
      let valor = c.valorCorregido !== undefined && c.valorCorregido !== null
        ? c.valorCorregido
        : (c.valorExtraido ?? '');
      if (c.nombreCampo === 'fechaNacimiento') {
        valor = this.formatearFechaADdMmYyyy(valor);
      }
      if (c.nombreCampo === 'tipoDocumento') {
        valor = this.normalizarTipoDocumento(valor);
      }
      return {
        ...c,
        valorCorregido: valor
      };
    });

    this.campos.set(mapped);
    this.recalcularEdadDesdeFecha();
    this.resolverCie10Inicial();
  }

  private resolverCie10Inicial(): void {
    const cod = (this.obtenerCampo('codigoCie10')?.valorCorregido || '').trim();
    const diag = (this.obtenerCampo('diagnosticoCie10')?.valorCorregido || '').trim();
    if (cod && !diag) {
      this.buscarCie10Exacto(cod);
    }
  }

  private obtenerCampo(nombre: string): CampoExtraido | undefined {
    return this.campos().find(c => c.nombreCampo === nombre);
  }

  private normalizarTipoDocumento(val: string): string {
    const up = (val || '').trim().toUpperCase();
    if (up.includes('CNV')) return 'CNV';
    if (up === 'CE' || up.includes('EXTRANJ')) return 'CE';
    return 'DNI';
  }

  private formatearFechaADdMmYyyy(val: string): string {
    const clean = (val || '').trim();
    const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      return `${iso[3]}/${iso[2]}/${iso[1]}`;
    }
    return clean;
  }

  onFechaNacimientoChange(nuevoValor: string): void {
    const campo = this.obtenerCampo('fechaNacimiento');
    if (campo) {
      campo.valorCorregido = nuevoValor;
    }
    this.recalcularEdadDesdeFecha();
  }

  recalcularEdadDesdeFecha(): void {
    const campoFecha = this.obtenerCampo('fechaNacimiento');
    const campoEdad = this.obtenerCampo('edad');
    if (!campoFecha || !campoEdad) return;

    const fecha = this.parsearFechaDdMmYyyy(campoFecha.valorCorregido || '');
    if (!fecha) {
      campoEdad.valorCorregido = '';
      return;
    }

    const hoy = new Date();
    if (fecha > hoy) {
      campoEdad.valorCorregido = '';
      return;
    }

    let anos = hoy.getFullYear() - fecha.getFullYear();
    let meses = hoy.getMonth() - fecha.getMonth();
    let dias = hoy.getDate() - fecha.getDate();

    if (dias < 0) {
      meses--;
      const ultimoDiaMesAnterior = new Date(hoy.getFullYear(), hoy.getMonth(), 0).getDate();
      dias += ultimoDiaMesAnterior;
    }
    if (meses < 0) {
      anos--;
      meses += 12;
    }

    if (anos > 0) {
      campoEdad.valorCorregido = meses > 0
        ? `${anos} ${anos === 1 ? 'año' : 'años'}, ${meses} ${meses === 1 ? 'mes' : 'meses'}`
        : `${anos} ${anos === 1 ? 'año' : 'años'}`;
    } else if (meses > 0) {
      campoEdad.valorCorregido = dias > 0
        ? `${meses} ${meses === 1 ? 'mes' : 'meses'}, ${dias} ${dias === 1 ? 'día' : 'días'}`
        : `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
    } else {
      campoEdad.valorCorregido = `${dias} ${dias === 1 ? 'día' : 'días'}`;
    }
  }

  private parsearFechaDdMmYyyy(str: string): Date | null {
    const clean = (str || '').trim();
    const match = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return null;
    const dia = Number(match[1]);
    const mes = Number(match[2]);
    const anio = Number(match[3]);
    if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || anio < 1900) return null;
    const d = new Date(anio, mes - 1, dia);
    if (d.getFullYear() !== anio || d.getMonth() !== mes - 1 || d.getDate() !== dia) {
      return null;
    }
    return d;
  }

  esFechaInvalida(): boolean {
    const val = (this.obtenerCampo('fechaNacimiento')?.valorCorregido || '').trim();
    if (!val || val === '-') return false;
    return this.parsearFechaDdMmYyyy(val) === null;
  }

  onCodigoCie10Input(valor: string): void {
    const campoCod = this.obtenerCampo('codigoCie10');
    const campoDiag = this.obtenerCampo('diagnosticoCie10');
    const clean = (valor || '').toUpperCase();
    if (campoCod) {
      campoCod.valorCorregido = clean;
    }
    this.cie10NoEncontrado.set(false);
    if (!clean.trim()) {
      if (campoDiag) campoDiag.valorCorregido = '';
      this.cie10Opciones.set([]);
      return;
    }
    this.cieSearch$.next(clean.trim());
  }

  onCie10Selected(event: MatAutocompleteSelectedEvent): void {
    const codigo = String(event.option.value || '').trim().toUpperCase();
    const campoCod = this.obtenerCampo('codigoCie10');
    const campoDiag = this.obtenerCampo('diagnosticoCie10');
    if (!codigo || !campoCod || !campoDiag) return;

    campoCod.valorCorregido = codigo;
    const seleccionado = this.cie10Opciones().find(
      c => c.codigo.toUpperCase() === codigo
    );
    if (seleccionado) {
      campoDiag.valorCorregido = seleccionado.descripcion;
      this.cie10NoEncontrado.set(false);
    } else {
      this.buscarCie10Exacto(codigo);
    }
  }

  onCodigoCie10Blur(): void {
    setTimeout(() => {
      const cod = (this.obtenerCampo('codigoCie10')?.valorCorregido || '').trim();
      if (!cod || cod === '-') {
        const campoDiag = this.obtenerCampo('diagnosticoCie10');
        if (campoDiag) campoDiag.valorCorregido = '';
        this.cie10NoEncontrado.set(false);
        return;
      }
      this.buscarCie10Exacto(cod);
    }, 150);
  }

  private intentarAutoCompletarDiagnosticoDesdeLista(lista: Cie10[]): void {
    const cod = (this.obtenerCampo('codigoCie10')?.valorCorregido || '').trim().toUpperCase().replace('.', '');
    if (!cod) return;
    const match = lista.find(c => c.codigo.toUpperCase().replace('.', '') === cod);
    const campoDiag = this.obtenerCampo('diagnosticoCie10');
    if (match && campoDiag) {
      campoDiag.valorCorregido = match.descripcion;
      this.cie10NoEncontrado.set(false);
    }
  }

  private buscarCie10Exacto(codigo: string): void {
    this.catalogoService.getCie10PorCodigo(codigo).subscribe({
      next: cie => {
        const campoCod = this.obtenerCampo('codigoCie10');
        const campoDiag = this.obtenerCampo('diagnosticoCie10');
        if (campoCod) campoCod.valorCorregido = cie.codigo;
        if (campoDiag) campoDiag.valorCorregido = cie.descripcion;
        this.cie10NoEncontrado.set(false);
      },
      error: () => {
        const campoDiag = this.obtenerCampo('diagnosticoCie10');
        if (campoDiag) campoDiag.valorCorregido = '';
        this.cie10NoEncontrado.set(true);
      }
    });
  }

  volver(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/validacion']);
    }
  }

  // RN-08: En Validación, la palabra o campo ilegible se completa con "-"
  marcarIlegible(campo: CampoExtraido): void {
    campo.valorCorregido = '-';
    if (campo.nombreCampo === 'fechaNacimiento') {
      this.recalcularEdadDesdeFecha();
    }
    if (campo.nombreCampo === 'codigoCie10') {
      const campoDiag = this.obtenerCampo('diagnosticoCie10');
      if (campoDiag) campoDiag.valorCorregido = '';
      this.cie10NoEncontrado.set(false);
    }
  }

  esCampoSoloLectura(campo: CampoExtraido): boolean {
    return campo.nombreCampo === 'edad' || campo.nombreCampo === 'diagnosticoCie10';
  }

  esBajaConfianzaCampo(campo: CampoExtraido): boolean {
    if (this.esCampoSoloLectura(campo)) return false;
    if (campo.confianza === null || campo.confianza === undefined) return true;
    const pct = campo.confianza <= 1 ? campo.confianza * 100 : campo.confianza;
    return pct < 85;
  }

  esCampoExtenso(campo: CampoExtraido): boolean {
    return campo.nombreCampo === 'motivoConsulta'
      || campo.nombreCampo === 'hallazgos'
      || campo.nombreCampo === 'planRecomendaciones';
  }

  guardarCambios(): void {
    const rev = this.revision();
    if (!rev) return;

    if (this.esFechaInvalida()) {
      this.notification.error('La Fecha de Nacimiento debe tener el formato válido dd/mm/AAAA (ejemplo: 06/04/2018).');
      return;
    }

    this.guardando.set(true);
    const docId = rev.documentoClinicoId;

    this.validacionService.guardarCorreccionesDocumento(docId, this.campos()).subscribe({
      next: actualizado => {
        this.guardando.set(false);
        this.cargarDetalle(actualizado);
        this.notification.success('Cambios guardados correctamente en la Historia Clínica escaneada.');
      },
      error: () => this.guardando.set(false)
    });
  }

  autorizar(): void {
    const rev = this.revision();
    if (!rev) return;

    if (this.esFechaInvalida()) {
      this.notification.error('La Fecha de Nacimiento debe tener el formato válido dd/mm/AAAA (ejemplo: 06/04/2018).');
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialog, {
      data: {
        title: 'Aprobar / Autorizar Historia Clínica',
        message: '¿Confirma que los datos revisados son correctos? Esta acción guardará los cambios y marcará el documento como APROBADO.',
        confirmText: 'Guardar y Aprobar',
        color: 'primary',
        icon: 'verified'
      }
    });

    dialogRef.afterClosed().subscribe(confirmado => {
      if (confirmado) {
        this.guardando.set(true);
        const aprobar$ = rev.revisionId
          ? this.validacionService.autorizar(rev.revisionId)
          : this.validacionService.autorizarDocumento(rev.documentoClinicoId);

        this.validacionService.guardarCorreccionesDocumento(rev.documentoClinicoId, this.campos()).pipe(
          switchMap(() => aprobar$)
        ).subscribe({
          next: () => {
            this.guardando.set(false);
            this.notification.success('Historia Clínica aprobada exitosamente.');
            this.router.navigate(['/validacion']);
          },
          error: () => this.guardando.set(false)
        });
      }
    });
  }
}
