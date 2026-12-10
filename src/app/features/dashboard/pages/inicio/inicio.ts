import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthStore } from '../../../../core/auth/auth.store';
import { ApiService } from '../../../../core/services/api.service';
import { PageHeader } from '../../../../shared/components/page-header/page-header';

interface ResumenDashboard {
  totalPacientes: number;
  citasHoy: number;
  citasPendientesPago: number;
  hcPorValidar: number;
}

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule, MatIconModule, PageHeader],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss'
})
export class Inicio implements OnInit {
  readonly store = inject(AuthStore);
  private readonly api = inject(ApiService);
  readonly hoy = new Date();

  readonly resumen = signal<ResumenDashboard>({
    totalPacientes: 0,
    citasHoy: 0,
    citasPendientesPago: 0,
    hcPorValidar: 0
  });

  ngOnInit(): void {
    if (this.store.esAdmin()) {
      this.api.get<ResumenDashboard>('/reportes/resumen').subscribe({
        next: data => this.resumen.set(data)
      });
    }
  }
}
