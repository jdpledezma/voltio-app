import type { Material, Settings } from './types';

/** Catálogo base (el mismo que usaba la versión anterior de Voltio). */
export const DEFAULT_CATALOG: Material[] = [
  { code: 'AOP-APC-011', name: 'ACOPLADOR OPTICO APC', unit: 'u' },
  { code: 'AOP-UPC-012', name: 'ACOPLADOR OPTICO UPC', unit: 'u' },
  { code: 'CMA-APC-094', name: 'CONECTOR MECANICO APC', unit: 'u' },
  { code: 'CMA-UPC-095', name: 'CONECTOR MECANICO UPC', unit: 'u' },
  { code: 'PC-1.5M-APC-APC-204', name: 'PATCH CORD 1.5 MTS APC-APC', unit: 'u' },
  { code: 'PC-1.5M-APC-UPC-191', name: 'PATCH CORD 1.5 MTS APC-UPC', unit: 'u' },
  { code: 'PC-1.5M-UPC-UPC-192', name: 'PATCH CORD 1.5 MTS UPC-UPC', unit: 'u' },
  { code: 'MO-GPON-173', name: 'MICRO ONU GPON', unit: 'u' },
  { code: 'ONU-GPON', name: 'ONU GPON', unit: 'u' },
  { code: 'CDO-ONT-082', name: 'CARGADOR DE ONT', unit: 'u' },
  { code: 'CMU-083', name: 'CARGADOR MINI USB', unit: 'u' },
  { code: 'MR-175', name: 'MINI ROSETA', unit: 'u' },
  { code: 'ROS-227', name: 'ROSETA', unit: 'u' },
  { code: 'FDROP1F', name: 'FIBRA DROP 1F', unit: 'm' },
  { code: 'PI-219', name: 'MARQUILLA', unit: 'u' },
  { code: 'TGR-245', name: 'TIRRAP GRANDE', unit: 'u' },
  { code: 'TMD-246', name: 'TIRRAP MEDIANO', unit: 'u' },
  { code: 'TPE-247', name: 'TIRRAP PEQUEÑO', unit: 'u' },
  { code: 'GPC-149', name: 'GRAPAS PARA CABLE', unit: 'u' },
  { code: 'TEI-239', name: 'TEIPE', unit: 'u' },
  { code: 'CUTP-6-071', name: 'CABLE UTP CAT 6', unit: 'm' },
  { code: 'CURJ45-097', name: 'CONECTOR UTP RJ45', unit: 'u' },
  { code: 'DS-1X16-116', name: 'DIVISOR/SPLITER 1X16', unit: 'u' },
  { code: 'DS-1X8-117', name: 'DIVISOR/SPLITER 1X8', unit: 'u' },
];

/**
 * Lista provisional de tipos de falla.
 * Se puede editar desde Ajustes (y reemplazar cuando envíen la lista oficial).
 */
export const DEFAULT_FAULT_TYPES: string[] = [
  'SIN SERVICIO',
  'SIN INTERNET',
  'INTERMITENCIA',
  'LENTITUD',
  'FIBRA CORTADA',
  'ONU SIN ENERGÍA',
  'ONU DAÑADA',
  'ROUTER DAÑADO',
  'WIFI DÉBIL',
  'IPTV SIN SERVICIO',
  'CABLEADO DETERIORADO',
  'POTENCIA BAJA',
];

export const DEFAULT_SETTINGS: Settings = {
  welcomed: false,
  technician: '',
  technician2: '',
  faultTypes: DEFAULT_FAULT_TYPES,
  catalog: DEFAULT_CATALOG,
};
