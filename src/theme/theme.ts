import { createTheme } from '@mantine/core';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

export const theme = createTheme({
  primaryColor: 'teal',
  defaultRadius: 'md',
  fontFamily: inter.style.fontFamily,
  headings: { fontFamily: inter.style.fontFamily },
});
