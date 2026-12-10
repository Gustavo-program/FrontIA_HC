export type EstadoProcesamiento = 'PENDIENTE' | 'EN_COLA' | 'EN_PROCESO' | 'PROCESADO' | 'REQUIERE_REVISION' | 'ERROR' | 'CANCELADO' | 'COMPLETED' | 'PROCESSING' | 'FAILED';
export type EstadoRevision = 'PENDIENTE' | 'ASIGNADA' | 'APROBADA' | 'RECHAZADA' | 'DEVUELTA' | 'VALIDADO' | 'REGISTRADO_AUTOMATICO' | 'EN_REVISION' | 'RECHAZADO';

export interface CampoExtraido {
  campoExtraidoId?: string;
  nombreCampo: string;
  etiqueta?: string;
  valorExtraido: string;
  valorNormalizado?: string;
  confianza: number; // 0.0 - 1.0 (e.g. 0.88 = 88%)
  paginaOrigen?: number;
  estadoValidacion: 'PENDIENTE' | 'VALIDADO' | 'CORREGIDO' | 'RECHAZADO';
  valorCorregido?: string;
}

export interface DocumentoClinico {
  documentoClinicoId: string;
  documentoId?: string;
  documentoDigitalizacionId?: string;
  historiaClinicaId?: string;
  numeroHistoria?: string;
  pacienteNombres?: string;
  tipoDocumentoClinicoId?: string;
  tipoDocumentoNombre?: string;
  nombreArchivoOriginal: string;
  sha256: string;
  numeroPaginas?: number;
  tamanoBytes?: number;
  fechaDocumento?: string;
  recibidoEn: string;
  estadoProcesamiento: EstadoProcesamiento;
  estadoValidacion: string;
  estadoOcr?: string;
  estadoIa?: string;
  confiabilidadPromedio?: number; // 0 - 100
  enlaceHC?: string;
  revisionId?: string;
  requiereValidacion?: boolean;
  urlPdf?: string;
}

export interface RevisionDocumental {
  revisionId?: string | null;
  documentoClinicoId: string;
  documento?: DocumentoClinico;
  trabajoId?: string;
  revisorUsuarioId?: string;
  revisorNombre?: string;
  motivo: string;
  estado: EstadoRevision;
  observaciones?: string;
  confiabilidadPromedio?: number | null;
  requiereValidacion?: boolean;
  campos: CampoExtraido[];
  creadaEn: string;
  asignadaEn?: string;
  resueltaEn?: string;
}
