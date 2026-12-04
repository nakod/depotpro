import { useEffect, useState } from 'react';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Installation de la PWA (modèle qoutur features/install) : invite native
 * sur Android, mode d'emploi sur iPhone.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

let invite: BeforeInstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    invite = e as BeforeInstallPromptEvent;
  });
}

export function InstallCard() {
  const [installee, setInstallee] = useState(false);
  const [dispo, setDispo] = useState(!!invite);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    setInstallee(window.matchMedia?.('(display-mode: standalone)').matches ?? false);
    const t = window.setInterval(() => setDispo(!!invite), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (installee) return null;
  return (
    <section className="card">
      <h2>Installer DépôtPro sur cet appareil</h2>
      {dispo ? (
        <>
          <p className="sub">L'application s'ouvrira comme une application native, même sans réseau.</p>
          <AsyncButton type="button" className="btn pri" onClick={() => invite?.prompt()}>Installer</AsyncButton>
        </>
      ) : ios ? (
        <p className="sub">Sur iPhone : touchez « Partager » puis « Sur l'écran d'accueil ».</p>
      ) : (
        <p className="sub">Dans le menu du navigateur, choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil ».</p>
      )}
    </section>
  );
}
