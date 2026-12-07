// Gera os ícones placeholder do PWA (PNG) sem dependências, só com o zlib do Node.
// Uso: node scripts/gerar-icones.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// teal[6] do Mantine (mesma cor do tema) e branco.
const FUNDO = [0x12, 0xb8, 0x86];
const FRENTE = [0xff, 0xff, 0xff];

const tabelaCrc = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = tabelaCrc[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloco(tipo, dados) {
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length);
  const tipoEDados = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tipoEDados));
  return Buffer.concat([tamanho, tipoEDados, crc]);
}

/**
 * Desenha um quadrado de fundo e um "anel" branco centralizado.
 * `escalaDoDesenho` < 1 mantém o desenho na zona segura dos ícones maskable.
 */
function gerarPng(tamanho, escalaDoDesenho) {
  const linhas = [];
  const centro = (tamanho - 1) / 2;
  const raioExterno = (tamanho / 2) * 0.62 * escalaDoDesenho;
  const raioInterno = raioExterno * 0.55;
  for (let y = 0; y < tamanho; y++) {
    const linha = Buffer.alloc(1 + tamanho * 3); // byte 0 = filtro "none"
    for (let x = 0; x < tamanho; x++) {
      const distancia = Math.hypot(x - centro, y - centro);
      const cor = distancia <= raioExterno && distancia >= raioInterno ? FRENTE : FUNDO;
      linha.set(cor, 1 + x * 3);
    }
    linhas.push(linha);
  }
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(tamanho, 0);
  cabecalho.writeUInt32BE(tamanho, 4);
  cabecalho[8] = 8; // bits por canal
  cabecalho[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', cabecalho),
    bloco('IDAT', deflateSync(Buffer.concat(linhas))),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
const icones = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-192.png', 192, 0.8],
  ['icon-maskable-512.png', 512, 0.8],
  ['apple-touch-icon.png', 180, 0.9],
];
for (const [nome, tamanho, escala] of icones) {
  writeFileSync(`public/icons/${nome}`, gerarPng(tamanho, escala));
  console.log(`public/icons/${nome} (${tamanho}x${tamanho})`);
}
