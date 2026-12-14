package app.yadoub.capture

import android.content.ComponentName
import android.content.Intent
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class YadoubCaptureModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("YadoubCapture")

    AsyncFunction("drain") {
      CaptureQueue.drain(context)
    }

    /** Is our NotificationListener enabled in system settings? */
    AsyncFunction("isEnabled") {
      val flat = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      val me = ComponentName(context, CaptureListenerService::class.java).flattenToString()
      flat.split(':').any { it == me }
    }

    AsyncFunction("openSettings") {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(
          Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
          ComponentName(context, CaptureListenerService::class.java).flattenToString()
        )
      } else {
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    AsyncFunction("enqueueTest") { body: String ->
      CaptureQueue.append(context, "android_notification", "app.yadoub.test", "YadoubTest", body)
    }

    AsyncFunction("setAllowlist") { packages: List<String> ->
      CaptureQueue.setAllowlist(context, packages)
    }

    AsyncFunction("lastReceivedAt") {
      CaptureQueue.lastReceivedAt(context)
    }

    AsyncFunction("consumePendingAction") {
      null
    }
  }
}
