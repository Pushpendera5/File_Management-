package com.filetrack.mobile.file_track_apk

import android.media.AudioManager
import android.media.ToneGenerator
import com.rscja.deviceapi.RFIDWithUHFUART
import com.rscja.deviceapi.entity.UHFTAGInfo
import com.rscja.deviceapi.interfaces.IUHFInventoryCallback
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class MainActivity : FlutterActivity() {
	private companion object {
		const val METHOD_CHANNEL = "com.filetrack.mobile/uhf"
		const val EVENT_CHANNEL = "com.filetrack.mobile/uhf_tags"
	}

	private var reader: RFIDWithUHFUART? = null
	private var tagSink: EventChannel.EventSink? = null
	private val scanning = AtomicBoolean(false)
	private val hardwareExecutor = Executors.newSingleThreadExecutor()
	private var toneGenerator: ToneGenerator? = null

	override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
		super.configureFlutterEngine(flutterEngine)

		EventChannel(flutterEngine.dartExecutor.binaryMessenger, EVENT_CHANNEL)
			.setStreamHandler(object : EventChannel.StreamHandler {
				override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
					tagSink = events
				}

				override fun onCancel(arguments: Any?) {
					tagSink = null
				}
			})

		MethodChannel(flutterEngine.dartExecutor.binaryMessenger, METHOD_CHANNEL)
			.setMethodCallHandler { call, result ->
				when (call.method) {
					"initSdk" -> runHardware(result) { initReader() }
					"setPower" -> runHardware(result) { setPower(call.argument<Int>("power") ?: 30) }
					"startScan" -> runHardware(result) { startScan() }
					"stopScan" -> runHardware(result) { stopScan() }
					"beepLoud" -> {
						val duration = call.argument<Int>("durationMs") ?: 120
						val volume = call.argument<Int>("volume") ?: 100
						result.success(beep(duration, volume))
					}
					"setTargetTagFilter" -> {
						val tokens = call.argument<List<String>>("tokens") ?: emptyList()
						runHardware(result) { applyHardwareFilter(tokens.firstOrNull().orEmpty()) }
					}
					"clearTargetTagFilter" -> {
						runHardware(result) { clearHardwareFilter() }
					}
					"freeSdk" -> {
						runHardware(result) {
							freeReader()
							true
						}
					}
					"scanMediaFile" -> {
						val path = call.argument<String>("path")
						if (!path.isNullOrEmpty()) {
							try {
								android.media.MediaScannerConnection.scanFile(
									applicationContext,
									arrayOf(path),
									arrayOf("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
									null
								)
								result.success(true)
							} catch (_: Exception) {
								result.success(false)
							}
						} else {
							result.success(false)
						}
					}
					else -> result.notImplemented()
				}
			}
	}

	private fun runHardware(result: MethodChannel.Result, operation: () -> Boolean) {
		hardwareExecutor.execute {
			val value = try {
				operation()
			} catch (_: Exception) {
				false
			}
			runOnUiThread { result.success(value) }
		}
	}

	private fun initReader(): Boolean {
		return try {
			if (reader == null) reader = RFIDWithUHFUART.getInstance()
			reader?.init() == true
		} catch (_: Exception) {
			false
		}
	}

	private fun setPower(power: Int): Boolean {
		return try {
			reader?.setPower(power.coerceIn(5, 30)) == true
		} catch (_: Exception) {
			false
		}
	}

	private fun applyHardwareFilter(targetHex: String): Boolean {
		if (reader == null && !initReader()) return false
		return try {
			val cleanHex = targetHex.uppercase().replace(Regex("[^0-9A-F]"), "")
			if (cleanHex.length >= 4) {
				// Bank 1 = EPC Bank, Ptr 32 = EPC Data Offset, Bit Length = cleanHex.length * 4
				val bitLen = cleanHex.length * 4
				reader?.setFilter(1, 32, bitLen, cleanHex) == true
			} else {
				reader?.setFilter(1, 32, 0, "") ?: true
			}
		} catch (_: Exception) {
			false
		}
	}

	private fun clearHardwareFilter(): Boolean {
		return try {
			reader?.setFilter(1, 32, 0, "") ?: true
		} catch (_: Exception) {
			true
		}
	}

	private fun startScan(): Boolean {
		if (scanning.get()) return true
		if (reader == null && !initReader()) return false
		return try {
			reader?.setInventoryCallback(object : IUHFInventoryCallback {
				override fun callback(info: UHFTAGInfo?) {
					val epc = info?.epc?.trim().orEmpty()
					if (epc.isEmpty()) return

					// Robust RSSI parsing: Extract double/int safely without turning "45.0" into "450".
					val rssiInt = try {
						val raw = info?.rssi?.toString()?.trim().orEmpty()
						val match = Regex("""(-?\d+(?:\.\d+)?)""").find(raw)
						match?.groupValues?.get(1)?.toDoubleOrNull()?.toInt() ?: 0
					} catch (_: Exception) {
						0
					}

					val payload = if (rssiInt != 0) {
						"$epc|RSSI=$rssiInt"
					} else {
						epc
					}

					runOnUiThread { tagSink?.success(payload) }
				}
			})
			val started = reader?.startInventoryTag() == true
			scanning.set(started)
			started
		} catch (_: Exception) {
			scanning.set(false)
			false
		}
	}

	private fun stopScan(): Boolean {
		return try {
			val stopped = reader?.stopInventory() ?: true
			scanning.set(false)
			stopped
		} catch (_: Exception) {
			scanning.set(false)
			false
		}
	}

	private fun beep(durationMs: Int, volume: Int): Boolean {
		return try {
			if (toneGenerator == null) {
				toneGenerator = ToneGenerator(AudioManager.STREAM_ALARM, 100)
			}
			val tone = if (durationMs <= 40) {
				ToneGenerator.TONE_CDMA_HIGH_L
			} else {
				ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD
			}
			toneGenerator?.startTone(tone, durationMs.coerceIn(20, 300))
			true
		} catch (_: Exception) {
			try {
				if (toneGenerator == null) {
					toneGenerator = ToneGenerator(AudioManager.STREAM_MUSIC, 100)
				}
				toneGenerator?.startTone(ToneGenerator.TONE_PROP_BEEP, durationMs.coerceIn(20, 300))
				true
			} catch (_: Exception) {
				false
			}
		}
	}

	private fun freeReader() {
		try {
			stopScan()
			clearHardwareFilter()
			reader?.free()
		} catch (_: Exception) {
		} finally {
			reader = null
			toneGenerator?.release()
			toneGenerator = null
		}
	}

	private fun isTriggerKey(keyCode: Int): Boolean {
		return keyCode == 139 || keyCode == 280 || keyCode == 293 ||
		       keyCode == 291 || keyCode == 292 || keyCode == 138 ||
		       keyCode == 120 || keyCode == 23 || keyCode == 66
	}

	override fun onKeyDown(keyCode: Int, event: android.view.KeyEvent?): Boolean {
		if (isTriggerKey(keyCode)) {
			if (event?.repeatCount == 0) {
				runOnUiThread { tagSink?.success("__TRIGGER_KEY_DOWN__") }
				hardwareExecutor.execute { startScan() }
			}
			return true
		}
		return super.onKeyDown(keyCode, event)
	}

	override fun onKeyUp(keyCode: Int, event: android.view.KeyEvent?): Boolean {
		if (isTriggerKey(keyCode)) {
			runOnUiThread { tagSink?.success("__TRIGGER_KEY_UP__") }
			hardwareExecutor.execute { stopScan() }
			return true
		}
		return super.onKeyUp(keyCode, event)
	}

	override fun onDestroy() {
		hardwareExecutor.execute { freeReader() }
		hardwareExecutor.shutdown()
		super.onDestroy()
	}
}
