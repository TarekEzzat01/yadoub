package app.yadoub.capture

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Reads notifications ONLY from allowlisted banking / BNPL apps (no SMS permission, ever).
 * Each matching notification's title + text is appended to [CaptureQueue].
 * Note: Android 15+ may redact "sensitive" notification content (e.g. OTPs) for listeners; that's fine,
 * we don't want OTPs, but some banks may be affected — test per bank on a real device.
 */
class CaptureListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val n = sbn ?: return
    if (n.packageName == packageName) return
    if (!CaptureQueue.allowlist(this).contains(n.packageName)) return
    val notif = n.notification ?: return
    if ((notif.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
    if ((notif.flags and Notification.FLAG_ONGOING_EVENT) != 0) return
    val extras = notif.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: return
    CaptureQueue.append(this, "android_notification", n.packageName, title, text)
  }
}
