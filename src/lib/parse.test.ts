import { describe, expect, it } from 'vitest';
import { parseTicketText } from './parse';

describe('parseTicketText', () => {
  it('extrae un reporte completo con formato de WhatsApp', () => {
    const text = `*Nro. de Ticket:* GT45821
Nombre del Cliente: Juan Pérez
Contrato: CO-12345
Nap: TSFA_NAP_ABC123
Puerto: 8
Marquilla: MQ-991
Marca de Onu: Huawei
Modelo de Onu: HG8310M
Marca del router: TP-Link
Modelo del router: Archer C6
Falla: SIN INTERNET
Observación: Cliente reporta intermitencia
Retorno: -21.5 dBm
IPTV: Activo
Técnicos:
Carlos Pérez
Luis Gómez
----------------`;

    expect(parseTicketText(text)).toEqual({
      ticket: 'GT45821',
      cliente: 'Juan Pérez',
      contrato: 'CO-12345',
      nap: 'TSFA_NAP_ABC123',
      puerto: '8',
      marquilla: 'MQ-991',
      marcaOnu: 'Huawei',
      modeloOnu: 'HG8310M',
      marcaRouter: 'TP-Link',
      modeloRouter: 'Archer C6',
      tipoFalla: 'SIN INTERNET',
      observacion: 'Cliente reporta intermitencia',
      retorno: '-21.5 dBm',
      iptv: 'si',
      tecnicos: 'Carlos Pérez, Luis Gómez',
    });
  });

  it('extrae formato tabla con encabezados en líneas separadas', () => {
    const text = `Tipo
SIN SERVICIO
Cliente
María López
GT99887
CO-4455`;

    const parsed = parseTicketText(text);
    expect(parsed.tipoFalla).toBe('SIN SERVICIO');
    expect(parsed.cliente).toBe('María López');
    expect(parsed.ticket).toBe('GT99887');
    expect(parsed.contrato).toBe('CO-4455');
  });

  it('reconoce enlaces de mapas, potencia RX y NAP', () => {
    const text = `https://maps.google.com/?q=4.6097,-74.0817
TSFA_NAP_9981 (Port 4)
ONU/OLT Rx signal: -22.5 dBm / 3.1 dBm`;

    const parsed = parseTicketText(text);
    expect(parsed.coordenadas).toBe('4.6097,-74.0817');
    expect(parsed.nap).toBe('TSFA_NAP_9981');
    expect(parsed.puerto).toBe('4');
    expect(parsed.retorno).toBe('-22.5 dBm / 3.1 dBm');
  });

  it('tolera etiquetas abreviadas y marcas de formato', () => {
    const text = `Cliente: Ana Gómez
F: *LENTITUD*
Obs: ~Revisar~ cable
Rx: -19.8 dBm`;
    const parsed = parseTicketText(text);
    expect(parsed.cliente).toBe('Ana Gómez');
    expect(parsed.tipoFalla).toBe('LENTITUD');
    expect(parsed.observacion).toBe('Revisar cable');
    expect(parsed.retorno).toBe('-19.8 dBm');
  });

  it('devuelve objeto vacío si no hay datos reconocibles', () => {
    expect(parseTicketText('')).toEqual({});
    expect(parseTicketText('hola, buen día')).toEqual({});
  });
});
