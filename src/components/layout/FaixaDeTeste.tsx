import classes from './FaixaDeTeste.module.css';

/** Classe do <html> que abre espaço para a faixa. */
export const classeComFaixa = classes.comFaixa;

/** Aviso fixo no topo de todas as telas da homologação. */
export function FaixaDeTeste() {
  return (
    <div className={classes.faixa} role="note">
      Ambiente de testes: use apenas dados fictícios.
    </div>
  );
}
