import { useEffect } from 'preact/hooks';
import { completeWelcome } from '../state/store';
import { IconBox, IconExtract, IconHistory } from './Icons';
import { VoltioMark } from './Logo';

export function Welcome() {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div class="welcome" role="dialog" aria-modal="true" aria-label="Bienvenida a Voltio">
      <div class="welcome-content">
        <header class="welcome-head">
          <VoltioMark size={44} tone="color" />
          <h1 class="welcome-word">VOLTIO</h1>
          <p class="welcome-sub">
            Tickets, consumo de materiales e historial para técnicos de campo. Funciona sin
            conexión.
          </p>
        </header>

        <ul class="welcome-features">
          <li>
            <IconExtract size={20} class="welcome-ico" />
            <div>
              <strong>Extrae y genera tickets</strong>
              <span>Pega el reporte crudo, revisa los campos y copia el texto listo.</span>
            </div>
          </li>
          <li>
            <IconBox size={20} class="welcome-ico" />
            <div>
              <strong>Control de materiales</strong>
              <span>Suma automática por día, semana o mes enlazada a cada ticket.</span>
            </div>
          </li>
          <li>
            <IconHistory size={20} class="welcome-ico" />
            <div>
              <strong>Historial local</strong>
              <span>Consulta, edita o exporta tus reportes cuando los necesites.</span>
            </div>
          </li>
        </ul>

        <div class="welcome-actions">
          <button type="button" class="btn btn-primary btn-block welcome-cta" onClick={completeWelcome}>
            Comenzar
          </button>
          <p class="welcome-foot">Todos los datos se almacenan solo en este dispositivo.</p>
        </div>
      </div>
    </div>
  );
}
