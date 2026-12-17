import bootstrap from '$doublecoreBoot';
import App from './app';
import routes from './routes';
import project from './store/project';

bootstrap(App, { routes, reducers: { project } });