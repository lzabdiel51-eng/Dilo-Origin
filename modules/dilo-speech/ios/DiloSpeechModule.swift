import AVFoundation
import ExpoModulesCore

public final class DiloSpeechModule: Module {
  private var synthesizer: AVSpeechSynthesizer?
  private let playback = LocalPlayback()

  public func definition() -> ModuleDefinition {
    Name("DiloSpeech")

    AsyncFunction("synthesize") { (text: String, locale: String, uri: String, promise: Promise) in
      self.synthesize(text, locale: locale, uri: uri, promise: promise)
    }.runOnQueue(.main)

    AsyncFunction("play") { (uri: String, promise: Promise) in
      self.playback.play(uri, promise: promise)
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      self.playback.stop()
    }.runOnQueue(.main)
  }

  private func synthesize(_ text: String, locale: String, uri: String, promise: Promise) {
    let language = locale.split(separator: "-").first
    let voices = AVSpeechSynthesisVoice.speechVoices().filter {
      $0.language.split(separator: "-").first == language
    }
    guard let voice = voices.first(where: { $0.language == locale }) ?? voices.first,
          let destination = URL(string: uri), destination.isFileURL, synthesizer == nil else {
      promise.reject("ERR_LOCAL_VOICE", "No hay una voz local para este idioma.")
      return
    }

    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = voice
    utterance.rate = AVSpeechUtteranceDefaultSpeechRate * 0.85
    let speech = AVSpeechSynthesizer()
    synthesizer = speech
    let writer = SpeechFileWriter(destination)

    speech.write(utterance) { [weak self, weak speech] buffer in
      guard let pcm = buffer as? AVAudioPCMBuffer, let result = writer.consume(pcm) else { return }
      DispatchQueue.main.async {
        guard let self, let speech, self.synthesizer === speech else { return }
        self.synthesizer = nil
        switch result {
        case .success: promise.resolve(nil)
        case .failure(let error): promise.reject(error)
        }
      }
    }

    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self, weak speech] in
      guard let self, let speech, self.synthesizer === speech else { return }
      self.synthesizer = nil
      writer.cancel()
      speech.stopSpeaking(at: .immediate)
      promise.reject("ERR_LOCAL_VOICE", "La voz tardó demasiado en generar audio.")
    }
  }
}

private final class SpeechFileWriter {
  private let destination: URL
  private let lock = NSLock()
  private var file: AVAudioFile?
  private var finished = false

  init(_ destination: URL) {
    self.destination = destination
  }

  func consume(_ buffer: AVAudioPCMBuffer) -> Result<Void, Error>? {
    lock.lock()
    defer { lock.unlock() }
    guard !finished else { return nil }
    if buffer.frameLength == 0 {
      finished = true
      let hasAudio = (file?.length ?? 0) > 0
      file = nil
      return hasAudio ? .success(()) : .failure(NSError(domain: "DiloSpeech", code: 1))
    }
    do {
      if file == nil {
        file = try AVAudioFile(forWriting: destination, settings: buffer.format.settings,
          commonFormat: buffer.format.commonFormat, interleaved: buffer.format.isInterleaved)
      }
      try file?.write(from: buffer)
      return nil
    } catch {
      finished = true
      file = nil
      return .failure(error)
    }
  }

  func cancel() {
    lock.lock()
    finished = true
    file = nil
    lock.unlock()
  }
}

private final class LocalPlayback: NSObject, AVAudioPlayerDelegate {
  private var player: AVAudioPlayer?
  private var completion: Promise?

  func play(_ uri: String, promise: Promise) {
    stop()
    do {
      guard let url = URL(string: uri), url.isFileURL else {
        promise.reject("ERR_LOCAL_AUDIO", "El archivo de audio no es local.")
        return
      }
      let audio = try AVAudioPlayer(contentsOf: url)
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(.playback, mode: .spokenAudio, options: .mixWithOthers)
      try session.setActive(true)
      player = audio
      completion = promise
      audio.delegate = self
      if !audio.play() { finish(success: false) }
    } catch {
      promise.reject(error)
    }
  }

  func stop() {
    player?.stop()
    finish(success: true)
  }

  private func finish(success: Bool) {
    guard let completion else { return }
    player = nil
    self.completion = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    if success { completion.resolve(nil) }
    else { completion.reject("ERR_LOCAL_AUDIO", "No se pudo reproducir el audio local.") }
  }

  func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    if self.player === player { finish(success: flag) }
  }

  func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
    if self.player === player { finish(success: false) }
  }
}
