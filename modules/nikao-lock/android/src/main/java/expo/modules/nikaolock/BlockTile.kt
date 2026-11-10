package expo.modules.nikaolock

import android.service.quicksettings.TileService

/**
 * Quick Settings tile "Block this": pull down the shade on the thing you opened by
 * mistake and tap. A browser page blocks its site; any other app blocks the app.
 * It applies at once (Policy.quick*) and the app folds it into a block next time it opens.
 */
class BlockTile : TileService() {
  override fun onClick() {
    val pkg = LockService.current
    if (LockService.instance == null || pkg == null) {
      // Blocker off: open Nikao so setup can finish.
      packageManager.getLaunchIntentForPackage(packageName)?.let { startActivityAndCollapseCompat(it) }
      return
    }
    val url = LockService.currentUrl
    val host = url?.let { urlKey(it).split('/', '?', '#', ':')[0] }?.takeIf { it.contains('.') }
    Policy.addQuick(this, if (host == null) pkg else null, host)
    val label = host ?: try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString() } catch (e: Exception) { pkg }
    Tracker.blocked(this, label, Hit("quick", "Blocked on the go", "Added with the Block this tile"), count = false)
    startActivityAndCollapseCompat(blockedIntent(this, "Blocked", label, "Added to \"Blocked on the go\". Unblocking goes through your lock."))
  }

  @Suppress("DEPRECATION")
  private fun startActivityAndCollapseCompat(i: android.content.Intent) {
    i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
    if (android.os.Build.VERSION.SDK_INT >= 34) {
      startActivityAndCollapse(android.app.PendingIntent.getActivity(this, 0, i, android.app.PendingIntent.FLAG_IMMUTABLE))
    } else startActivityAndCollapse(i)
  }
}
