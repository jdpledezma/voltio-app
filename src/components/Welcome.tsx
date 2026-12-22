import { useEffect, useRef, useState } from 'preact/hooks';
import crewIllustration from '../assets/voltio-technicians.webp';
import { useDialogFocus, useScrollLock } from '../lib/dialog';
import { completeWelcome } from '../state/store';
import { IconArrowRight, IconBack, IconUser } from './Icons';
import { VoltioMark } from './Logo';

type Step = 'intro' | 'crew';

export function Welcome() {
  const [step, setStep] = useState<Step>('intro');
  const [tech1, setTech1] = useState('');
  const [tech2, setTech2] = useState('');
  const [error, setError] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const tech1Ref = useRef<HTMLInputElement>(null);
  const tech2Ref = useRef<HTMLInputElement>(null);
  useScrollLock();
  useDialogFocus(panelRef, {
    onEscape: step === 'crew' ? () => setStep('intro') : undefined,
  });

  useEffect(() => {
    if (step === 'crew') tech1Ref.current?.focus();
    else startRef.current?.focus();
  }, [step]);

  function submitCrew(): void {
    if (!tech1.trim()) {
      setError('Ingresa el nombre del técnico 1.');
      tech1Ref.current?.focus();
      return;
    }
    if (!tech2.trim()) {
      setError('Ingresa el nombre del técnico 2.');
      tech2Ref.current?.focus();
      return;
    }
    setError('');
    completeWelcome([tech1, tech2]);
  }

  return (
    <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div class="welcome-shell" ref={panelRef}>
        {step === 'intro' ? (
          <>
            <header class="onb-brand">
              <VoltioMark size={34} />
              <span class="onb-word">Voltio</span>
            </header>

            <div class="onb-copy">
              <h1 class="onb-title" id="welcome-title">
                Bienvenido a <span class="onb-title-accent">Voltio</span>
              </h1>
              <p class="onb-sub">
                Tu asistente en campo para gestionar tickets, reportes y mantener el control de tu
                trabajo.
              </p>
            </div>

            <div class="onb-hero">
              <img src={crewIllustration} alt="" loading="eager" />
            </div>

            <div class="onb-actions">
              <button
                ref={startRef}
                type="button"
                class="btn onb-btn onb-btn-block"
                onClick={() => setStep('crew')}
              >
                Empezar
                <IconArrowRight size={20} />
              </button>
            </div>
          </>
        ) : (
          <>
            <div class="onb-topbar">
              <button
                type="button"
                class="icon-btn onb-back"
                aria-label="Volver"
                onClick={() => setStep('intro')}
              >
                <IconBack size={22} />
              </button>
              <span class="onb-brand onb-brand-center">
                <VoltioMark size={28} />
                <span class="onb-word">Voltio</span>
              </span>
            </div>

            <div class="onb-copy">
              <h1 class="onb-title onb-title-setup" id="welcome-title">
                Configura tu equipo
              </h1>
              <p class="onb-sub">
                Ingresa el nombre de los dos técnicos que trabajarán en esta cuadrilla.
              </p>
            </div>

            <form
              class="onb-form"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submitCrew();
              }}
            >
              <label class="onb-field">
                <IconUser size={24} />
                <span class="onb-field-body">
                  <span class="onb-field-label">Técnico 1</span>
                  <input
                    ref={tech1Ref}
                    class="onb-input"
                    type="text"
                    name="technician1"
                    placeholder="Nombre del técnico"
                    autocomplete="off"
                    autocapitalize="words"
                    maxLength={120}
                    value={tech1}
                    onInput={(event) => setTech1(event.currentTarget.value)}
                  />
                </span>
              </label>

              <label class="onb-field">
                <IconUser size={24} />
                <span class="onb-field-body">
                  <span class="onb-field-label">Técnico 2</span>
                  <input
                    ref={tech2Ref}
                    class="onb-input"
                    type="text"
                    name="technician2"
                    placeholder="Nombre del técnico"
                    autocomplete="off"
                    autocapitalize="words"
                    maxLength={120}
                    value={tech2}
                    onInput={(event) => setTech2(event.currentTarget.value)}
                  />
                </span>
              </label>

              {error && (
                <p class="onb-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" class="btn onb-btn onb-btn-block onb-submit">
                Continuar
                <IconArrowRight size={20} />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
