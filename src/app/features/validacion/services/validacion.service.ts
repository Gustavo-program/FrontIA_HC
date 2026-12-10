import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Page } from '../../../core/models/api-response.model';
import { RevisionDocumental, CampoExtraido } from '../../../shared/models/documento.model';

@Injectable({ providedIn: 'root' })
export class ValidacionService {
  private readonly api = inject(ApiService);

  getRevisiones(page = 0, size = 100, estado = ''): Observable<Page<RevisionDocumental>> {
    return this.api.getPage<RevisionDocumental>('/validacion/revisiones', page, size, { estado });
  }

  getDocumentosEditables(page = 0, size = 200, filtro = ''): Observable<Page<RevisionDocumental>> {
    return this.api.getPage<RevisionDocumental>('/validacion/documentos', page, size, { filtro });
  }

  getRevision(id: string): Observable<RevisionDocumental> {
    return this.api.get<RevisionDocumental>(`/validacion/revisiones/${id}`);
  }

  getDocumentoParaEdicion(documentoClinicoId: string): Observable<RevisionDocumental> {
    return this.api.get<RevisionDocumental>(`/validacion/documentos/${documentoClinicoId}`);
  }

  guardarCorrecciones(id: string, campos: CampoExtraido[]): Observable<void> {
    return this.api.put<void>(`/validacion/revisiones/${id}/campos`, { campos });
  }

  guardarCorreccionesDocumento(documentoClinicoId: string, campos: CampoExtraido[]): Observable<RevisionDocumental> {
    return this.api.put<RevisionDocumental>(`/validacion/documentos/${documentoClinicoId}/campos`, { campos });
  }

  autorizar(id: string): Observable<{ success: boolean; message: string }> {
    return this.api.post<{ success: boolean; message: string }>(`/validacion/revisiones/${id}/autorizar`, {});
  }

  autorizarDocumento(documentoClinicoId: string): Observable<{ success: boolean; message: string }> {
    return this.api.post<{ success: boolean; message: string }>(`/validacion/documentos/${documentoClinicoId}/autorizar`, {});
  }

  devolver(id: string, motivo: string): Observable<{ success: boolean; message: string }> {
    return this.api.post<{ success: boolean; message: string }>(`/validacion/revisiones/${id}/devolver`, { motivo });
  }

  devolverDocumento(documentoClinicoId: string, motivo: string): Observable<{ success: boolean; message: string }> {
    return this.api.post<{ success: boolean; message: string }>(`/validacion/documentos/${documentoClinicoId}/devolver`, { motivo });
  }
}
