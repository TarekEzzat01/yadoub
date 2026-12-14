package app.yadoub.capture

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Append-only JSON Lines queue in the app's private files dir.
 * Written by [CaptureListenerService], drained by JS. Raw text never leaves the device.
 */
object CaptureQueue {
  private const val FILE = "capture-queue.jsonl"
  private const val PREFS = "yadoub.capture"
  private const val KEY_ALLOW = "allowlist"
  private const val KEY_LAST = "lastReceivedAt"
  private const val META_ALLOW = "yadoub.capture.allowlist"
  private val lock = Any()

  private fun iso(): String {
    val f = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
    f.timeZone = TimeZone.getTimeZone("UTC")
    return f.format(Date())
  }

  fun append(ctx: Context, source: String, pkg: String?, title: String?, body: String): Boolean {
    val text = body.trim()
    if (text.isEmpty() || text.length > 4000) return false
    val o = JSONObject()
      .put("source", source)
      .put("body", text)
      .put("receivedAt", iso())
    if (pkg != null) o.put("pkg", pkg)
    if (title != null) o.put("title", title).put("sender", title)
    synchronized(lock) {
      File(ctx.filesDir, FILE).appendText(o.toString() + "\n")
    }
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_LAST, o.getString("receivedAt")).apply()
    return true
  }

  fun drain(ctx: Context): List<Map<String, Any?>> {
    val out = mutableListOf<Map<String, Any?>>()
    synchronized(lock) {
      val f = File(ctx.filesDir, FILE)
      if (!f.exists()) return out
      f.readLines().filter { it.isNotBlank() }.forEach { line ->
        runCatching {
          val o = JSONObject(line)
          out.add(o.keys().asSequence().associateWith { k -> o.opt(k) })
        }
      }
      f.writeText("")
    }
    return out
  }

  /** Packages we accept. Set from JS; before that, the list the config plugin baked into the manifest. */
  fun allowlist(ctx: Context): Set<String> {
    val saved = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ALLOW, null)
    if (saved != null) return JSONArray(saved).let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
    return runCatching {
      val ai = ctx.packageManager.getApplicationInfo(ctx.packageName, android.content.pm.PackageManager.GET_META_DATA)
      (ai.metaData?.getString(META_ALLOW) ?: "").split(',').map { it.trim() }.filter { it.isNotEmpty() }.toSet()
    }.getOrDefault(emptySet())
  }

  fun setAllowlist(ctx: Context, packages: List<String>) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_ALLOW, JSONArray(packages).toString()).apply()
  }

  fun lastReceivedAt(ctx: Context): String? =
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_LAST, null)
}
