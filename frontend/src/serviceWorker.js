export function register() {
  // Notificações nativas/push foram desativadas. Desregistra qualquer Service
  // Worker antigo para impedir popups do navegador já cadastrados.
  unregister();
}

export function unregister() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((registration) => {
        registration.unregister();
      })
      .catch((error) => {
        console.error('Erro durante o desregistro do service worker:', error);
      });
  }
}
