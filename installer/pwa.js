const button = document.getElementById('installSite');
let promptEvent;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  promptEvent = event;
  button.hidden = standalone();
});
button.addEventListener('click', async () => {
  if (!promptEvent) return;
  const pending = promptEvent;
  promptEvent = null;
  button.hidden = true;
  await pending.prompt();
  await pending.userChoice;
});
window.addEventListener('appinstalled', () => {
  promptEvent = null;
  button.hidden = true;
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'}).catch(error => console.warn('PWA registration:', error));
}
