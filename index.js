import { registerRootComponent } from 'expo';
import { AppRegistry } from 'react-native';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// Il compito che tiene vivi i timer di JavaScript mentre la conversazione è
// aperta e l'app sta dietro (vedi setTimerSvegli in JarvisOverlayModule.kt).
// Non fa niente e non finisce mai da sé: lo chiude il codice nativo quando
// la conversazione si chiude. Il nome deve essere lo stesso del Kotlin.
AppRegistry.registerHeadlessTask('JarvisTimerSvegli', () => () => new Promise(() => {}));
