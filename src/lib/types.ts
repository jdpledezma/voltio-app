export type MaterialUnit = 'u' | 'm';

export interface Material {
  code: string;
  name: string;
  unit: MaterialUnit;
}

/** Material consumido en un ticket (instantánea del catálogo al momento de guardar). */
export interface TicketMaterials {
  code: string;
  name: string;
  unit: MaterialUnit;
  qty: number;
}

export interface TicketFields {
  ticket: string;
  cliente: string;
  contrato: string;
  coordenadas: string;
  nap: string;
  puerto: string;
  marquilla: string;
  marcaOnu: string;
  modeloOnu: string;
  marcaRouter: string;
  modeloRouter: string;
  tipoFalla: string;
  observacion: string;
  /** Potencia RX / retorno, p. ej. "-21.5 dBm". */
  retorno: string;
  correctivos: string;
  iptv: 'si' | 'no' | '';
  tecnicos: string;
}

export interface TicketRecord extends TicketFields {
  id: string;
  createdAt: string;
  updatedAt: string;
  materials: TicketMaterials[];
}

export interface Settings {
  welcomed: boolean;
  technician: string;
  technician2: string;
  faultTypes: string[];
  catalog: Material[];
}

/** Estado persistido sobre el último respaldo manual. */
export interface BackupMeta {
  lastBackupAt: string | null;
  lastBackupFingerprint: string | null;
}

export const EMPTY_BACKUP_META: BackupMeta = {
  lastBackupAt: null,
  lastBackupFingerprint: null,
};

export const FIELD_KEYS: (keyof TicketFields)[] = [
  'ticket',
  'cliente',
  'contrato',
  'coordenadas',
  'nap',
  'puerto',
  'marquilla',
  'marcaOnu',
  'modeloOnu',
  'marcaRouter',
  'modeloRouter',
  'tipoFalla',
  'observacion',
  'retorno',
  'correctivos',
  'iptv',
  'tecnicos',
];

export function emptyFields(): TicketFields {
  return {
    ticket: '',
    cliente: '',
    contrato: '',
    coordenadas: '',
    nap: '',
    puerto: '',
    marquilla: '',
    marcaOnu: '',
    modeloOnu: '',
    marcaRouter: '',
    modeloRouter: '',
    tipoFalla: '',
    observacion: '',
    retorno: '',
    correctivos: '',
    iptv: '',
    tecnicos: '',
  };
}
