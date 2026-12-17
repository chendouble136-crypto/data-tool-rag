import bootstrap from '$doublecoreBoot';
import App from './app';
import routes from './routes';
import project from './store/project';
import appIcon from './assets/app-icon.jpg';

const icon = document.querySelector('link[rel="icon"]') || document.createElement('link');
icon.rel = 'icon';
icon.type = 'image/jpeg';
icon.href = appIcon;
if (!icon.parentNode) {
  document.head.appendChild(icon);
}

bootstrap(App, { routes, reducers: { project } });