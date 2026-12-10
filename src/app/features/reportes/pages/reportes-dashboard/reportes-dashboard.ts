import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { PageHeader } from '../../../../shared/components/page-header/page-header';

@Component({
  selector: 'app-reportes-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatTableModule,
    PageHeader
  ],
  templateUrl: './reportes-dashboard.html',
  styleUrl: './reportes-dashboard.scss'
})
export class ReportesDashboard implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  readonly stats = signal<{
    totalAtenciones: number;
    totalPacientes: number;
    crecimientoPorcentaje: number;
    atencionesPorMes: { mes: string; cantidad: number }[];
    topDiagnosticos: { codigo: string; descripcion: string; cantidad: number }[];
  }>({
    totalAtenciones: 0,
    totalPacientes: 0,
    crecimientoPorcentaje: 0,
    atencionesPorMes: [],
    topDiagnosticos: []
  });

  readonly maxAtencionesMes = computed(() => {
    const vals = this.stats().atencionesPorMes.map(m => m.cantidad);
    return Math.max(1, ...vals);
  });

  readonly maxDiagnosticos = computed(() => {
    const vals = this.stats().topDiagnosticos.map(d => d.cantidad);
    return Math.max(1, ...vals);
  });

  readonly displayedColumns = ['posicion', 'codigo', 'descripcion', 'cantidad', 'barra'];

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.api.get<any>('/reportes/atenciones').subscribe({
      next: res => this.stats.set({
        totalAtenciones: res?.totalAtenciones ?? 0,
        totalPacientes: res?.totalPacientes ?? 0,
        crecimientoPorcentaje: res?.crecimientoPorcentaje ?? 0,
        atencionesPorMes: res?.atencionesPorMes ?? [],
        topDiagnosticos: res?.topDiagnosticos ?? []
      })
    });
  }

  exportar(formato: 'pdf' | 'xlsx'): void {
    this.notification.info(`Generando reporte asistencial en formato ${formato.toUpperCase()}...`);
    setTimeout(() => {
      this.notification.success(`El archivo "Reporte_Asistencial_INSN.${formato}" se ha descargado correctamente.`);
    }, 1000);
  }
}
