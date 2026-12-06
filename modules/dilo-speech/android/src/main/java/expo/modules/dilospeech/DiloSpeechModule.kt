package expo.modules.dilospeech

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.Locale
import java.util.UUID

class DiloSpeechModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var engine: TextToSpeech? = null
  private var synthesis: Pair<String, Promise>? = null
  private var player: MediaPlayer? = null
  private var playback: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("DiloSpeech")

    AsyncFunction("synthesize") { text: String, locale: String, uri: String, promise: Promise ->
      synthesize(text, locale, uri, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("play") { uri: String, promise: Promise ->
      play(uri, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") { finishPlayback(true) }.runOnQueue(Queues.MAIN)

    OnDestroy {
      main.post {
        engine?.shutdown()
        engine = null
        synthesis?.second?.reject("ERR_LOCAL_VOICE", "Se interrumpió la voz local.", null)
        synthesis = null
        finishPlayback(true)
      }
    }
  }

  private fun synthesize(text: String, locale: String, uri: String, promise: Promise) {
    val destination = Uri.parse(uri)
    val path = destination.path
    if (destination.scheme != "file" || path == null || synthesis != null) {
      promise.reject("ERR_LOCAL_VOICE", "No se pudo preparar el archivo de voz.", null)
      return
    }
    val id = UUID.randomUUID().toString()
    synthesis = id to promise
    val current = engine
    if (current == null) {
      val context = appContext.reactContext
      if (context == null) {
        finishSynthesis(id, false)
        return
      }
      engine = TextToSpeech(context) { status ->
        main.post {
          if (synthesis?.first != id) return@post
          val initialized = engine
          if (status == TextToSpeech.SUCCESS && initialized != null) {
            initialized.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
              override fun onStart(utteranceId: String) = Unit
              override fun onDone(utteranceId: String) { main.post { finishSynthesis(utteranceId, true) } }
              @Deprecated("Required Android override")
              override fun onError(utteranceId: String) { main.post { finishSynthesis(utteranceId, false) } }
            })
            write(initialized, id, text, locale, path)
          } else {
            initialized?.shutdown()
            engine = null
            finishSynthesis(id, false)
          }
        }
      }
    } else {
      write(current, id, text, locale, path)
    }
    main.postDelayed({
      if (synthesis?.first != id) return@postDelayed
      engine?.shutdown()
      engine = null
      finishSynthesis(id, false)
    }, 15_000)
  }

  private fun write(engine: TextToSpeech, id: String, text: String, locale: String, path: String) {
    val preferred = Locale.forLanguageTag(locale)
    val voices = engine.voices.orEmpty().filter {
      it.locale.language == preferred.language && !it.isNetworkConnectionRequired &&
        TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
    }
    val voice = voices.firstOrNull { it.locale.country == preferred.country } ?: voices.firstOrNull()
    if (voice == null || engine.setVoice(voice) != TextToSpeech.SUCCESS) {
      finishSynthesis(id, false)
      return
    }
    engine.setSpeechRate(0.85f)
    if (engine.synthesizeToFile(text, Bundle(), File(path), id) != TextToSpeech.SUCCESS) {
      finishSynthesis(id, false)
    }
  }

  private fun finishSynthesis(id: String, success: Boolean) {
    val (activeId, promise) = synthesis ?: return
    if (id != activeId) return
    synthesis = null
    if (success) promise.resolve(null)
    else promise.reject("ERR_LOCAL_VOICE", "No se pudo generar audio con una voz local de este idioma.", null)
  }

  private fun play(uri: String, promise: Promise) {
    finishPlayback(true)
    val source = Uri.parse(uri)
    val path = source.path
    if (source.scheme != "file" || path == null) {
      promise.reject("ERR_LOCAL_AUDIO", "El archivo de audio no es local.", null)
      return
    }
    val audio = MediaPlayer()
    player = audio
    playback = promise
    try {
      audio.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
      audio.setDataSource(path)
      audio.setOnCompletionListener { if (player === audio) finishPlayback(true) }
      audio.setOnErrorListener { _, _, _ ->
        if (player === audio) finishPlayback(false)
        true
      }
      audio.setOnPreparedListener { if (player === audio) audio.start() }
      audio.prepareAsync()
    } catch (_: Exception) {
      finishPlayback(false)
    }
  }

  private fun finishPlayback(success: Boolean) {
    player?.release()
    player = null
    val promise = playback ?: return
    playback = null
    if (success) promise.resolve(null)
    else promise.reject("ERR_LOCAL_AUDIO", "No se pudo reproducir el audio local.", null)
  }
}
