import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  private limpiarTexto(message: string): string {
    return (message || '')
      .replace(/\s*\((?:Regla\s+)?(?:RNF?|RF)-[A-Z0-9-]+(?:\s*,\s*(?:RNF?|RF)-[A-Z0-9-]+)*\)/gi, '')
      .replace(/(?:Regla\s+)?(?:RNF?|RF)-[A-Z0-9-]+\s*:\s*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  success(message: string): void {
    this.snackBar.open(this.limpiarTexto(message), 'Cerrar', {
      duration: 4000,
      panelClass: ['snackbar-success'],
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }

  error(message: string): void {
    this.snackBar.open(this.limpiarTexto(message), 'Cerrar', {
      duration: 6000,
      panelClass: ['snackbar-error'],
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }

  info(message: string): void {
    this.snackBar.open(this.limpiarTexto(message), 'Cerrar', {
      duration: 4000,
      panelClass: ['snackbar-info'],
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }

  warning(message: string): void {
    this.snackBar.open(this.limpiarTexto(message), 'Cerrar', {
      duration: 5000,
      panelClass: ['snackbar-warning'],
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }
}
