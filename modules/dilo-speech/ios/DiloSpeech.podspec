Pod::Spec.new do |s|
  s.name = 'DiloSpeech'
  s.version = '1.0.0'
  s.summary = 'Local speech synthesis and playback for Dilo'
  s.description = s.summary
  s.author = 'Dilo'
  s.homepage = 'https://docs.expo.dev/modules/'
  s.license = { :type => 'Proprietary' }
  s.platforms = { :ios => '16.4' }
  s.source = { :path => '.' }
  s.static_framework = true
  s.swift_version = '5.9'
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
