package expo.modules.disguise

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Changes the name and icon on the Home screen.
 *
 * plugins/with-looks.js adds one launcher entry (activity-alias) for each name and icon
 * pair. Exactly one is enabled at a time, and this switches which one.
 */
class DisguiseModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Disguise")

    AsyncFunction("setLook") { look: String ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val packages = context.packageManager
      val prefix = "${context.packageName}.look."
      val info = packages.getPackageInfo(
        context.packageName,
        PackageManager.GET_ACTIVITIES or PackageManager.MATCH_DISABLED_COMPONENTS
      )
      val looks = info.activities.orEmpty().map { it.name }.filter { it.startsWith(prefix) }
      val chosen = prefix + look
      if (chosen !in looks) {
        throw CodedException("ERR_UNKNOWN_LOOK", "There is no look called $look", null)
      }

      fun set(name: String, state: Int) = packages.setComponentEnabledSetting(
        ComponentName(context.packageName, name), state, PackageManager.DONT_KILL_APP
      )
      // The new entry comes first, so the app is never missing from the Home screen.
      set(chosen, PackageManager.COMPONENT_ENABLED_STATE_ENABLED)
      looks.filter {
        it != chosen && packages.getComponentEnabledSetting(ComponentName(context.packageName, it)) !=
          PackageManager.COMPONENT_ENABLED_STATE_DISABLED
      }.forEach { set(it, PackageManager.COMPONENT_ENABLED_STATE_DISABLED) }
    }
  }
}
