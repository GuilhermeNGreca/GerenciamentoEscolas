/**
 * Monta um Pix "copia e cola" no formato BR Code (EMV), mas com uma chave inexistente:
 * serve só para desenvolvimento e testes. Nenhum dinheiro pode ser movido com ele.
 */

const CHAVE_FAKE = 'chave-fake@pix.invalido';

function campo(id: string, valor: string): string {
  return `${id}${String(valor.length).padStart(2, '0')}${valor}`;
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), exigido no campo 63 do BR Code. */
export function crc16(texto: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function gerarPixCopiaEColaFake(valorCentavos: number, txid: string): string {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', CHAVE_FAKE);
  const semCrc =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', (valorCentavos / 100).toFixed(2)) +
    campo('58', 'BR') +
    campo('59', 'ESCOLA TESTE') +
    campo('60', 'CIDADE TESTE') +
    campo('62', campo('05', txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25))) +
    '6304';
  return semCrc + crc16(semCrc);
}
