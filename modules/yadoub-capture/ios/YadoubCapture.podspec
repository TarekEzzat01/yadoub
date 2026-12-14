Pod::Spec.new do |s|
  s.name           = 'YadoubCapture'
  s.version        = '1.0.0'
  s.summary        = 'Bank-message capture queue for Yadoub (App Group, App Intent target code).'
  s.description    = 'Queue shared between the LogBankMessage App Intent and the app.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
