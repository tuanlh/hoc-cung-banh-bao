package com.banhbao.device

import android.content.Context
import android.media.AudioManager
import android.os.SystemClock
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Thông tin thiết bị cho hẹn giờ phiên (T043) và cảnh báo âm lượng 0 (T051). */
class BanhBaoDeviceModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context không khả dụng")

  override fun definition() = ModuleDefinition {
    Name("BanhBaoDevice")

    // Settings.Global.BOOT_COUNT: tăng mỗi lần máy khởi động lại (null nếu không đọc được).
    Function("getBootId") {
      try {
        Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT).toString()
      } catch (e: Exception) {
        null
      }
    }

    // SystemClock.elapsedRealtime(): đồng hồ đơn điệu từ lúc boot, không bị đổi giờ hệ thống ảnh hưởng.
    Function("getElapsedMs") {
      SystemClock.elapsedRealtime().toDouble()
    }

    // Âm lượng nhạc/media hệ thống: 0..1.
    Function("getMusicVolume") {
      val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
      if (max <= 0) 1.0 else am.getStreamVolume(AudioManager.STREAM_MUSIC).toDouble() / max
    }
  }
}
