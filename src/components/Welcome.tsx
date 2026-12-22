import { useRef, useState } from 'preact/hooks';
import { useDialogFocus, useScrollLock } from '../lib/dialog';
import { detectInstallPlatform } from '../lib/install';
import { canInstall, completeWelcome, promptInstall } from '../state/store';
import { IconDownload, IconInstall, IconShare } from './Icons';
import { VoltioMark } from './Logo';

const STEPS = [
  { n: '01', title: 'Pega el reporte', text: 'Copia el mensaje de WhatsApp o el texto del sistema.' },
  { n: '02', title: 'Revisa lo detectado', text: 'Voltio propone los campos; tú decides qué aplicar.' },
  { n: '03', title: 'Guarda y comparte', text: 'El ticket queda en tu historial y listo para enviar.' },
];

export function Welcome() {
  const [name, setName] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const installPlatform = detectInstallPlatform();
  useScrollLock();
  useDialogFocus(panelRef);

  return (
    <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div class="welcome-shell" ref={panelRef}>
        <div class="welcome-brand">
          <VoltioMark size={36} />
          <p class="welcome-kicker">Cuaderno de campo · Soporte ISP</p>
        </div>
        <div class="welcome-heading">
          <h1 class="welcome-word" id="welcome-title">
            Voltio
          </h1>
          <p class="welcome-sub">
            Tickets, materiales e historial para trabajar en la calle, incluso sin señal.
          </p>
        </div>

        <ol class="welcome-steps" aria-label="Cómo funciona">
          {STEPS.map((step) => (
            <li key={step.n}>
              <span class="welcome-step-n">{step.n}</span>
              <div>
                <strong>{step.title}</strong>
                <span>{step.text}</span>
              </div>
            </li>
          ))}
        </ol>

        <form
          class="welcome-form"
          onSubmit={(event) => {
            event.preventDefault();
            completeWelcome(name);
          }}
        >
          <label class="field">
            <span class="field-label">¿Cómo te llamas?</span>
            <input
              class="input"
              type="text"
              name="technician"
              placeholder="Nombre del técnico"
              autocomplete="name"
              autocapitalize="words"
              maxLength={120}
              value={name}
              data-autofocus
              onInput={(event) => setName(event.currentTarget.value)}
            />
            <span class="field-hint">Se completará automáticamente en cada ticket nuevo.</span>
          </label>
          <button type="submit" class="btn btn-action btn-block welcome-cta">
            Empezar a trabajar
          </button>
          {canInstall.value ? (
            <button
              type="button"
              class="btn btn-outline btn-block"
              onClick={() => {
                void promptInstall();
              }}
            >
              <IconInstall size={18} />
              Instalar en el dispositivo
            </button>
          ) : (
            installPlatform === 'ios' && (
              <p class="welcome-install-hint">
                <IconShare size={16} />
                <span>
                  Para instalar en iPhone o iPad: toca <strong>Compartir</strong> y elige{' '}
                  <strong>Añadir a pantalla de inicio</strong>.
                </span>
              </p>
            )
          )}
        </form>

        <p class="welcome-foot">
          <IconDownload size={15} />
          <span>
            Todo se guarda solo en este dispositivo. Exporta un respaldo con frecuencia: nadie más
            tiene copia de tus tickets.
          </span>
        </p>
      </div>
    </div>
  );
}
