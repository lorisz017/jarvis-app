package com.az11k.jarvisapp

import android.content.Intent
import android.os.Build
import android.os.Bundle

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import expo.modules.ReactActivityDelegateWrapper

import com.az11k.jarvisapp.overlay.AssistenteActivity
import com.az11k.jarvisapp.overlay.JarvisOverlayService

class MainActivity : ReactActivity() {
  companion object {
    /** L'app è davanti: il cerchio della bolla non si mostra. */
    @Volatile
    var davanti = false
  }

  override fun onResume() {
    super.onResume()
    davanti = true
    JarvisOverlayService.aggiornaVisibilita()
  }

  override fun onPause() {
    davanti = false
    JarvisOverlayService.aggiornaVisibilita()
    super.onPause()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Set the theme to AppTheme BEFORE onCreate to support
    // coloring the background, status bar, and navigation bar.
    // This is required for expo-splash-screen.
    setTheme(R.style.AppTheme);
    super.onCreate(null)
    segnaAssistente(intent)
    // Aperta dall'assistente da spenta: non conta come un'apertura, lui non
    // l'ha aperta, l'ha chiamata. **Non** la si rimette dietro qui: provato,
    // e la schermata non nasceva — React Native la disegna solo quando
    // l'attività è davanti almeno un istante, e senza schermata nessuno
    // apriva la conversazione. La rimette dietro JavaScript, appena è nata.
    if (!vaDietro(intent)) {
      AssistenteActivity.aperture += 1
    }
  }

  // Aperta dall'assistente digitale: JavaScript lo chiede appena è pronto,
  // accende bolla e conversazione e rimette l'app dietro.
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    segnaAssistente(intent)
  }

  private fun vaDietro(intent: Intent?): Boolean =
    intent?.getBooleanExtra(AssistenteActivity.EXTRA_DIETRO, false) == true

  private fun segnaAssistente(intent: Intent?) {
    if (intent?.getBooleanExtra(AssistenteActivity.EXTRA_ASSISTENTE, false) == true) {
      AssistenteActivity.richiestaPendente = true
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}
