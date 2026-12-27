package expo.modules.autosms

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telephony.SmsManager
import android.telephony.SubscriptionManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

private const val TIMEOUT_MS = 40_000L

/** Sends the emergency SMS without opening the messages app. The caller has asked for SEND_SMS before. */
class AutoSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AutoSms")

    /** Resolves with how many of the numbers the phone network accepted the message for. */
    AsyncFunction("send") { numbers: List<String>, text: String, promise: Promise ->
      val context = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
      Delivery(context, numbers, text, promise).start()
    }
  }
}

private class Delivery(
  private val context: Context,
  private val numbers: List<String>,
  private val text: String,
  private val promise: Promise
) {
  private val action = "${context.packageName}.sent.${UUID.randomUUID()}"
  private val main = Handler(Looper.getMainLooper())
  private val waiting = mutableMapOf<Int, Int>() // number index to parts without an answer
  private val failed = mutableSetOf<Int>()
  private var finished = false

  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      val index = intent.getIntExtra("index", -1)
      if (resultCode != Activity.RESULT_OK) failed.add(index)
      waiting[index] = (waiting[index] ?: 1) - 1
      if (waiting.values.all { it <= 0 }) finish()
    }
  }

  fun start() {
    main.post {
      ContextCompat.registerReceiver(
        context, receiver, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED
      )
      main.postDelayed({ finish() }, TIMEOUT_MS)
      numbers.forEachIndexed { index, number -> send(index, number) }
      if (waiting.values.all { it <= 0 }) finish()
    }
  }

  private fun send(index: Int, number: String) {
    try {
      val manager = smsManager()
      val parts = manager.divideMessage(text)
      waiting[index] = parts.size
      val reports = ArrayList<PendingIntent>()
      parts.indices.forEach { part ->
        val intent = Intent(action).setPackage(context.packageName).putExtra("index", index)
        reports.add(
          PendingIntent.getBroadcast(
            context, index * 100 + part, intent,
            PendingIntent.FLAG_ONE_SHOT or PendingIntent.FLAG_IMMUTABLE
          )
        )
      }
      manager.sendMultipartTextMessage(number, null, parts, reports, null)
    } catch (error: Exception) {
      // No SIM, no permission or a number that the phone refuses.
      failed.add(index)
      waiting[index] = 0
    }
  }

  /** A phone with two SIM cards may be set to ask which one to use. Nobody can answer here, so the phone's main SIM is used. */
  @Suppress("DEPRECATION")
  private fun smsManager(): SmsManager {
    val chosen = SmsManager.getDefaultSmsSubscriptionId()
    val sim = if (chosen != SubscriptionManager.INVALID_SUBSCRIPTION_ID) chosen else SubscriptionManager.getDefaultSubscriptionId()
    val known = sim != SubscriptionManager.INVALID_SUBSCRIPTION_ID
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = context.getSystemService(SmsManager::class.java)
      return if (known) manager.createForSubscriptionId(sim) else manager
    }
    return if (known) SmsManager.getSmsManagerForSubscriptionId(sim) else SmsManager.getDefault()
  }

  private fun finish() {
    if (finished) return
    finished = true
    main.removeCallbacksAndMessages(null)
    context.unregisterReceiver(receiver)
    promise.resolve(numbers.indices.count { it !in failed && (waiting[it] ?: 1) <= 0 })
  }
}
