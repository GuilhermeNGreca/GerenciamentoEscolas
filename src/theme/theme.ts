import { createTheme, DEFAULT_THEME } from '@mantine/core';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

export const theme = createTheme({
  primaryColor: 'teal',
  defaultRadius: 'md',
  fontFamily: inter.style.fontFamily,
  headings: { fontFamily: inter.style.fontFamily },
});

/** Cor da barra do navegador/app instalado (PWA do painel). Igual ao teal[6] do Mantine. */
export const COR_TEMA_PWA = DEFAULT_THEME.colors.teal[6];
